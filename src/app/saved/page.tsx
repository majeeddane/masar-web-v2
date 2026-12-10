'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import JobibaCredit from '@/components/JobibaCredit';
import { Bookmark, Building2 } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { formatDate } from '@/lib/format';
import SaveJobButton, { readSaved } from '@/components/SaveJobButton';
import { jobDisplayTitle } from '@/lib/title';

export default function SavedJobsPage() {
    const [jobs, setJobs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const load = async () => {
        const ids = readSaved();
        if (!ids.length) { setJobs([]); setLoading(false); return; }
        const { data } = await supabase.from('jobs').select('id,title,title_ar,company_name,city,category,created_at,source_posted_at,application_link').in('id', ids).eq('is_active', true).or(`source_expires_at.is.null,source_expires_at.gt.${new Date().toISOString()}`);
        const map = new Map((data || []).map((j: any) => [j.id, j]));
        setJobs(ids.map((i) => map.get(i)).filter(Boolean) as any[]);
        setLoading(false);
    };
    useEffect(() => { load(); window.addEventListener('masar-saved-change', load); return () => window.removeEventListener('masar-saved-change', load); }, []);
    return (
        <div className="min-h-screen bg-slate-50 pt-28 pb-16" dir="rtl">
            <div className="mx-auto max-w-4xl px-4">
                <h1 className="mb-2 flex items-center gap-3 text-3xl font-black text-gray-900"><Bookmark className="h-8 w-8 text-[#115d9a]" /> وظائفي المحفوظة</h1>
                <p className="mb-8 text-gray-500">الوظائف اللي حفظتها تنحفظ على جهازك وترجع لها بأي وقت.</p>
                {loading ? <p className="text-gray-400">جاري التحميل...</p> : jobs.length ? (
                    <div className="grid gap-4 md:grid-cols-2">
                        {jobs.map((j) => (
                            <div key={j.id} className="relative rounded-2xl border border-gray-100 bg-white p-5 shadow-sm hover:border-[#115d9a] hover:shadow-lg transition-all">
                                <Link href={`/jobs/view/${j.id}`} className="absolute inset-0 z-0" aria-label={jobDisplayTitle(j)} />
                                <div className="flex items-start gap-4">
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#115d9a]"><Building2 className="h-6 w-6" /></span>
                                    <div className="min-w-0 flex-1">
                                        <h2 className="font-black text-gray-900 line-clamp-2">{jobDisplayTitle(j)}</h2>
                                        <p className="mt-1 text-sm text-gray-500">{j.company_name}{j.city ? ` • ${j.city}` : ''}</p>
                                        <p className="mt-2 text-xs text-gray-400">{formatDate(j.source_posted_at || j.created_at)}</p>
                                        <JobibaCredit url={j.application_link} />
                                    </div>
                                    <SaveJobButton jobId={j.id} />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-3xl border border-dashed border-gray-200 bg-white py-16 text-center">
                        <Bookmark className="mx-auto mb-4 h-12 w-12 text-gray-300" />
                        <h2 className="mb-2 text-xl font-black text-gray-800">ما عندك وظائف محفوظة</h2>
                        <p className="mb-6 text-gray-500">اضغط على أيقونة الحفظ في أي وظيفة عشان ترجع لها لاحقاً.</p>
                        <Link href="/jobs/search" className="inline-flex rounded-2xl bg-[#115d9a] px-6 py-3 font-black text-white">تصفح الوظائف</Link>
                    </div>
                )}
            </div>
        </div>
    );
}
