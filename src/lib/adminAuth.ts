import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';
import { createServerClient } from '@supabase/ssr';

function cookieSessionOk(c: string): boolean {
    const pw = process.env.ADMIN_PASSWORD || '';
    if (!pw || !c) return false;
    const token = createHmac('sha256', pw).update('masar-admin-session').digest('hex');
    const a = Buffer.from(c), b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b);
}

// An admin is either (1) holding the signed admin_session cookie, or (2) logged in with a Supabase
// account whose profile has is_admin = true (this is how the /admin page itself decides who gets in).
export async function isAdminRequest(): Promise<boolean> {
    const store = await cookies();
    if (cookieSessionOk(store.get('admin_session')?.value || '')) return true;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return false;
    try {
        const supabase = createServerClient(url, key, { cookies: { getAll: () => store.getAll(), setAll: () => {} } });
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return false;
        const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
        return profile?.is_admin === true;
    } catch { return false; }
}

// The logged-in admin's Supabase user id (null when access is by the signed cookie only).
export async function getAdminUserId(): Promise<string | null> {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    try {
        const store = await cookies();
        const supabase = createServerClient(url, key, { cookies: { getAll: () => store.getAll(), setAll: () => {} } });
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return null;
        const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
        return profile?.is_admin === true ? user.id : null;
    } catch { return null; }
}
