import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isAdminRequest } from '@/lib/adminAuth';
import { extractEmails, extractSaudiPhones, stripContacts } from '@/lib/ai';
import { extractLinks } from '@/lib/adIntake';
import { MASAR_JOB_CATEGORIES, SAUDI_CITIES } from '@/lib/constants';

export const dynamic = 'force-dynamic';

// Drafts = rows with type 'draft' (is_active false). Publishing sets is_active true and type 'Full-time'.
// "Delete" marks the row type 'rejected' (kept hidden) so the daily sync does not pull the same ad again.
function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط في فيرسل.');
    return createClient(url, key, { auth: { persistSession: false } });
}
const COLS = 'id,title,company_name,category,city,job_type,experience_level,description,contact_phone,contact_email,application_link,created_at';

function publicLink(l: any): string {
    return typeof l === 'string' && /^https?:\/\//i.test(l) && !/jobiba\.com/i.test(l) ? l : '';
}
const hasContact = (r: any) => !!(r.contact_phone || r.contact_email || publicLink(r.application_link));

export async function GET() {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });
    try {
        // auto-expire drafts older than MAX_JOB_AGE_DAYS (default 4); hidden tombstone so they are not re-pulled
        const days = Math.max(1, parseInt(process.env.MAX_JOB_AGE_DAYS || '4', 10) || 4);
        await db().from('jobs').update({ type: 'rejected' }).eq('type', 'draft').eq('is_active', false).lt('created_at', new Date(Date.now() - days * 86_400_000).toISOString());
        const { data, error } = await db().from('jobs').select(COLS).eq('type', 'draft').eq('is_active', false).order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        const drafts = (data || []).map((r: any) => ({ ...r, link: publicLink(r.application_link), application_link: undefined, hasContact: hasContact(r) }));
        return NextResponse.json({ drafts, count: drafts.length, categories: MASAR_JOB_CATEGORIES, cities: SAUDI_CITIES.filter(c => c !== 'الكل') });
    } catch (e: any) { return NextResponse.json({ error: e?.message || 'خطأ' }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });
    let body: any;
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
    try {
        const sb = db();
        const action = body.action;

        if (action === 'update') {
            const j = body.job || {};
            const phone = extractSaudiPhones(String(j.contact_phone || ''))[0] || null;
            const email = extractEmails(String(j.contact_email || ''))[0] || null;
            const link = extractLinks(String(j.link || ''))[0] || null;
            const category = (MASAR_JOB_CATEGORIES as readonly string[]).includes(j.category) ? j.category : null;
            if (!category) return NextResponse.json({ error: 'اختر القسم' }, { status: 400 });
            const title = String(j.title || '').trim().slice(0, 120);
            const description = stripContacts(String(j.description || '')).slice(0, 6000).trim();
            if (!title || description.length < 20) return NextResponse.json({ error: 'العنوان أو الوصف ناقص' }, { status: 400 });
            const city = SAUDI_CITIES.find(c => c !== 'الكل' && c === j.city) || 'السعودية';
            const patch: any = {
                title, company_name: String(j.company_name || '').trim().slice(0, 80) || 'جهة توظيف', category, city,
                location: city === 'السعودية' ? 'السعودية' : `${city}، السعودية`,
                description, contact_phone: phone, phone_number: phone, phone, contact_email: email, email,
            };
            // an employer apply link replaces the private dedupe key only when the admin typed a real http link
            if (link) patch.application_link = link;
            const { error } = await sb.from('jobs').update(patch).eq('id', j.id).eq('type', 'draft');
            if (error) throw error;
            return NextResponse.json({ ok: true });
        }

        if (action === 'reject') {
            const ids: string[] = (Array.isArray(body.ids) ? body.ids : [body.id]).filter((x: any) => typeof x === 'string');
            const { error } = await sb.from('jobs').update({ type: 'rejected', is_active: false }).in('id', ids).eq('type', 'draft');
            if (error) throw error;
            return NextResponse.json({ ok: true, rejected: ids.length });
        }

        if (action === 'publish' || action === 'publishAll') {
            let q = sb.from('jobs').select(COLS).eq('type', 'draft').eq('is_active', false).limit(300);
            if (action === 'publish') {
                const ids: string[] = (Array.isArray(body.ids) ? body.ids : []).filter((x: any) => typeof x === 'string');
                if (!ids.length) return NextResponse.json({ error: 'لا توجد وظائف محددة' }, { status: 400 });
                q = q.in('id', ids);
            }
            const { data, error } = await q;
            if (error) throw error;
            const ok = (data || []).filter((r: any) => hasContact(r) && (MASAR_JOB_CATEGORIES as readonly string[]).includes(r.category));
            const skipped = (data || []).length - ok.length;
            let published = 0;
            for (let i = 0; i < ok.length; i += 50) {
                const ids = ok.slice(i, i + 50).map((r: any) => r.id);
                const { data: done, error: e } = await sb.from('jobs').update({ type: 'Full-time', is_active: true, created_at: new Date().toISOString() }).in('id', ids).eq('type', 'draft').select('id');
                if (e) throw e;
                published += done?.length || 0;
            }
            return NextResponse.json({ ok: true, published, skipped });
        }
        return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
    } catch (e: any) { return NextResponse.json({ error: e?.message || 'خطأ غير متوقع' }, { status: 500 }); }
}
