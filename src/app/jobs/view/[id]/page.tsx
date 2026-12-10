'use client';

import { jobTypeAr, cleanDescription, jobSource } from '@/lib/format';
import PostedAt from '@/components/PostedAt';
import { useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
    ArrowRight, MapPin, Building2, Clock,
    Phone, Mail, Globe, MessageSquare,
    Loader2, ChevronDown, MessageCircle
} from 'lucide-react';

export default function JobDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const [job, setJob] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [has, setHas] = useState<{ phone: boolean; email: boolean; link: boolean; chat: boolean }>({ phone: false, email: false, link: false, chat: false });
    const [reveal, setReveal] = useState<{ phone: string | null; email: string | null; link: string | null; whatsapp: string | null } | null>(null);
    const [revealing, setRevealing] = useState(false);
    const [revealError, setRevealError] = useState('');

    const supabase = getSupabaseBrowserClient();

    useEffect(() => {
        const fetchJob = async () => {
            const { data, error } = await supabase
                .from('jobs')
                .select('id,title,category,company_name,city,location,job_type,salary_range,description,user_id,is_active,created_at,application_link')
                .eq('id', params.id)
                .single();

            if (!error && data) {
                setJob(data);
            } else if (error) {
                console.error('Error fetching job details:', error);
            }
            setLoading(false);
        };
        if (params.id) {
            fetchJob();
            fetch(`/api/jobs/${params.id}/contact`, { cache: 'no-store' }).then(r => r.json()).then(d => setHas({ phone: !!d.phone, email: !!d.email, link: !!d.link, chat: !!d.chat })).catch(() => {});
        }
    }, [params.id, supabase]);

    if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-emerald-600 w-10 h-10" /></div>;
    if (!job || job.is_active === false) return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center" dir="rtl">
            <h1 className="text-2xl font-black text-gray-900">{job ? 'هذه الوظيفة أُغلقت' : 'الوظيفة غير موجودة'}</h1>
            <p className="text-gray-500">{job ? 'ما عادت متاحة للتقديم. تصفح وظائف أخرى مفتوحة الحين.' : 'الرابط غير صحيح أو انحذفت الوظيفة.'}</p>
            <a href="/jobs/search" className="rounded-2xl bg-[#115d9a] px-6 py-3 font-black text-white">تصفح الوظائف</a>
        </div>
    );

    const whatsappMessage = encodeURIComponent(`أهلاً، أنا مهتم بخصوص إعلان الوظيفة: (${job.title}) المنشور على منصة مسار.`);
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
    const hasContact = has.phone || has.email || has.link;

    return (
        <div className="min-h-screen bg-gray-50 pt-8 pb-12 px-4" dir="rtl">
            <div className="max-w-4xl mx-auto">
                <button onClick={() => router.back()} className="flex items-center gap-2 text-slate-500 mb-6 font-bold hover:text-emerald-600 transition-colors">
                    <ArrowRight className="w-5 h-5" /> العودة للنتائج
                </button>

                <div className="bg-white rounded-[2.5rem] shadow-xl border border-slate-100"> {/* ⚠️ تم حذف overflow-hidden للسماح للقائمة بالظهور */}
                    <div className="h-4 bg-gradient-to-r from-[#115d9a] to-emerald-500 rounded-t-[2.5rem]"></div>

                    <div className="p-8 md:p-12">
                        <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-10">
                            <div className="flex items-center gap-5">
                                <div className="w-20 h-20 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center overflow-hidden">
                                    {job.profiles?.avatar_url ? <img src={job.profiles.avatar_url} className="w-full h-full object-cover" /> : <Building2 className="w-10 h-10 text-emerald-600" />}
                                </div>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                        <h1 className="text-3xl font-black text-slate-900">{job.title}</h1>
                                        <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                                            {job.category || 'وظيفة معتمدة'}
                                        </span>
                                    </div>
                                    <p className="text-slate-500 text-sm mb-2"><PostedAt iso={job.created_at} showPrefix /></p>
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

                        <div className="prose prose-lg max-w-none text-slate-600 mb-12 bg-slate-50/50 p-8 rounded-[2rem] border border-slate-100">
                            <h3 className="text-slate-900 font-black mb-4">تفاصيل الوظيفة والشروط:</h3>
                            <p className="whitespace-pre-wrap leading-relaxed">{cleanDescription(job.description)}</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {job.user_id && has.chat ? (
                                <Link href={`/messages?user_id=${job.user_id}&job_id=${job.id}&title=${encodeURIComponent(job.title)}&type=job`} className="flex items-center justify-center gap-3 bg-purple-50 text-purple-700 py-4 rounded-2xl font-black border border-purple-100 hover:bg-purple-100 transition-all shadow-sm">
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
                                                <a href={`mailto:${reveal.email}?subject=${encodeURIComponent('بخصوص وظيفة: ' + job.title)}`} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 px-4 py-4 hover:bg-orange-50 sm:col-span-2">
                                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><Mail className="w-5 h-5" /></span>
                                                    <span className="text-right min-w-0"><span className="block text-xs font-bold text-slate-400">البريد الإلكتروني</span><span dir="ltr" className="block break-all text-base font-black text-slate-800">{reveal.email}</span></span>
                                                </a>
                                            )}
                                        </div>
                                    )}
                                    {revealError && <p className="mt-3 text-center text-sm font-bold text-red-600">{revealError}</p>}
                                </div>
                            )}

                            {jobSource(job.application_link || job.source_url) && (
                                <p className="md:col-span-2 text-center text-xs text-gray-400">المصدر: Jobiba</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
