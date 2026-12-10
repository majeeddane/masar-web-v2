import { jobibaUrl } from '@/lib/jobiba';

export default function JobibaCredit({ url }: { url?: string | null }) {
    const href = jobibaUrl(url);
    if (!href) return null;
    return <a href={href} target="_blank" rel="nofollow noopener noreferrer"
        className="relative z-20 inline-flex w-fit items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2">
        <span>المصدر:</span><bdi className="ms-1" dir="ltr">Jobiba.com</bdi>
    </a>;
}
