import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { isAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Permanent site cleanup, admin only. Categories: jobs | messages | talents | posts | users.
// Users: NEVER deletes admins (is_admin=true), the admin e-mail below, or the sync-owner profile.
const SYNC_OWNER = 'cf649393-bdd3-49e0-b1ca-e83452ce92fa';
const PROTECTED_EMAILS = ['majeed.dane@gmail.com'];
const MISSING = /does not exist|schema cache|could not find|relation .* does not exist/i;

function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط في Vercel');
    return createClient(url, key, { auth: { persistSession: false } });
}
type SB = ReturnType<typeof db>;
const deny = () => NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function allIds(sb: SB, table: string): Promise<string[]> {
    const out: string[] = [];
    for (let from = 0; from < 50000; from += 1000) {
        const { data, error } = await sb.from(table).select('id').range(from, from + 999);
        if (error) { if (MISSING.test(error.message)) return out; throw error; }
        out.push(...(data || []).map((r: any) => r.id));
        if (!data || data.length < 1000) break;
    }
    return out;
}

async function protectedUserIds(sb: SB): Promise<Set<string>> {
    const prot = new Set<string>([SYNC_OWNER]);
    const { data: admins } = await sb.from('profiles').select('id').eq('is_admin', true);
    (admins || []).forEach((a: any) => prot.add(a.id));
    try {
        for (let page = 1; page <= 20; page++) {
            const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
            if (error || !data?.users?.length) break;
            for (const u of data.users) if (u.email && PROTECTED_EMAILS.includes(u.email.toLowerCase())) prot.add(u.id);
            if (data.users.length < 200) break;
        }
    } catch {}
    return prot;
}

async function deletableUserIds(sb: SB): Promise<string[]> {
    const prot = await protectedUserIds(sb);
    return (await allIds(sb, 'profiles')).filter((id) => !prot.has(id));
}

async function tolerant(sb: SB, table: string, col: string, ids: string[], notes: string[]) {
    const { error } = await sb.from(table).delete().in(col, ids);
    if (error && !MISSING.test(error.message)) notes.push(`${table}.${col}: ${error.message}`);
}

export async function GET() {
    if (!(await isAdminRequest())) return deny();
    try {
        const sb = db();
        const count = async (t: string) => { const { count: c, error } = await sb.from(t).select('*', { count: 'exact', head: true }); return error ? 0 : (c || 0); };
        const users = (await deletableUserIds(sb)).length;
        const prot = await protectedUserIds(sb);
        return NextResponse.json({
            counts: { jobs: await count('jobs'), messages: await count('messages'), talents: await count('talent_posts'), posts: await count('posts'), users },
            protectedUsers: prot.size,
        }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e: any) { return NextResponse.json({ error: e?.message || 'خطأ' }, { status: 500 }); }
}

// POST { category, confirm: 'حذف', ids?: string[] }  (ids = optional subset, used for tests and partial deletes)
export async function POST(req: NextRequest) {
    if (!(await isAdminRequest())) return deny();
    try {
        const body = await req.json().catch(() => ({}));
        if (String(body.confirm || '').trim() !== 'حذف') return NextResponse.json({ error: 'اكتب كلمة حذف للتأكيد' }, { status: 400 });
        const cat = String(body.category || '');
        const subset: string[] | null = Array.isArray(body.ids) ? body.ids.filter((x: any) => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)) : null;
        if (subset && !subset.length) return NextResponse.json({ error: 'قائمة فارغة' }, { status: 400 });
        const sb = db();
        const notes: string[] = [];
        let deleted = 0;

        const wipe = async (table: string, extra?: (ids: string[]) => Promise<void>) => {
            const ids = subset ?? await allIds(sb, table);
            for (const part of chunk(ids, 100)) {
                if (extra) await extra(part);
                const { data, error } = await sb.from(table).delete().in('id', part).select('id');
                if (error) throw new Error(`توقف الحذف بعد ${deleted}: ${error.message}`);
                deleted += data?.length || 0;
            }
        };

        if (cat === 'jobs') {
            await wipe('jobs', async (part) => {
                for (const [t, c] of [['applications', 'job_id'], ['job_applications', 'job_id'], ['saved_jobs', 'job_id'], ['bookmarks', 'job_id'], ['favorites', 'job_id'], ['notifications', 'job_id'], ['messages', 'job_id']]) await tolerant(sb, t, c, part, notes);
            });
        } else if (cat === 'messages') {
            await wipe('messages');
            if (!subset) { for (const t of ['notifications', 'contact_messages']) { const ids = await allIds(sb, t); for (const part of chunk(ids, 100)) await tolerant(sb, t, 'id', part, notes); } }
        } else if (cat === 'talents') {
            await wipe('talent_posts');
        } else if (cat === 'posts') {
            await wipe('posts');
        } else if (cat === 'users') {
            const allowed = new Set(await deletableUserIds(sb));
            const ids = (subset ?? [...allowed]).filter((id) => allowed.has(id)); // admins / protected are always filtered out
            const refused = (subset?.length || 0) - (subset ? ids.length : 0);
            for (const part of chunk(ids, 50)) {
                for (const [t, c] of [['applications', 'user_id'], ['applications', 'applicant_id'], ['job_applications', 'user_id'], ['job_applications', 'applicant_id'], ['talent_posts', 'user_id'], ['jobs', 'user_id'], ['cvs', 'user_id'], ['resumes', 'user_id'], ['experiences', 'user_id'], ['projects', 'user_id'], ['notifications', 'user_id'], ['messages', 'sender_id'], ['messages', 'receiver_id'], ['saved_jobs', 'user_id'], ['posts', 'author_id'], ['contact_messages', 'user_id']]) await tolerant(sb, t, c, part, notes);
                for (const id of part) { try { await sb.auth.admin.deleteUser(id); } catch (e: any) { /* profile-only users have no auth account */ } }
                const { data, error } = await sb.from('profiles').delete().in('id', part).select('id');
                if (error) notes.push(`profiles: ${error.message}`); else deleted += data?.length || 0;
            }
            if (refused > 0) notes.push(`${refused} حساب محمي (أدمن) تم تخطيه`);
        } else {
            return NextResponse.json({ error: 'قسم غير معروف' }, { status: 400 });
        }
        try { revalidatePath('/', 'layout'); } catch {}
        return NextResponse.json({ ok: true, deleted, notes });
    } catch (e: any) { return NextResponse.json({ error: e?.message || 'خطأ' }, { status: 500 }); }
}
