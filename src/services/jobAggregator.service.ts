import { JOBIBA_JOB_PREFIX, jobibaUrl, freshJobDate, maxJobAgeDays } from '@/lib/jobiba';
import type { SourceAdapter } from '@/services/sources';
import { createClient } from '@supabase/supabase-js';
import { SAUDI_CITIES } from '@/lib/constants';
import { processRealJobWithAI, extractEmails, extractSaudiPhones, RawJobInput, ProcessedRealJob } from '@/lib/ai';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xyz.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

const getAdminSupabase = () => createClient(supabaseUrl, serviceRoleKey);

export { JOBIBA_JOB_PREFIX } from '@/lib/jobiba';
export function normalizeJobUrl(u: string): string {
    try { const x = new URL(u); x.hash = ''; x.search = ''; return (x.origin + x.pathname).replace(/\/+$/, ''); } catch { return ''; }
}

export interface SyncOptions {
    limitPerSource?: number;
    source?: 'all';
}

export interface SyncReport {
    timestamp: string;
    totalFetched: number;
    alreadyExisted: number;
    newJobsProcessed: number;
    successfullyInserted: number;
    failed: number;
    insertedJobs: Array<{ title: string; company: string; category: string; url: string }>;
    errors: string[];
    skippedNoContact: number;
    skippedNotRewritten: number;
    skippedOld: number;
    expiredDrafts: number;
    reconcile?: { closed: number; reopened: number; skipped?: string };
}


