'use client';

import { jobTypeAr, cleanDescription, jobSource } from '@/lib/format';
import { jobDisplayTitle, jobOriginalTitle } from '@/lib/title';
import JobibaCredit from '@/components/JobibaCredit';
import PostedAt from '@/components/PostedAt';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight, MapPin, Building2, Clock,
    Phone, Mail, Globe, MessageSquare,
    Loader2, ExternalLink, MessageCircle
} from 'lucide-react';

export default function JobDetail({ job }: { job: any }) {
    const source = jobSource(job.application_link);
    const [has, setHas] = useState({ phone: false, email: false, link: false, chat: false });
    const [reveal, setReveal] = useState<{ phone: string | null; email: string | null; link: string | null; whatsapp: string | null } | null>(null);
    const [revealing, setRevealing] = useState(false);
    const [revealError, setRevealError] = useState('');

    useEffect(() => {
        if (source) return;
        const abort = new AbortController();
        fetch(`/api/jobs/${job.id}/contact`, { cache: 'no-store', signal: abort.signal }).then(r => r.json()).then(d => setHas({ phone: !!d.phone, email: !!d.email, link: !!d.link, chat: !!d.chat })).catch(() => {});
        return () => abort.abort();
    }, [job.id, source?.url]);

    const whatsappMessage = encodeURIComponent(`أهلاً، أنا مهتم بخصوص إعلان الوظيفة: (${jobDisplayTitle(job)}) المنشور على منصة مسار.`);
    const doReveal = async () => {
        if (reveal || revealing) return;
        setRevealing(true); setRevealError('');
        try {
            const r = await fetch(`/api/jobs/${job.id}/contact`, { method: 'POST' });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error === 'no_contact' ? 'لا توجد بيانات تواصل لهذه الوظيفة.' : (d.error || 'تعذر إظهار البيانات.'));
            setReveal(d);
        } catch (e: any) { setRevealError(e?.message || 'تعذر إظهار البيانات، حاول مرة ثانية.'); }
        setRevealing(false);
    };
    const hasContact = !source && (has.phone || has.email || has.link);

    return (
        <div className="min-h-screen bg-gray-50 pt-8 pb-12 px-4" dir="rtl">
            <div className="max-w-4xl mx-auto">
                <Link href="/jobs/search" className="flex items-center gap-2 text-slate-500 mb-6 font-bold hover:text-emerald-600 transition-colors">
                    <ArrowRight className="w-5 h-5" /> تصفح الوظائف
                </Link>

                <div className="bg-white rounded-[2.5rem] shadow-xl border border-slate-100"> {/* ⚠️ تم حذف overflow-hidden للسماح للقائمة بالظهور */}
                    <div className="h-4 bg-gradient-to-r from-[#115d9a] to-emerald-500 rounded-t-[2.5rem]"></div>

                    <div className="p-5 sm:p-8 md:p-12">
                        <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-10">
                            <div className="flex items-center gap-5">
                                <div className="shrink-0 w-12 h-12 sm:w-20 sm:h-20 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center overflow-hidden">
                                    {job.profiles?.avatar_url ? <img src={job.profiles.avatar_url} className="w-full h-full object-cover" /> : <Building2 className="w-6 h-6 sm:w-10 sm:h-10 text-emerald-600" />}
                                </div>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                        <h1 className="text-xl sm:text-3xl font-black text-slate-900">{jobDisplayTitle(job)}</h1>
                                        <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                                            {job.category || 'وظيفة معتمدة'}
                                        </span>
                                    </div>
                                    <p className="text-slate-500 text-sm mb-2"><PostedAt iso={job.source_posted_at || job.created_at} showPrefix /></p>
                                    {jobOriginalTitle(job) && (
                                        <p dir="ltr" className="text-slate-400 text-xs font-bold mb-2 text-right">{jobOriginalTitle(job)}</p>
                                    )}
                                    <p className="text-[#115d9a] font-bold flex flex-wrap items-center gap-2 text-sm">
                                        <span>{job.company_name || job.company || job.profiles?.full_name || 'جهة معتمدة'}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-slate-500">{job.city || job.location || 'العمل عن بعد'}</span>
                                        {job.job_type && (
                                            <>
                                                <span className="text-slate-300">•</span>
                                                <span className="text-emerald-600 font-semibold">{jobTypeAr(job.job_type)}</span>
                                            </>
                                        )}
                                        {job.salary_range && job.salary_range !== 'يحدد بعد المقابلة' && (
                                            <>
                                                <span className="text-slate-300">•</span>
                                                <span className="text-amber-600 font-bold">{job.salary_range}</span>
                                            </>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="prose prose-lg max-w-none text-slate-600 mb-8 bg-slate-50/50 p-5 sm:p-8 rounded-[2rem] border border-slate-100">
                            <h3 className="text-slate-900 font-black mb-4">تفاصيل الوظيفة والشروط:</h3>
                            <p className="whitespace-pre-wrap leading-relaxed">{cleanDescription(job.description)}</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {job.user_id && has.chat ? (
                                <Link href={`/messages?user_id=${job.user_id}&job_id=${job.id}&title=${encodeURIComponent(jobDisplayTitle(job))}&type=job`} className="flex items-center justify-center gap-3 bg-purple-50 text-purple-700 py-4 rounded-2xl font-black border border-purple-100 hover:bg-purple-100 transition-all shadow-sm">
                                    <MessageSquare className="w-6 h-6" /> محادثة عبر الموقع
                                </Link>
                            ) : null}

                            {hasContact && (
                                <div className="md:col-span-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                                    <p className="mb-3 text-center text-sm font-bold text-slate-500">تواصل مباشرة مع جهة التوظيف</p>
                                    {!reveal ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {has.phone && (
                                                <button onClick={doReveal} disabled={revealing} className="flex items-center justify-center gap-3 bg-[#115d9a] text-white py-4 rounded-2xl font-black shadow-lg hover:bg-[#0e4d82] transition-all disabled:opacity-60">
                                                    {revealing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-6 h-6" />} إظهار الرقم
                                                </button>
                                            )}
                                            {has.email && (
                                                <button onClick={doReveal} disabled={revealing} className="flex items-center justify-center gap-3 bg-orange-50 text-orange-600 py-4 rounded-2xl font-black border border-orange-100 hover:bg-orange-100 transition-all disabled:opacity-60">
                                                    {revealing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mail className="w-6 h-6" />} إظهار البريد
                                                </button>
                                            )}
                                            {has.link && (
                                                <button onClick={doReveal} disabled={revealing} className="flex items-center justify-center gap-3 bg-emerald-50 text-emerald-700 py-4 rounded-2xl font-black border border-emerald-100 hover:bg-emerald-100 transition-all disabled:opacity-60">
                                                    {revealing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Globe className="w-6 h-6" />} إظهار رابط التقديم
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {reveal.phone && (
                                                <a href={`tel:${reveal.phone}`} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 px-4 py-4 hover:bg-slate-50">
                                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Phone className="w-5 h-5" /></span>
                                                    <span className="text-right"><span className="block text-xs font-bold text-slate-400">اتصال</span><span dir="ltr" className="block text-base font-black text-slate-800">{reveal.phone}</span></span>
                                                </a>
                                            )}
                                            {reveal.whatsapp && (
                                                <a href={`https://wa.me/${reveal.whatsapp}?text=${whatsappMessage}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 px-4 py-4 hover:bg-green-50">
                                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-600"><MessageCircle className="w-5 h-5" /></span>
                                                    <span className="text-right"><span className="block text-sm font-black text-slate-800">واتساب</span><span className="text-xs font-bold text-slate-400">مراسلة فورية</span></span>
                                                </a>
                                            )}
                                            {reveal.link && (
                                                <a href={reveal.link} target="_blank" rel="nofollow noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 px-4 py-4 hover:bg-emerald-50 sm:col-span-2">
                                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Globe className="w-5 h-5" /></span>
                                                    <span className="text-right min-w-0"><span className="block text-sm font-black text-slate-800">رابط التقديم</span><span dir="ltr" className="block break-all text-xs font-bold text-slate-400">{reveal.link}</span></span>
                                                </a>
                                            )}
                                            {reveal.email && (
                                                <a href={`mailto:${reveal.email}?subject=${encodeURIComponent('بخصوص وظيفة: ' + jobDisplayTitle(job))}`} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 px-4 py-4 hover:bg-orange-50 sm:col-span-2">
                                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><Mail className="w-5 h-5" /></span>
                                                    <span className="text-right min-w-0"><span className="block text-xs font-bold text-slate-400">البريد الإلكتروني</span><span dir="ltr" className="block break-all text-base font-black text-slate-800">{reveal.email}</span></span>
                                                </a>
                                            )}
                                        </div>
                                    )}
                                    {revealError && <p className="mt-3 text-center text-sm font-bold text-red-600">{revealError}</p>}
                                </div>
                            )}

                            {source && (
                                <section className="md:col-span-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 text-center" aria-label="التقديم الخارجي">
                                    <a href={source.url} target="_blank" rel="nofollow noopener noreferrer"
                                        className="mx-auto flex w-full max-w-sm items-center justify-center gap-3 rounded-2xl bg-[#115d9a] px-4 py-4 font-black text-white shadow-sm hover:bg-[#0e4d82]">
                                        <ExternalLink className="h-5 w-5" aria-hidden="true" /> قدّم عبر الموقع الأصلي
                                    </a>
                                    <p className="my-3 text-sm text-slate-600">يفتح إعلان الوظيفة على Jobiba في تبويب جديد.</p>
                                    <JobibaCredit url={source.url} />
                                </section>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
