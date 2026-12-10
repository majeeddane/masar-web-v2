'use client';
import { useEffect, useState } from 'react';

// Publish date/time on Masar (Riyadh time) + a live Arabic relative age that updates every minute.
function plural(n: number, one: string, two: string, few: string, many: string): string {
    if (n === 1) return `قبل ${one}`;
    if (n === 2) return `قبل ${two}`;
    if (n >= 3 && n <= 10) return `قبل ${n} ${few}`;
    return `قبل ${n} ${many}`;
}
export function relativeAr(ms: number): string {
    const m = Math.floor(ms / 60_000);
    if (m < 1) return 'الآن';
    if (m < 60) return plural(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة');
    const h = Math.floor(m / 60);
    if (h < 24) return plural(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
    const d = Math.floor(h / 24);
    if (d < 30) return plural(d, 'يوم', 'يومين', 'أيام', 'يوم');
    const mo = Math.floor(d / 30);
    return plural(mo, 'شهر', 'شهرين', 'أشهر', 'شهر');
}
export function stampAr(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const date = d.toLocaleDateString('en-GB', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' });
    const time = d.toLocaleTimeString('en-US', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hour12: true }).replace('AM', 'ص').replace('PM', 'م');
    return `${date} - ${time}`;
}

export default function PostedAt({ iso, className = '', showPrefix = false }: { iso?: string | null; className?: string; showPrefix?: boolean }) {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        setNow(Date.now());
        const t = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(t);
    }, []);
    if (!iso) return null;
    const t = new Date(iso).getTime();
    if (isNaN(t)) return null;
    const stamp = stampAr(iso);
    return (
        <span className={className} dir="rtl" suppressHydrationWarning title={stamp}>
            {showPrefix && <span>نُشرت </span>}
            <span>{stamp}</span>
            {now !== null && <span className="font-bold"> ({relativeAr(Math.max(0, now - t))})</span>}
        </span>
    );
}
