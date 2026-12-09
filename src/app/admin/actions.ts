'use server';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';
import { jobAggregator } from '@/services/jobAggregator.service';

// --- Configuration ---
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xyz.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''; // no default: admin is disabled until it is set

// Signed session token (the old cookie value was a constant anyone could send)
const adminToken = () => createHmac('sha256', ADMIN_PASSWORD).update('masar-admin-session').digest('hex');
const safeEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
async function requireAdmin() {
    const c = (await cookies()).get('admin_session')?.value || '';
    if (!ADMIN_PASSWORD || !safeEq(c, adminToken())) throw new Error('غير مصرح');
}

// Helper: Get Admin Client
const getAdminClient = () => createClient(supabaseUrl, serviceRoleKey);

// 1. Login Action
export async function verifyAdminPassword(password: string) {
    if (ADMIN_PASSWORD && typeof password === 'string' && safeEq(password, ADMIN_PASSWORD)) {
        const cookieStore = await cookies();
        cookieStore.set('admin_session', adminToken(), { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 60 * 60 * 8, path: '/' });
        return { success: true };
    }
    return { success: false, error: 'كلمة المرور غير صحيحة' };
}

// 2. Check Session (For initial load)
export async function checkAdminSession() {
    const cookieStore = await cookies();
    return !!ADMIN_PASSWORD && safeEq(cookieStore.get('admin_session')?.value || '', adminToken());
}

// 3. Delete Job
export async function deleteJob(id: string) {
    await requireAdmin();
    const supabase = getAdminClient();
    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { success: true };
}

// 4. Update Job
export async function updateJob(id: string, updates: any) {
    await requireAdmin();
    const supabase = getAdminClient();
    const { error } = await supabase.from('jobs').update(updates).eq('id', id);
    if (error) throw new Error(error.message);
    return { success: true };
}

// 5. Trigger Real Job Sync with AI
export async function triggerJobSync(limitPerSource: number = 10, source: 'all' = 'all') {
    try {
        await requireAdmin();
        console.log(`⚡ [Admin Action] تشغيل مزامنة الوظائف (المصدر: ${source}, الحد: ${limitPerSource})...`);
        const report = await jobAggregator.runSync({ limitPerSource, source });
        return { success: true, report };
    } catch (e: any) {
        console.error('❌ خطأ في تشغيل المزامنة:', e);
        return { success: false, error: e.message || 'فشلت المزامنة' };
    }
}

// 6. Purge Mock / Test Jobs
export async function purgeMockJobs() {
    try {
        await requireAdmin();
        console.log('🧹 [Admin Action] تنظيف الوظائف التجريبية...');
        const result = await jobAggregator.purgeMockJobs();
        return { success: true, result };
    } catch (e: any) {
        console.error('❌ خطأ في تنظيف الوظائف التجريبية:', e);
        return { success: false, error: e.message || 'فشل التنظيف' };
    }
}

// 7. Purge All Jobs (Clean Slate)
export async function purgeAllJobs() {
    try {
        await requireAdmin();
        console.log('🗑️ [Admin Action] تنظيف جدول الوظائف بالكامل...');
        const result = await jobAggregator.purgeAllJobs();
        return { success: true, result };
    } catch (e: any) {
        console.error('❌ خطأ في مسح الوظائف:', e);
        return { success: false, error: e.message || 'فشل المسح' };
    }
}

// 8. Get Applications
export async function getApplications() {
    await requireAdmin();
    const supabase = getAdminClient();

    const { data, error } = await supabase
        .from('applications')
        .select(`
            *,
            jobs (
                title
            )
        `)
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    return { success: true, data };
}

