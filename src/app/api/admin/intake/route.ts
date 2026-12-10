import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isAdminRequest, getAdminUserId } from '@/lib/adminAuth';
import { splitAds, parseAd, extractLinks } from '@/lib/adIntake';
import { extractEmails, extractSaudiPhones, stripContacts } from '@/lib/ai';
import { MASAR_JOB_CATEGORIES, SAUDI_CITIES } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_ADS = 12;
const norm = (t: string, c: string) => `${t}|${c}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, ' ').trim();

function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط في فيرسل.');
    return createClient(url, key, { auth: { persistSession: false } });
}

async function recentKeys(sb: ReturnType<typeof db>) {
    const { data } = await sb.from('jobs').select('title, company_name, contact_phone, contact_email').order('created_at', { ascending: false }).limit(1000);
    return {
        titles: new Set((data || []).map((r: any) => norm(r.title || '', r.company_name || ''))),
        phones: new Set((data || []).map((r: any) => (r.contact_phone || '')).filter(Boolean)),
        emails: new Set((data || []).map((r: any) => (r.contact_email || '').toLowerCase()).filter(Boolean)),
    };
}

export async function POST(req: NextRequest) {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });
    let body: any;
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
    try {
        const sb = db();
        const keys = await recentKeys(sb);

        if (body.action === 'preview') {
            const ads = splitAds(String(body.text || '').slice(0, 60000));
            if (!ads.length) return NextResponse.json({ error: 'ما لقيت إعلان في النص. الصق إعلان واحد أو أكثر (افصل بينها بسطر ---).' }, { status: 400 });
            const used = ads.slice(0, MAX_ADS);
            const jobs: any[] = [];
            for (let i = 0; i < used.length; i += 3) {
                const part = await Promise.all(used.slice(i, i + 3).map((a, k) => parseAd(a, i + k)));
                jobs.push(...part);
            }
            const batch = new Set<string>();
            for (const j of jobs) {
                const k = norm(j.title, j.company);
                j.duplicate = keys.titles.has(k) || batch.has(k) || (!!j.phone && keys.phones.has(j.phone)) || (!!j.email && keys.emails.has(j.email.toLowerCase()));
                batch.add(k);
            }
            return NextResponse.json({ jobs, total: ads.length, truncated: ads.length > MAX_ADS, categories: MASAR_JOB_CATEGORIES, cities: SAUDI_CITIES.filter(c => c !== 'الكل') });
        }

        if (body.action === 'publish') {
            const list: any[] = Array.isArray(body.jobs) ? body.jobs.slice(0, MAX_ADS) : [];
            const ownerId = (await getAdminUserId()) || (await (async () => {
                const { data } = await sb.from('profiles').select('id').eq('is_admin', true).limit(1).maybeSingle();
                return data?.id || null;
            })());
            if (!ownerId) return NextResponse.json({ error: 'ما لقيت حساب أدمن للنشر باسمه.' }, { status: 400 });
            const results: any[] = [];
            for (const j of list) {
                const title = String(j.title || '').trim().slice(0, 120);
                const company = String(j.company || '').trim().slice(0, 80) || 'جهة توظيف';
                // contacts are validated by regex only: a value that is not a Saudi mobile / valid email / http link is dropped
                const phone = extractSaudiPhones(String(j.phone || ''))[0] || null;
                const email = extractEmails(String(j.email || ''))[0] || null;
                const link = extractLinks(String(j.link || ''))[0] || null;
                if (!title) { results.push({ id: j.id, ok: false, error: 'العنوان فارغ' }); continue; }
                if (!phone && !email && !link) { results.push({ id: j.id, ok: false, error: 'لا يوجد رقم جوال سعودي أو إيميل أو رابط صالح' }); continue; }
                const k = norm(title, company);
                if (!j.force && (keys.titles.has(k) || (phone && keys.phones.has(phone)) || (email && keys.emails.has(email)))) { results.push({ id: j.id, ok: false, error: 'مكررة (موجودة سابقاً)' }); continue; }
                const category = (MASAR_JOB_CATEGORIES as readonly string[]).includes(j.category) ? j.category : null;
                if (!category) { results.push({ id: j.id, ok: false, error: 'اختر القسم' }); continue; }
                const city = SAUDI_CITIES.find(c => c !== 'الكل' && c === j.city) || 'السعودية';
                const description = stripContacts(String(j.description || '')).slice(0, 6000).trim();
                if (description.length < 20) { results.push({ id: j.id, ok: false, error: 'الوصف قصير' }); continue; }
                const row = {
                    user_id: ownerId, title, company_name: company, category, city,
                    location: city === 'السعودية' ? 'السعودية' : `${city}، السعودية`,
                    type: 'Full-time', job_type: String(j.job_type || 'دوام كامل').slice(0, 30),
                    experience_level: String(j.experience_level || '').slice(0, 40) || null,
                    description,
                    phone, phone_number: phone, contact_phone: phone,
                    email, contact_email: email,
                    application_link: link, is_active: true,
                };
                const { data, error } = await sb.from('jobs').insert(row).select('id').single();
                if (error) { results.push({ id: j.id, ok: false, error: error.message }); continue; }
                keys.titles.add(k);
                results.push({ id: j.id, ok: true, jobId: data.id });
            }
            return NextResponse.json({ results });
        }
        return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ error: e?.message || 'خطأ غير متوقع' }, { status: 500 });
    }
}
