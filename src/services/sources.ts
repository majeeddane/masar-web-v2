import type { RawJobInput } from '@/lib/ai';

// One adapter per job source. A source is READ only when termsStatus === 'approved'
// (its terms/robots/feed allow storing and republishing, checked and written in `termsNote`).
// To add a source: create an adapter, set termsStatus 'pending' until its terms are verified, then switch to 'approved'.
export interface SourceFetchResult {
    jobs: RawJobInput[];
    seen?: Set<string>;   // every open job URL in the source (used to close jobs that disappeared)
    complete?: boolean;   // true only if the whole source was read
    reason?: string;
}
export interface SourceAdapter {
    id: string;
    name: string;
    termsStatus: 'approved' | 'pending' | 'rejected';
    termsNote: string;
    /** public URL prefix of this source's job pages, used for scoped reconcile (optional) */
    linkPrefix?: string;
    fetch: () => Promise<SourceFetchResult>;
}
