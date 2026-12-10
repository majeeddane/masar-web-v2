export const JOBIBA_JOB_PREFIX = 'https://jobiba.com/job/';

// Return the exact feed URL, not a rewritten redirect or tracking URL.
export function jobibaUrl(value?: string | null): string | null {
    if (typeof value !== 'string' || !value.startsWith(JOBIBA_JOB_PREFIX)) return null;
    try {
        const u = new URL(value);
        return u.origin === 'https://jobiba.com' && !u.username && !u.password &&
            /^\/job\/[\w%-]+\/?$/.test(u.pathname) && !/[\s\\]/.test(value) ? value : null;
    } catch { return null; }
}

export function maxJobAgeDays(): number {
    return Math.min(4, Math.max(1, Number.parseInt(process.env.MAX_JOB_AGE_DAYS || '4', 10) || 4));
}

export function freshJobDate(value?: string | null, now = Date.now()): boolean {
    const date = Date.parse(value || '');
    return Number.isFinite(date) && date <= now && date >= now - maxJobAgeDays() * 86_400_000;
}
