import { hasArabic, localizeJobTitle } from '@/lib/ai';
import { JOBIBA_JOB_PREFIX } from '@/lib/jobiba';

// Shared Arabic-title sweep, used by the admin localize route and the daily cron.
// Drafts and published imported rows are system content: the title is replaced and the original
// kept in title_original. Employer-posted rows are never overwritten: only title_ar is set.
export interface LocalizeExample { old: string; now: string; mode: 'replaced' | 'display'; }
export interface LocalizeResult {
    localized: number;      // titles replaced (drafts + imported published)
    displayOnly: number;    // employer rows that got an Arabic display title (title untouched)
    failed: number;         // attempted but not translated/updated - stays Latin, retryable
    remaining: number;      // Latin rows not attempted in this call
    latin: number;          // Latin rows still needing work after this call's successes are applied
    examples: LocalizeExample[];
    columnsMissing: boolean; // titles-p11.sql not run yet
}

export function isImportedJob(row: { application_link?: string | null }): boolean {
    const l = String(row?.application_link || '');
    return l.startsWith(JOBIBA_JOB_PREFIX) || l.startsWith('src://');
}

const COLS = 'id,title,title_ar,title_original,application_link';
const COLS_FALLBACK = 'id,title,application_link';

export async function localizeLatinTitles(sb: any, opts: { scope: 'drafts' | 'published'; batch?: number }): Promise<LocalizeResult> {
    const scope = opts.scope;
    const batchSize = Math.min(20, Math.max(1, opts.batch ?? 6));
    let columnsMissing = false;

    let q = sb.from('jobs').select(COLS).not('title', 'is', null).order('created_at', { ascending: false }).limit(600);
    if (scope === 'drafts') q = q.eq('type', 'draft').eq('is_active', false);
    else q = q.eq('is_active', true).neq('type', 'draft').neq('type', 'rejected');
    let { data, error } = (await q) as any;
    if (error && /title_ar|title_original/i.test(error.message || '')) {
        columnsMissing = true;
        let q2 = sb.from('jobs').select(COLS_FALLBACK).not('title', 'is', null).order('created_at', { ascending: false }).limit(600);
        if (scope === 'drafts') q2 = q2.eq('type', 'draft').eq('is_active', false);
        else q2 = q2.eq('is_active', true).neq('type', 'draft').neq('type', 'rejected');
        ({ data, error } = (await q2) as any);
    }
    if (error) throw error;

    const latin = (data || []).filter((r: any) =>
        r.title && !hasArabic(r.title) && !(r.title_ar && hasArabic(r.title_ar)));
    const batch = latin.slice(0, batchSize);
    const examples: LocalizeExample[] = [];
    let localized = 0, displayOnly = 0, failed = 0;

    await Promise.all(batch.map(async (r: any) => {
        const ar = await localizeJobTitle(r.title, { timeoutMs: 12000 });
        if (!ar || ar === r.title) { failed++; return; }
        const replace = scope === 'drafts' || isImportedJob(r);
        const patch: any = replace
            ? (columnsMissing ? { title: ar } : { title: ar, title_original: r.title_original || r.title })
            : (columnsMissing ? null : { title_ar: ar });
        if (!patch) { failed++; return; } // employer row and titles-p11.sql not run yet
        let uq = sb.from('jobs').update(patch).eq('id', r.id);
        if (scope === 'drafts') uq = uq.eq('type', 'draft');
        else uq = uq.eq('is_active', true).neq('type', 'draft').neq('type', 'rejected');
        const { error: ue } = await uq;
        if (ue) { failed++; return; }
        if (replace) localized++; else displayOnly++;
        if (examples.length < 5) examples.push({ old: r.title, now: ar, mode: replace ? 'replaced' : 'display' });
    }));

    return {
        localized, displayOnly, failed,
        remaining: Math.max(0, latin.length - batch.length),
        latin: latin.length,
        examples, columnsMissing,
    };
}
