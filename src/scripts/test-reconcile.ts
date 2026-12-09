// Release check for Jobiba sync safety. Needs SUPABASE_SERVICE_ROLE_KEY. Creates 2 temporary rows and removes them.
import { createClient } from '@supabase/supabase-js';
import { jobAggregator, normalizeJobUrl } from '@/services/jobAggregator.service';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const res: Array<[string, boolean, string]> = [];
const t = (n: string, ok: boolean, d = '') => { res.push([n, ok, d]); };

(async () => {
    const sync = await (jobAggregator as any).getSyncUserId();
    const closedLink = 'https://jobiba.com/job/zz-release-test-closed-0001';
    const employerLink = 'https://example.com/apply/zz-release-test-employer';
    const base = { user_id: sync, company_name: 'TEST', category: 'إدارة', city: 'الرياض', location: 'الرياض', description: 'release test', is_active: true };
    const ids: string[] = [];
    try {
        const a = await db.from('jobs').insert({ ...base, title: 'ZZ closed-test', application_link: closedLink }).select('id').single();
        const b = await db.from('jobs').insert({ ...base, title: 'ZZ employer-test', application_link: null }).select('id').single();
        if (a.error || b.error) throw new Error(String(a.error?.message || b.error?.message));
        ids.push(a.data!.id, b.data!.id);
        const state = async () => (await db.from('jobs').select('id,is_active').in('id', ids)).data!.reduce((m: any, r: any) => (m[r.id] = r.is_active, m), {});

        // 2) failed / partial / capped reads never unpublish
        const seenSome = new Set<string>();
        for (const reason of ['HTTP 500', 'page cap reached', 'time budget exceeded', 'empty feed']) {
            const r = await jobAggregator.reconcileJobiba({ seen: seenSome, complete: false, reason }, sync);
            t(`incomplete read (${reason}) closes nothing`, r.closed === 0 && !!r.skipped, JSON.stringify(r));
        }
        let s = await state();
        t('after incomplete reads both test jobs still active', s[ids[0]] === true && s[ids[1]] === true);

        // real complete read (live Jobiba feed)
        const feed = await jobAggregator.fetchFromJobibaSaudi();
        t('live feed read is complete and paginated', feed.complete && feed.pages >= 1 && feed.seen.size > 0, `pages=${feed.pages} seen=${feed.seen.size} saudi=${feed.jobs.length}`);
        // 1) closed job removed after a complete read; 3) non-imported job untouched
        const r = await jobAggregator.reconcileJobiba(feed, sync);
        s = await state();
        t('closed imported job (not in feed) is deactivated after complete read', s[ids[0]] === false, JSON.stringify(r));
        t('employer-style job (no jobiba link) untouched by sync', s[ids[1]] === true);
        // public visibility of the closed job
        const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
        const vis = await anon.from('jobs').select('id').eq('is_active', true).in('id', [ids[0]]);
        t('closed job excluded from is_active=true queries (search, sitemap, category, city)', (vis.data || []).length === 0);
        // mass-closure guard
        t('live jobs still in feed were not closed', (await db.from('jobs').select('id,application_link,is_active').eq('user_id', sync).like('application_link', 'https://jobiba.com/job/%').neq('id', ids[0])).data!.every((x: any) => x.is_active === feed.seen.has(normalizeJobUrl(x.application_link))));
    } catch (e: any) { t('harness error', false, e.message); }
    finally { if (ids.length) await db.from('jobs').delete().in('id', ids); }
    for (const [n, ok, d] of res) console.log(ok ? 'PASS' : 'FAIL', '|', n, '|', d);
    process.exit(res.every(r => r[1]) ? 0 : 1);
})();
