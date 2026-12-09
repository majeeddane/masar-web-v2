import { NextResponse } from 'next/server';
import { jobAggregator } from '@/services/jobAggregator.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
// Fails closed: without a configured secret the endpoint refuses to run.
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
        return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 503 });
    }
    if (request.headers.get('authorization') !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const report = await jobAggregator.runSync({ source: 'all' }) /* volume = JOBS_PER_RUN env (default 30) */;
        return NextResponse.json({ success: true, report });
    } catch (error: any) {
        console.error('[Cron Error]', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
