import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isAdminRequest } from '@/lib/adminAuth';
import { localizeLatinTitles } from '@/lib/localizeTitles';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Arabic titles sweep. scope 'drafts': the draft review queue. scope 'published': live jobs -
// imported rows get their title replaced (original kept), employer-posted rows only get an
// Arabic display title and their original title is never overwritten.
// Failures are reported (failed + remaining) and stay Latin, so the caller can retry.
function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY غير مضبوط في فيرسل.');
    return createClient(url, key, { auth: { persistSession: false } });
}

export async function POST(req: NextRequest) {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'غير مصرح. سجل دخول الأدمن أولاً.' }, { status: 401 });
    let body: any;
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
    const scope = body?.scope === 'published' ? 'published' : 'drafts';
    try {
        const result = await localizeLatinTitles(db(), { scope, batch: 6 });
        return NextResponse.json({ ok: true, scope, ...result });
    } catch (e: any) {
        return NextResponse.json({ error: e?.message || 'خطأ غير متوقع' }, { status: 500 });
    }
}
