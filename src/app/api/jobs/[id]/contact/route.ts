import { NextRequest, NextResponse } from 'next/server';
import { jobibaUrl } from '@/lib/jobiba';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Click-to-reveal contact details. The job page never ships the phone/email in its HTML:
//   GET  -> { phone: boolean, email: boolean }   (only says whether a contact exists)
//   POST -> { phone, email, whatsapp }           (the values, one job per request, rate limited per IP)
const hits = new Map<string, { n: number; t: number }>();
const WINDOW_MS = 10 * 60_000;
const MAX_REVEALS = 15; // per IP per 10 minutes

function limited(ip: string): boolean {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > WINDOW_MS) hits.delete(k);
    const h = hits.get(ip);
    if (!h || now - h.t > WINDOW_MS) { hits.set(ip, { n: 1, t: now }); return false; }
    h.n++;
    return h.n > MAX_REVEALS;
}

function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    return createClient(url, key, { auth: { persistSession: false } });
}

async function load(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const sb = db();
    if (!sb) return null;
    const { data } = await sb.from('jobs').select('is_active, user_id, phone, phone_number, contact_phone, email, contact_email, application_link, type, source_expires_at').eq('id', id).maybeSingle();
    if (!data || data.is_active !== true || ['draft', 'rejected'].includes(data.type) || (data.source_expires_at && Date.parse(data.source_expires_at) <= Date.now())) return null;
    if (jobibaUrl(data.application_link)) return { phone: null, email: null, link: null, chat: false };
    const phone = (data.contact_phone || data.phone_number || data.phone || '').toString().trim() || null;
    const email = (data.contact_email || data.email || '').toString().trim() || null;
    // an employer's own apply link (never a Jobiba/source page)
    const raw = (data.application_link || '').toString().trim();
    let link: string | null = null;
    try { const u = new URL(raw); if (/^https?:$/.test(u.protocol) && !/(^|\.)jobiba\.com$/i.test(u.hostname)) link = raw; } catch {}
    // Site chat only for jobs posted by a real user (employer/individual). Never for AI pull, paste intake or admin-posted jobs.
    let chat = false;
    const uid = (data.user_id || '').toString();
    const imported = /^src:\/\//.test(raw) || /jobiba\.com/i.test(raw);
    if (uid && !imported && uid !== 'cf649393-bdd3-49e0-b1ca-e83452ce92fa') {
        const { data: prof } = await sb.from('profiles').select('id, is_admin').eq('id', uid).maybeSingle();
        chat = !!prof && prof.is_admin !== true;
    }
    return { phone, email, link, chat };
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    const { id } = await ctx.params;
    const c = await load(id);
    return NextResponse.json({ phone: !!c?.phone, email: !!c?.email, link: !!c?.link, chat: !!c?.chat }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    const { id } = await ctx.params;
    // same-origin only: blocks scripts/pages on other sites from calling the reveal
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (limited(ip)) return NextResponse.json({ error: 'كثرة طلبات، حاول بعد قليل.' }, { status: 429 });
    const c = await load(id);
    if (!c || (!c.phone && !c.email && !c.link)) return NextResponse.json({ error: 'no_contact' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    const digits = c.phone ? c.phone.replace(/\D/g, '').replace(/^00/, '') : '';
    const intl = digits.startsWith('966') ? digits : digits.startsWith('05') ? '966' + digits.slice(1) : digits.length === 9 && digits.startsWith('5') ? '966' + digits : '';
    const mobile = /^9665\d{8}$/.test(intl);
    return NextResponse.json({ phone: c.phone, email: c.email, link: c.link, whatsapp: mobile ? intl : null }, { headers: { 'Cache-Control': 'no-store' } });
}
