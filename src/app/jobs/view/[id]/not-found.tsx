import Link from 'next/link';

export default function JobNotFound() {
    return <section className="min-h-[50vh] px-4 py-20 text-center" dir="rtl">
        <h1 className="text-2xl font-black text-slate-900">الوظيفة غير متاحة</h1>
        <p className="my-4 text-slate-600">قد تكون الوظيفة أُغلقت أو أن الرابط غير صحيح.</p>
        <Link href="/jobs/search" className="inline-flex rounded-xl bg-[#115d9a] px-5 py-3 font-bold text-white">تصفح الوظائف</Link>
    </section>;
}
