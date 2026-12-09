'use client';

import { jobTypeAr, cleanDescription, jobSource } from '@/lib/format';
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
    const [showContactOptions, setShowContactOptions] = useState(false);

    const supabase = getSupabaseBrowserClient();

    useEffect(() => {
        const fetchJob = async () => {
            const { data, error } = await supabase
                .from('jobs')
                .select('*')
                .eq('id', params.id)
                .single();

            if (!error && data) {
                setJob(data);
            } else if (error) {
                console.error('Error fetching job details:', error);
            }
            setLoading(false);
        };
        if (params.id) fetchJob();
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
    const whatsappUrl = `https://wa.me/${(job.contact_phone || job.phone_number)?.replace(/\s/g, '')}?text=${whatsappMessage}`;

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
                            {job.user_id ? (
                                <Link href={`/messages?user_id=${job.user_id}&job_id=${job.id}&title=${encodeURIComponent(job.title)}&type=job`} className="flex items-center justify-center gap-3 bg-purple-50 text-purple-700 py-4 rounded-2xl font-black border border-purple-100 hover:bg-purple-100 transition-all shadow-sm">
                                    <MessageSquare className="w-6 h-6" /> محادثة عبر الموقع
                                </Link>
                            ) : null}

                            {(job.contact_phone || job.phone_number || job.contact_email) && (
                                <div className="relative">
                                    <button onClick={() => setShowContactOptions(!showContactOptions)} className="w-full flex items-center justify-center gap-3 bg-[#115d9a] text-white py-4 rounded-2xl font-black shadow-lg hover:bg-[#0e4d82] transition-all">
                                        <Phone className="w-6 h-6" /> تواصل مع جهة التوظيف <ChevronDown className={`w-5 h-5 transition-transform ${showContactOptions ? 'rotate-180' : ''}`} />
                                    </button>

                                    {showContactOptions && (
                                        <div className="absolute top-full left-0 right-0 mt-3 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-200">
                                            {(job.contact_phone || job.phone_number) && (
                                                <a href={`tel:${job.contact_phone || job.phone_number}`} className="flex items-center gap-4 px-6 py-5 hover:bg-slate-50 border-b border-slate-50">
                                                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center"><Phone className="w-6 h-6" /></div>
                                                    <div className="text-right">
                                                        <span className="block text-sm font-black text-slate-800">اتصال هاتف</span>
                                                        <span className="text-xs text-slate-400 font-bold" suppressHydrationWarning>{job.contact_phone || job.phone_number}</span>
                                                    </div>
                                                </a>
                                            )}
                                            {(job.contact_phone || job.phone_number) && (
                                                <a href={whatsappUrl} target="_blank" className="flex items-center gap-4 px-6 py-5 hover:bg-green-50 transition-colors border-b border-slate-50">
                                                    <div className="w-12 h-12 bg-green-50 text-green-600 rounded-xl flex items-center justify-center"><MessageCircle className="w-6 h-6" /></div>
                                                    <div className="text-right"><span className="block text-sm font-black text-slate-800">واتساب</span><span className="text-xs text-slate-400 font-bold">مراسلة فورية</span></div>
                                                </a>
                                            )}
                                            {job.contact_email && (
                                                <a href={`mailto:${job.contact_email}`} className="flex items-center gap-4 px-6 py-5 hover:bg-orange-50 transition-colors">
                                                    <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center"><Mail className="w-6 h-6" /></div>
                                                    <div className="text-right"><span className="block text-sm font-black text-slate-800">البريد الإلكتروني</span><span className="text-xs text-slate-400 font-bold" suppressHydrationWarning>{job.contact_email}</span></div>
                                                </a>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {job.contact_email && (
                                <a href={`mailto:${job.contact_email}`} className="flex items-center justify-center gap-3 bg-orange-50 text-orange-600 py-4 rounded-2xl font-black border border-orange-100 hover:bg-orange-100 transition-all shadow-sm">
                                    <Mail className="w-6 h-6" /> إرسال بريد إلكتروني
                                </a>
                            )}

                            {/* رابط التقديم الخارجي */}
                            {jobSource(job.application_link || job.source_url) && (
                                <p className="md:col-span-2 text-center text-sm text-gray-500">المصدر: <a href={jobSource(job.application_link || job.source_url)!.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[#115d9a] hover:underline">Jobiba</a></p>
                            )}
                            {(job.application_link || job.source_url) && (
                                <div className="md:col-span-2">
                                    <a href={job.application_link || job.source_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-4 px-8 rounded-2xl font-black hover:from-emerald-500 hover:to-teal-500 transition-all shadow-xl hover:shadow-emerald-500/25 w-full text-lg">
                                        <Globe className="w-6 h-6 text-white" /> التقديم المباشر على الوظيفة (الرابط الرسمي)
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
