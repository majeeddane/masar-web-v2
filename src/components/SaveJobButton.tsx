'use client';
import { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';

const KEY = 'masar_saved_jobs';
export function readSaved(): string[] {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}

export default function SaveJobButton({ jobId, className = '' }: { jobId: string; className?: string }) {
    const [saved, setSaved] = useState(false);
    useEffect(() => { setSaved(readSaved().includes(jobId)); }, [jobId]);
    const toggle = (e: React.MouseEvent) => {
        e.preventDefault(); e.stopPropagation();
        const cur = readSaved();
        const next = cur.includes(jobId) ? cur.filter((x) => x !== jobId) : [jobId, ...cur].slice(0, 200);
        localStorage.setItem(KEY, JSON.stringify(next));
        setSaved(next.includes(jobId));
        window.dispatchEvent(new Event('masar-saved-change'));
    };
    return (
        <button type="button" onClick={toggle} aria-pressed={saved} aria-label={saved ? 'إزالة من المحفوظة' : 'حفظ الوظيفة'} title={saved ? 'إزالة من المحفوظة' : 'حفظ الوظيفة'}
            className={`relative z-20 flex h-10 w-10 items-center justify-center rounded-full border transition-all ${saved ? 'border-[#115d9a] bg-[#115d9a] text-white' : 'border-gray-200 bg-white text-gray-400 hover:text-[#115d9a] hover:border-[#115d9a]'} ${className}`}>
            <Bookmark className={`h-5 w-5 ${saved ? 'fill-current' : ''}`} />
        </button>
    );
}
