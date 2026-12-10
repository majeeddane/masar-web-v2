import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { jobibaUrl } from '@/lib/jobiba';
import { isAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SYNC_OWNER = 'cf649393-bdd3-49e0-b1ca-e83452ce92fa';
const COLS = 'id,title,company_name,city,category,type,is_active,created_at,user_id,application_link,contact_phone,contact_email,phone,email';
// tables that may reference a job; missing tables/columns are skipped
const RELATED: Array<[string, string]> = [
    ['applications', 'job_id'], ['job_applications', 'job_id'], ['saved_jobs', 'job_id'], ['bookmarks', 'job_id'],
    ['favorites', 'job_id'], ['notifications', 'job_id'], ['messages', 'job_id'],
];

function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط في Vercel');
    return createClient(url, key, { auth: { persistSession: false } });
}
const deny = () => NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });

async function loadAll(sb: ReturnType<typeof db>) {
    const rows: any[] = [];
    for (let from = 0; from < 20000; from += 1000) {
        const { data, error } = await sb.from('jobs').select(COLS).order('created_at', { ascending: false }).range(from, from + 999);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < 1000) break;
    }
    const { data: admins } = await sb.from('profiles').select('id').eq('is_admin', true);
    const adminIds = new Set((admins || []).map((a: any) => a.id));
    const now = Date.now();
    return rows.map((r) => {
        const link = String(r.application_link || '');
        const imported = /^src:\/\//.test(link) || /jobiba\.com/i.test(link) || r.user_id === SYNC_OWNER;
        const source = imported ? 'ai' : adminIds.has(r.user_id) ? 'admin' : 'user';
        const hasContact = !!(jobibaUrl(link) || r.contact_phone || r.contact_email || r.phone || r.email || /^https?:\/\//.test(link) && !/jobiba\.com/i.test(link));
        const status = r.type === 'draft' ? 'draft' : r.type === 'rejected' ? 'hidden' : r.is_active ? 'published' : 'closed';
        const ageDays = Math.floor((now - new Date(r.created_at).getTime()) / 86_400_000);
        return { id: r.id, title: r.title, company: r.company_name || '', city: r.city || '', category: r.category || '', status, source, hasContact, ageDays, created_at: r.created_at };
    });
}

export async function GET(req: NextRequest) {
    if (!(await isAdminRequest())) return deny();
    try {
        const sp = req.nextUrl.searchParams;
        const q = (sp.get('q') || '').trim().toLowerCase();
        const status = sp.get('status') || 'all';
        const source = sp.get('source') || 'all';
        const contact = sp.get('contact') || 'all';
        const older = parseInt(sp.get('olderThan') || '0', 10) || 0;
        const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
        const size = Math.min(100, Math.max(10, parseInt(sp.get('size') || '50', 10) || 50));
        const all = await loadAll(db());
        const counts = { total: all.length, published: 0, draft: 0, closed: 0, hidden: 0 } as Record<string, number>;
        for (const r of all) counts[r.status]++;
        let list = all.filter((r) =>
            (status === 'all' || r.status === status) &&
            (source === 'all' || r.source === source) &&
            (contact === 'all' || (contact === 'none' ? !r.hasContact : r.hasContact)) &&
            (!older || r.ageDays >= older) &&
            (!q || `${r.title} ${r.company} ${r.city}`.toLowerCase().includes(q)));
        const total = list.length;
        if (sp.get('idsOnly') === '1') return NextResponse.json({ ids: list.slice(0, 2000).map((r) => r.id), total });
        list = list.slice((page - 1) * size, page * size);
        return NextResponse.json({ jobs: list, total, page, size, counts });
    } catch (e: any) {
        return NextResponse.json({ error: e?.message || 'خطأ' }, { status: 500 });
    }
}

// POST { action: 'delete', ids: string[] } -> permanent delete (admin only, max 2000 per request)
export async function POST(req: NextRequest) {
    if (!(await isAdminRequest())) return deny();
    try {
        const body = await req.json().catch(() => ({}));
        if (body.action !== 'delete') return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
        const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: any) => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)) : [];
        if (!ids.length) return NextResponse.json({ error: 'ما حددت أي وظيفة' }, { status: 400 });
        if (ids.length > 2000) return NextResponse.json({ error: 'الحد الأقصى 2000 وظيفة بالمرة' }, { status: 400 });
        const sb = db();
        let deleted = 0;
        const notes: string[] = [];
        for (let i = 0; i < ids.length; i += 100) {
            const part = ids.slice(i, i + 100);
            for (const [table, col] of RELATED) {
                const { error } = await sb.from(table).delete().in(col, part);
                if (error && !/does not exist|schema cache|could not find/i.test(error.message)) notes.push(`${table}: ${error.message}`);
            }
            const { data, error } = await sb.from('jobs').delete().in('id', part).select('id');
            if (error) return NextResponse.json({ error: `توقف الحذف بعد ${deleted}: ${error.message}`, deleted, notes }, { status: 500 });
            deleted += data?.length || 0;
        }
        try { revalidatePath('/', 'layout'); } catch {}
        return NextResponse.json({ ok: true, deleted, notes });
    } catch (e: any) {
        return NextResponse.json({ error: e?.message || 'خطأ' }, { status: 500 });
    }
}