export class JobAggregatorService {
    // Source: Jobiba public job feed, Saudi Arabia (https://jobiba.com/job-feeds).
    // Free, no key. The page offers the feeds to job sites and aggregators and asks consumers to
    // follow the next links and remove jobs that no longer appear. Jobs link back to Jobiba pages.
    async fetchFromJobibaSaudi(): Promise<{ jobs: RawJobInput[]; seen: Set<string>; complete: boolean; pages: number; reason?: string }> {
        const CITY_AR: Record<string, string> = {
            riyadh: 'الرياض', jeddah: 'جدة', makkah: 'مكة المكرمة', mecca: 'مكة المكرمة', medina: 'المدينة المنورة',
            madinah: 'المدينة المنورة', dammam: 'الدمام', khobar: 'الخبر', 'al khobar': 'الخبر', dhahran: 'الظهران',
            hofuf: 'الأحساء', 'al hofuf': 'الأحساء', ahsa: 'الأحساء', taif: 'الطائف', buraidah: 'بريدة', tabuk: 'تبوك',
            abha: 'أبها', 'khamis mushait': 'خميس مشيط', jazan: 'جازان', jizan: 'جازان', najran: 'نجران', hail: 'حائل',
            jubail: 'الجبيل', yanbu: 'ينبع', kharj: 'الخرج', 'al kharj': 'الخرج', neom: 'تبوك',
        };
        const MAX_PAGES = 100; // a country feed is a handful of pages; hitting this cap means the read is NOT complete
        const TIME_BUDGET_MS = 12_000;
        const started = Date.now();
        const out: RawJobInput[] = [];
        const seen = new Set<string>();
        let next: string | null = 'https://jobiba.com/feeds/sa/feed.json';
        let pages = 0;
        const visited = new Set<string>();
        const headers = { 'User-Agent': 'MasarPlatform/2.0 (+https://masar-web-v2.vercel.app)' };
        const readPage = async (url: string): Promise<any> => {
            const parsed = new URL(url);
            if (parsed.origin !== 'https://jobiba.com' || parsed.username || parsed.password || parsed.search || parsed.hash || !/^\/feeds\/sa\/feed(?:\/after-[a-z0-9-]+)?\.json$/.test(parsed.pathname)) throw new Error('Invalid Jobiba feed URL');
            const res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(Math.max(1, Math.min(8_000, TIME_BUDGET_MS - (Date.now() - started)))), cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status} from Jobiba`);
            const data = await res.json();
            if (!data || !Array.isArray(data.jobs)) throw new Error('Unexpected feed shape');
            return data;
        };
        try {
            while (next) {
                if (pages >= MAX_PAGES) return { jobs: out, seen, complete: false, pages, reason: 'page cap reached' };
                if (Date.now() - started > TIME_BUDGET_MS) return { jobs: out, seen, complete: false, pages, reason: 'time budget exceeded' };
                if (visited.has(next)) throw new Error('Repeated feed page');
                visited.add(next);
                const data = await readPage(next);
                pages++;
                for (const j of data.jobs) {
                    const applyUrl = jobibaUrl(j.apply_url || j.url);
                    if (!applyUrl) continue;
                    const key = normalizeJobUrl(applyUrl);
                    seen.add(key);
                    if (jobibaUrl(j.url)) seen.add(normalizeJobUrl(j.url));
                    // The official Saudi-only feed is authoritative when the city is not provided.
                    const loc = typeof j.location === 'string' ? j.location : '';
                    if (typeof j.title !== 'string' || !j.title.trim()) continue;
                    const expiry = Date.parse(j.expiry_date || '');
                    if (Number.isFinite(expiry) && expiry <= Date.now()) continue;
                    const lc = loc.toLowerCase();
                    const ck = Object.keys(CITY_AR).find(k => lc.split(/[,،]/).some((part: string) => part.trim() === k));
                    const city = ck ? CITY_AR[ck] : '';
                    out.push({
                        title: j.title || 'وظيفة',
                        company: j.company || 'شركة',
                        description: j.description || '',
                        url: applyUrl,
                        location: city ? `${city}، السعودية` : 'السعودية',
                        salary: j.salary_min && j.salary_max ? `${j.salary_min} - ${j.salary_max} ${j.salary_currency || 'SAR'}` : '',
                        category: j.category || '',
                        job_type: j.employment_type || 'Full-time',
                        source_name: 'Jobiba',
                        postedAt: j.date_posted || '',
                        expiresAt: Number.isFinite(expiry) ? new Date(expiry).toISOString() : undefined,
                        factsOnly: true,
                    });
                }
                next = data.next_url || null;
            }
        } catch (error: any) {
            console.error('[Jobiba] fetch error:', error?.message || error);
            return { jobs: out, seen, complete: false, pages, reason: String(error?.message || error) };
        }
        // complete only if the chain ended by itself (no next link) after at least one page with jobs
        return { jobs: out, seen, complete: pages > 0 && seen.size > 0, pages, reason: seen.size === 0 ? 'empty feed' : undefined };
    }

    // Source: job.mshatly.com public RSS feed (robots.txt allows crawling; no terms page found).
    // Polite: identified User-Agent, max 3 feed pages, 1.5 s between requests, stops on any non-200.
    // Only FACTS are kept: every ad is rewritten by the AI in its own words (see ProcessedRealJob/factsOnly); no source link is stored.
    async fetchFromMshatly(): Promise<{ jobs: RawJobInput[]; complete: boolean; pages: number; reason?: string }> {
        const headers = { 'User-Agent': 'MasarPlatform/2.0 (+https://masar-web-v2.vercel.app)', 'Accept': 'application/rss+xml' };
        const out: RawJobInput[] = [];
        let pages = 0;
        const decode = (x: string) => x.replace(/<!\[CDATA\[|\]\]>/g, '');
        for (let page = 1; page <= 3; page++) {
            try {
                if (page > 1) await new Promise(r => setTimeout(r, 1500));
                const res = await fetch(`https://job.mshatly.com/feed/${page > 1 ? `?paged=${page}` : ''}`, { headers, signal: AbortSignal.timeout(3_000), cache: 'no-store' });
                if (!res.ok) return { jobs: out, complete: false, pages, reason: `HTTP ${res.status}` };
                const xml = await res.text();
                pages++;
                const items = xml.split('<item>').slice(1);
                if (!items.length) break;
                for (const it of items) {
                    const title = decode((it.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim();
                    const guid = (it.match(/\?p=(\d+)/) || [])[1];
                    const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
                    const pubMs = Date.parse(pub.trim());
                    const html = decode((it.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/) || [])[1] || '');
                    if (!title || !guid || !html) continue;
                    out.push({
                        title,
                        company: '',
                        description: html,
                        url: `src://mshatly/${guid}`, // private dedupe key; not an http link, so it can never be shown as a link
                        location: '',
                        job_type: 'Full-time',
                        source_name: 'mshatly',
                        postedAt: isNaN(pubMs) ? '' : new Date(pubMs).toISOString(),
                        factsOnly: true,
                    });
                }
            } catch (e: any) {
                return { jobs: out, complete: false, pages, reason: String(e?.message || e) };
            }
        }
        return { jobs: out, complete: true, pages };
    }

    // The sync owner: imported jobs belong to this profile. Employer-posted jobs never do.
    private async getSyncUserId(): Promise<string> {
        const supabase = getAdminSupabase();
        let id = 'cf649393-bdd3-49e0-b1ca-e83452ce92fa';
        try {
            const { data: adminUser } = await supabase.from('profiles').select('id').eq('is_admin', true).limit(1).maybeSingle();
            if (adminUser?.id) id = adminUser.id;
            else {
                const { data: anyUser } = await supabase.from('profiles').select('id').limit(1).maybeSingle();
                if (anyUser?.id) id = anyUser.id;
            }
        } catch { /* keep default */ }
        return id;
    }

    // Closes imported Jobiba jobs that no longer appear in a COMPLETE read. Never runs on a partial read.
    // Touches only rows that are (a) owned by the sync user and (b) have a jobiba.com/job/ link.
    async reconcileJobiba(feed: { seen: Set<string>; complete: boolean; reason?: string }, syncUserId: string): Promise<{ closed: number; reopened: number; skipped?: string }> {
        if (!feed.complete) return { closed: 0, reopened: 0, skipped: `read incomplete (${feed.reason || 'unknown'}), nothing closed` };
        const supabase = getAdminSupabase();
        const { data: rows, error } = await supabase
            .from('jobs')
            .select('id, application_link, is_active, type')
            .eq('user_id', syncUserId)
            .like('application_link', JOBIBA_JOB_PREFIX + '%')
            .limit(20000);
        if (error || !rows) return { closed: 0, reopened: 0, skipped: `could not list imported jobs: ${error?.message}` };
        // drafts and rejected rows are managed in the admin review queue, never by reconcile
        const live = rows.filter((r: any) => r.type !== 'draft' && r.type !== 'rejected');
        const active = live.filter((r: any) => r.is_active);
        const toClose = active.filter((r: any) => !feed.seen.has(normalizeJobUrl(r.application_link)));
        // Never auto-reopen: a job may have been closed by an admin or expired.
        // safety net: a sudden mass disappearance is treated as a bad read, not as real closures
        if (active.length >= 20 && toClose.length > active.length * 0.5) {
            return { closed: 0, reopened: 0, skipped: `would close ${toClose.length}/${active.length} jobs at once, treated as a bad read` };
        }
        const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
        let closed = 0, reopened = 0;
        for (const ids of chunk(toClose.map((r: any) => r.id), 100)) {
            const { error: e } = await supabase.from('jobs').update({ is_active: false }).in('id', ids).eq('user_id', syncUserId);
            if (!e) closed += ids.length;
        }
        return { closed, reopened };
    }

    // 4. فحص الروابط الموجودة مسبقاً في قاعدة البيانات لمنع التكرار
    async filterDuplicates(rawJobs: RawJobInput[]): Promise<{ uniqueJobs: RawJobInput[]; duplicateCount: number }> {
        const supabase = getAdminSupabase();
        const urls = rawJobs.map(j => j.url).filter(Boolean);

        if (urls.length === 0) {
            return { uniqueJobs: rawJobs, duplicateCount: 0 };
        }

        // chunked: a single .in() with ~900 URLs exceeds the request URL limit and silently disabled dedupe
        const existingJobs: any[] = [];
        let error: any = null;
        for (let i = 0; i < urls.length && !error; i += 40) {
            const { data, error: e } = await supabase.from('jobs').select('application_link').in('application_link', urls.slice(i, i + 40));
            if (e) error = e; else existingJobs.push(...(data || []));
        }

        if (error) {
            // fail closed: if we cannot check duplicates, import nothing this run
            console.warn('⚠️ duplicate check failed, importing nothing this run:', error.message);
            return { uniqueJobs: [], duplicateCount: rawJobs.length };
        }

        const existingSet = new Set<string>();
        (existingJobs || []).forEach((j: any) => {
            if (j.application_link) existingSet.add(j.application_link);
        });

        const seenInBatch = new Set<string>();
        const uniqueJobs: RawJobInput[] = [];
        let duplicateCount = 0;

        for (const job of rawJobs) {
            if (!job.url || existingSet.has(job.url) || seenInBatch.has(job.url)) {
                duplicateCount++;
            } else {
                seenInBatch.add(job.url);
                uniqueJobs.push(job);
            }
        }

        return { uniqueJobs, duplicateCount };
    }

    // 5. محرك المزامنة والمعالجة الشاملة
    async runSync(options: SyncOptions = {}): Promise<SyncReport> {
        const runStarted = Date.now();
        const envLimit = parseInt(process.env.JOBS_PER_RUN || '30', 10);
        const limitPerSource = Math.min(Math.max(options.limitPerSource || envLimit || 30, 1), 60);
        const source = options.source || 'all';

        const report: SyncReport = {
            timestamp: new Date().toISOString(),
            totalFetched: 0,
            alreadyExisted: 0,
            newJobsProcessed: 0,
            successfullyInserted: 0,
            failed: 0,
            skippedNoContact: 0,
            skippedNotRewritten: 0,
            skippedOld: 0,
            expiredDrafts: 0,
            insertedJobs: [],
            errors: []
        };

        const rawJobsList: RawJobInput[] = [];
        const rawLimit = Number.parseInt(process.env.JOBIBA_MAX_PER_RUN ?? '10', 10);
        const jobibaLimit = process.env.ENABLE_JOBIBA === 'false' ? 0 : Math.min(30, Math.max(0, Number.isFinite(rawLimit) ? rawLimit : 10));

        // Foreign sources (Jobicy, Arbeitnow, Remotive) were removed: the site is Saudi-only.
        // Add approved Saudi sources here (licensed feed / official API / employer-submitted feed),
        // each returning RawJobInput[] with a source link. See SAUDI-SOURCES.md.
        const syncUserId = await this.getSyncUserId();
        // Registered sources. Only adapters with termsStatus 'approved' are read; the rest are listed but never fetched.
        const adapters: SourceAdapter[] = [
            {
                id: 'jobiba', name: 'Jobiba', termsStatus: jobibaLimit > 0 ? 'approved' : 'pending', linkPrefix: JOBIBA_JOB_PREFIX,
                termsNote: 'Public feed for job sites: attribution, exact direct application link, at most one read per hour.',
                fetch: async () => {
                    const { data, error } = await getAdminSupabase().rpc('claim_jobiba_feed');
                    if (error) return { jobs: [], seen: new Set<string>(), complete: false, pages: 0, reason: 'Run supabase/jobiba-p10.sql before enabling Jobiba' };
                    if (data !== true) return { jobs: [], seen: new Set<string>(), complete: false, pages: 0, reason: 'Jobiba feed already read within the last hour' };
                    return this.fetchFromJobibaSaudi();
                },
            },
            {
                id: 'mshatly', name: 'job.mshatly.com',
                // OFF by default. Turn on with one Vercel env var: ENABLE_MSHATLY=true
                termsStatus: process.env.ENABLE_MSHATLY === 'true' ? 'approved' : 'pending',
                termsNote: 'robots allows crawling, no terms page; facts only, AI-rewritten, no source link, low rate.',
                fetch: async () => this.fetchFromMshatly(),
            },
        ];
        for (const ad of adapters.filter(a => a.termsStatus === 'approved')) {
            try {
                const feed: any = await ad.fetch();
                rawJobsList.push(...feed.jobs);
                if (ad.id === 'jobiba') {
                    if (feed.reason?.includes('jobiba-p10.sql')) report.errors.push('Jobiba: نفّذ خطوة SQL من ملف الرفع أولاً.');
                    report.reconcile = await this.reconcileJobiba(feed, syncUserId);
                    console.log('[Jobiba] pages:', feed.pages, 'complete:', feed.complete, 'reconcile:', JSON.stringify(report.reconcile));
                }
            } catch (e: any) {
                report.errors.push(`المصدر ${ad.name}: ${e?.message || e}`);
            }
        }

        report.totalFetched = rawJobsList.length;

        // Freshness rule: only ads posted within the last MAX_JOB_AGE_DAYS (default 4). No date = skipped.
        const maxAgeDays = maxJobAgeDays();
        const cutoffMs = Date.now() - maxAgeDays * 86_400_000;
        for (let i = rawJobsList.length - 1; i >= 0; i--) {
            if (!freshJobDate(rawJobsList[i].postedAt)) { rawJobsList.splice(i, 1); report.skippedOld++; }
        }
        // Auto-expire unpublished drafts older than the same window (hidden tombstone, so they are not re-pulled).
        try {
            const { data: exp } = await getAdminSupabase().from('jobs').update({ type: 'rejected' })
                .eq('type', 'draft').eq('is_active', false).or(`source_posted_at.lt.${new Date(cutoffMs).toISOString()},and(source_posted_at.is.null,created_at.lt.${new Date(cutoffMs).toISOString()})`).select('id');
            report.expiredDrafts = exp?.length || 0;
        } catch (e: any) { report.errors.push(`انتهاء المسودات: ${e?.message || e}`); }


        // فلترة التكرار
        const { uniqueJobs, duplicateCount } = await this.filterDuplicates(rawJobsList);
        report.alreadyExisted = duplicateCount;
        // limit new jobs processed per run (AI rewrite time); the rest are picked up on the next daily run
        // second dedupe layer: same title + company (+ city) already imported or repeated inside this batch
        const normKey = (t: string, c: string, l?: string) => `${t}|${c}|${l || ''}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, ' ').trim();
        {
            const sb = getAdminSupabase();
            const { data: recent } = await sb.from('jobs').select('title, company_name, location').eq('user_id', syncUserId).limit(10000);
            const have = new Set((recent || []).map((r: any) => normKey(r.title, r.company_name)));
            const seenBatch = new Set<string>();
            for (let i = uniqueJobs.length - 1; i >= 0; i--) {
                const k = normKey(uniqueJobs[i].title, uniqueJobs[i].company);
                if (seenBatch.has(k) || have.has(k)) { uniqueJobs.splice(i, 1); report.alreadyExisted++; } else seenBatch.add(k);
            }
        }
        // Contact-only publishing: a job is published only if its ad text has a phone or an email (REQUIRE_CONTACT=false turns this off).
        if (process.env.REQUIRE_CONTACT !== 'false') {
            for (let i = uniqueJobs.length - 1; i >= 0; i--) {
                const txt = `${uniqueJobs[i].title} ${uniqueJobs[i].description}`;
                if (!(uniqueJobs[i].source_name === 'Jobiba' && jobibaUrl(uniqueJobs[i].url)) && extractEmails(txt).length === 0 && extractSaudiPhones(txt).length === 0) { uniqueJobs.splice(i, 1); report.skippedNoContact++; }
            }
        }
        // Do not crowd out direct-contact sources. Cap Jobiba independently.
        uniqueJobs.sort((a, b) => Number(a.source_name === 'Jobiba') - Number(b.source_name === 'Jobiba') || Date.parse(b.postedAt || '') - Date.parse(a.postedAt || ''));
        let jobibaCount = 0;
        for (let i = 0; i < uniqueJobs.length; i++) {
            if (uniqueJobs[i].source_name === 'Jobiba' && ++jobibaCount > jobibaLimit) { uniqueJobs.splice(i, 1); i--; }
        }
        uniqueJobs.splice(limitPerSource);
        report.newJobsProcessed = uniqueJobs.length;

        console.log(`📊 إجمالي الوظائف المسحوبة: ${report.totalFetched} | الوظائف المكررة: ${duplicateCount} | وظائف جديدة للمعالجة: ${uniqueJobs.length}`);

        const supabase = getAdminSupabase();

        const defaultUserId: string = syncUserId;

        // Clean + format every job (AI in small parallel batches with a global time budget; the rest use deterministic formatting)
        const deadline = runStarted + 42_000;
        const processedList: Array<ProcessedRealJob> = [];
        for (let i = 0; i < uniqueJobs.length; i += 5) {
            const chunk = uniqueJobs.slice(i, i + 5);
            const remaining = deadline - Date.now();
            const useAI = remaining > 3_500;
            const timeoutMs = Math.max(1_000, Math.min(8_000, Math.floor((remaining - 1_500) / 2)));
            processedList.push(...await Promise.all(chunk.map(j => processRealJobWithAI(j, { useAI, timeoutMs }))));
        }

        for (let idx = 0; idx < uniqueJobs.length; idx++) {
            const rawJob = uniqueJobs[idx];
            try {
                const processed = processedList[idx];
                // third-party text is published only after the AI rewrote it in its own words
                if (rawJob.factsOnly && !processed.ai_used) { report.skippedNotRewritten++; continue; }

                const fromJobiba = rawJob.source_name === 'Jobiba';
                const autoPublish = !fromJobiba && process.env.AUTO_PUBLISH === 'true';
                const payload: any = {
                    user_id: defaultUserId,
                    title: processed.title,
                    // the pre-translation title, kept so the original stays available on the job page
                    title_original: rawJob.title && rawJob.title.trim() && rawJob.title.trim() !== processed.title.trim() ? rawJob.title.trim().slice(0, 200) : null,
                    company_name: processed.company_name || processed.company,
                    category: processed.category,
                    city: SAUDI_CITIES.find(c => c !== 'الكل' && `${processed.city || ''} ${processed.location || ''}`.includes(c)) || processed.city || 'السعودية',
                    location: processed.location || 'عن بعد',
                    type: processed.job_type || 'Full-time',
                    job_type: processed.job_type || 'Full-time',
                    experience_level: processed.experience_level,
                    salary_min: processed.salary_min,
                    salary_max: processed.salary_max,
                    salary_range: processed.salary_range,
                    description: fromJobiba ? processed.description.replace(/\n*📞 للتقديم[^\n]*$/, '') : processed.description,
                    phone: fromJobiba ? null : processed.contact_phone || processed.phone_number || null,
                    phone_number: fromJobiba ? null : processed.contact_phone || processed.phone_number || null,
                    contact_phone: fromJobiba ? null : processed.contact_phone || null,
                    email: fromJobiba ? null : processed.contact_email || null,
                    contact_email: fromJobiba ? null : processed.contact_email || null,
                    source_posted_at: rawJob.postedAt || null,
                    source_expires_at: rawJob.expiresAt || null,
                    application_link: processed.application_link,
                    // saved as a DRAFT for the daily admin review (AUTO_PUBLISH=true would publish directly)
                    is_active: autoPublish,
                    ...(autoPublish ? {} : { type: 'draft' }),
                };

                let { data, error } = await supabase.from('jobs').insert(payload).select('id').single();

                if (error && /title_original/i.test(error.message || '')) {
                    // supabase/titles-p11.sql not run yet: import anyway, without the original-title column
                    delete payload.title_original;
                    ({ data, error } = await supabase.from('jobs').insert(payload).select('id').single());
                }

                if (error) {
                    throw error;
                }

                report.successfullyInserted++;
                report.insertedJobs.push({
                    title: processed.title,
                    company: processed.company_name,
                    category: processed.category,
                    url: processed.application_link
                });

                console.log(`✅ [${report.successfullyInserted}] تم إدراج الوظيفة بنجاح: ${processed.title} [${processed.category}]`);

            } catch (err: any) {
                console.error(`❌ فشل حفظ الوظيفة (${rawJob.title}):`, err?.message || err);
                report.failed++;
                report.errors.push(`خطأ في وظيفة "${rawJob.title}": ${err?.message || err}`);
            }
        }

        return report;
    }

    // 6. حذف الوظائف التجريبية
    async purgeMockJobs(): Promise<{ deletedCount: number; message: string }> {
        const supabase = getAdminSupabase();

        const { data: allJobs, error: fetchErr } = await supabase
            .from('jobs')
            .select('id, title, description, application_link');

        if (fetchErr) {
            throw new Error(`خطأ في قراءة الوظائف: ${fetchErr.message}`);
        }

        const mockIds = (allJobs || [])
            .filter((j: any) => {
                const titleLower = (j.title || '').toLowerCase();
                const descLower = (j.description || '').toLowerCase();
                const isMock =
                    titleLower.includes('mock') ||
                    titleLower.includes('test') ||
                    titleLower.includes('تجريب') ||
                    descLower.includes('mocked') ||
                    descLower.includes('syntax error fixed') ||
                    descLower.includes('test description');
                return isMock;
            })
            .map((j: any) => j.id);

        if (mockIds.length === 0) {
            return { deletedCount: 0, message: 'لا توجد وظائف تجريبية لحذفها' };
        }

        const { error: deleteErr } = await supabase
            .from('jobs')
            .delete()
            .in('id', mockIds);

        if (deleteErr) {
            throw new Error(`خطأ في حذف الوظائف التجريبية: ${deleteErr.message}`);
        }

        return {
            deletedCount: mockIds.length,
            message: `تم حذف ${mockIds.length} وظيفة تجريبية بنجاح!`
        };
    }

    // 7. حذف كافة الوظائف إذا رغب المدير في تنظيف كامل
    async purgeAllJobs(): Promise<{ deletedCount: number; message: string }> {
        const supabase = getAdminSupabase();
        // only sync-imported jobs: employer-posted jobs are never deleted by this tool
        const syncUserId = await this.getSyncUserId();
        const { data, error } = await supabase.from('jobs').delete().eq('user_id', syncUserId).like('application_link', JOBIBA_JOB_PREFIX + '%').select('id');
        if (error) throw new Error(error.message);
        return {
            deletedCount: data?.length || 0,
            message: `تم حذف الوظائف المستوردة من المصدر (${data?.length || 0} وظيفة)`
        };
    }
}

export const jobAggregator = new JobAggregatorService();
