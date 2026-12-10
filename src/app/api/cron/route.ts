import { NextResponse } from 'next/server';
import { jobAggregator } from '@/services/jobAggregator.service';
import { localizeLatinTitles } from '@/lib/localizeTitles';
import { createClient } from '@supabase/supabase-js';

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

        // Arabic titles sweep: catches anything intake missed (AI down at import time) and
        // employer-posted English titles (display title only, employer original never overwritten).
        // Small batches so the rest rolls to the next daily run.
        let titleSweep: any = null;
        try {
            const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
            if (url && key && process.env.GEMINI_API_KEY) {
                const sb = createClient(url, key, { auth: { persistSession: false } });
                const drafts = await localizeLatinTitles(sb, { scope: 'drafts', batch: 8 });
                const published = await localizeLatinTitles(sb, { scope: 'published', batch: 8 });
                titleSweep = {
                    drafts: drafts.localized,
                    published: published.localized + published.displayOnly,
                    failed: drafts.failed + published.failed,
                    remaining: drafts.remaining + published.remaining,
                };
            }
        } catch (e: any) {
            titleSweep = { error: e?.message || String(e) };
        }
        return NextResponse.json({ success: true, report, titleSweep });
    } catch (error: any) {
        console.error('[Cron Error]', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
