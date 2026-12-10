// Arabic display titles. Imported jobs get their title localized at intake (original kept in
// title_original). Employer-posted jobs are never overwritten: an Arabic display title lives in
// title_ar and these helpers pick it for rendering everywhere.

export function jobDisplayTitle(job: { title?: string | null; title_ar?: string | null }): string {
    const ar = String(job?.title_ar || '').trim();
    return ar || String(job?.title || '');
}

// The original-language title worth showing under a localized display title ('' when none).
export function jobOriginalTitle(job: { title?: string | null; title_ar?: string | null; title_original?: string | null }): string {
    const t = String(job?.title || '').trim();
    const orig = String(job?.title_original || '').trim();
    if (orig && orig !== t) return orig; // imported job: title was replaced, this is the source title
    const ar = String(job?.title_ar || '').trim();
    if (ar && t && ar !== t) return t; // employer job: title kept, shown under the Arabic display title
    return '';
}
