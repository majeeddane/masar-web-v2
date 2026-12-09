import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';

// Same signed admin-session check used by src/app/admin/actions.ts
export async function isAdminRequest(): Promise<boolean> {
    const pw = process.env.ADMIN_PASSWORD || '';
    if (!pw) return false;
    const token = createHmac('sha256', pw).update('masar-admin-session').digest('hex');
    const c = (await cookies()).get('admin_session')?.value || '';
    const a = Buffer.from(c), b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b);
}
