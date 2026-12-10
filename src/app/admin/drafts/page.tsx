'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Inbox, CheckCircle2, Trash2, Save, Phone, Mail, Globe, ArrowRight, ChevronDown, Sparkles } from 'lucide-react';

type Draft = {
    id: string; title: string; title_original?: string | null; company_name: string; category: string; city: string; job_type: string; description: string;
    contact_phone: string | null; contact_email: string | null; link: string; jobiba?: boolean; hasContact: boolean; created_at: string;
};
const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#115d9a]';

export default function DraftsPage() {
    const [drafts, setDrafts] = useState<Draft[]>([]);
    const [cats, setCats] = useState<string[]>([]);
    const [cities, setCities] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState('');
    const [open, setOpen] = useState<string | null>(null);
    const [confirmAll, setConfirmAll] = useState(false);
    const [msg, setMsg] = useState('');
    const [err, setErr] = useState('');

    const load = useCallback(async () => {
        setLoading(true); setErr('');
        try {
            const r = await fetch('/api/admin/drafts', { cache: 'no-store' });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'تعذر التحميل');
            setDrafts(d.drafts); setCats(d.categories); setCities(d.cities);
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setLoading(false);
    }, []);
    useEffect(() => { load(); }, [load]);

    const call = async (payload: any, label: string, url = '/api/admin/drafts') => {
        setBusy(label); setErr(''); setMsg('');
        try {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'فشل');
            return d;
        } catch (e: any) { setErr(e.message || 'خطأ'); return null; }
        finally { setBusy(''); }
    };
    const upd = (id: string, patch: Partial<Draft>) => setDrafts(ds => ds.map(d => {
        if (d.id !== id) return d;
        const next = { ...d, ...patch };
        return { ...next, hasContact: d.jobiba ? d.hasContact : !!(next.contact_phone || next.contact_email || next.link) };
    }));

    const save = async (d: Draft) => {
        const res = await call({ action: 'update', job: { id: d.id, title: d.title, company_name: d.company_name, category: d.category, city: d.city, description: d.description, contact_phone: d.contact_phone, contact_email: d.contact_email, link: d.link } }, 'save' + d.id);
        if (res) setMsg('تم حفظ التعديل.');
        return !!res;
    };
    const publishOne = async (d: Draft) => {
        if (!(await save(d))) return;
        const res = await call({ action: 'publish', ids: [d.id] }, 'pub' + d.id);
        if (res) { setMsg(res.published ? 'تم نشر الوظيفة.' : 'ما انتشرت: تحقق من طريقة التقديم وتاريخ الإعلان.'); await load(); }
    };
    const rejectOne = async (d: Draft) => {
        if (!window.confirm('حذف هذه المسودة؟')) return;
        const res = await call({ action: 'reject', id: d.id }, 'rej' + d.id);
        if (res) { setMsg('تم حذف المسودة.'); await load(); }
    };
    const localizeDrafts = async () => {
        let total = 0, failed = 0;
        for (let i = 0; i < 15; i++) {
            const res = await call({ scope: 'drafts' }, 'localize', '/api/admin/localize-titles');
            if (!res) return;
            total += res.localized || 0;
            failed = res.failed || 0;
            if (!res.remaining) break;
        }
        if (total) setMsg(`تم تعريب ${total} عنوان. راجعها ثم انشر.${failed ? ` تعذر ${failed}، اضغط الزر مرة أخرى.` : ''}`);
        else setMsg(failed ? `تعذر تعريب ${failed} عنواناً. تحقق من مفتاح Gemini ثم أعد المحاولة.` : 'كل العناوين عربية أصلاً.');
        await load();
    };
    const publishAll = async () => {
        const res = await call({ action: 'publishAll' }, 'all');
        setConfirmAll(false);
        if (res) { setMsg(`تم نشر ${res.published} وظيفة${res.skipped ? ` وتخطي ${res.skipped} غير جاهزة` : ''}.`); await load(); }
    };

    const ready = drafts.filter(d => d.hasContact).length;
    const latinCount = drafts.filter(d => d.title && !/[\u0600-\u06FF]/.test(d.title)).length;

    return (
        <div className="min-h-screen bg-slate-50 px-4 py-8" dir="rtl">
            <div className="mx-auto max-w-5xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#115d9a]"><ArrowRight className="h-4 w-4" /> العودة للوحة الأدمن</Link>
                    <Link href="/admin/intake" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-[#115d9a] hover:bg-slate-50"><Sparkles className="h-4 w-4" /> تحليل إعلان بالصق</Link>
                </div>

                <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-8">
                    <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900"><Inbox className="h-6 w-6 text-[#115d9a]" /> مسودات الوظائف <span className="rounded-full bg-[#115d9a] px-3 py-0.5 text-base text-white">{drafts.length}</span></h1>
                    <p className="mt-2 text-sm leading-7 text-slate-500">الوظائف اللي سحبها النظام ورتبها وصنفها تنتظرك هنا. ما تظهر للزوار إلا بعد ما تنشرها. راجعها، عدّل اللي تبي، ثم انشر الكل بضغطة أو وحدة وحدة.</p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        {!confirmAll ? (
                            <button onClick={() => setConfirmAll(true)} disabled={!!busy || ready === 0} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-black text-white hover:bg-emerald-500 disabled:opacity-50">
                                <CheckCircle2 className="h-4 w-4" /> نشر الكل ({ready})
                            </button>
                        ) : (
                            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                                <span className="text-sm font-bold text-amber-800">تأكيد: ينشر {ready} وظيفة للزوار الحين؟</span>
                                <button onClick={publishAll} disabled={busy === 'all'} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-black text-white hover:bg-emerald-500 disabled:opacity-60">{busy === 'all' && <Loader2 className="h-4 w-4 animate-spin" />} نعم، انشر الكل</button>
                                <button onClick={() => setConfirmAll(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600">إلغاء</button>
                            </div>
                        )}
                        <button onClick={load} disabled={loading} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">تحديث</button>
                        <button onClick={localizeDrafts} disabled={!!busy || latinCount === 0} title={latinCount ? `${latinCount} عنوان إنجليزي` : 'كل العناوين عربية'} className="inline-flex items-center gap-2 rounded-xl border border-[#115d9a]/30 bg-white px-4 py-3 text-sm font-black text-[#115d9a] hover:bg-slate-50 disabled:opacity-50">
                            {busy === 'localize' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} تعريب العناوين ({latinCount})
                        </button>
                    </div>
                    {err && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{err}</p>}
                    {msg && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">{msg}</p>}
                </div>

                {loading ? (
                    <div className="mt-10 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-[#115d9a]" /></div>
                ) : drafts.length === 0 ? (
                    <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-400">ما فيه مسودات الحين. المزامنة اليومية (3 صباحاً) تضيف الجديد هنا.</p>
                ) : (
                    <div className="mt-6 space-y-3">
                        {drafts.map(d => {
                            const isOpen = open === d.id;
                            return (
                                <div key={d.id} className="rounded-3xl border border-slate-100 bg-white shadow-sm">
                                    <button onClick={() => setOpen(isOpen ? null : d.id)} className="flex w-full items-center justify-between gap-3 p-5 text-right">
                                        <div className="min-w-0">
                                            <p className="truncate text-base font-black text-slate-900">{d.title}</p>
                                            {d.title_original && d.title_original !== d.title && <p dir="ltr" className="mt-0.5 truncate text-right text-xs font-bold text-slate-400">{d.title_original}</p>}
                                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                                                <span>{d.company_name}</span><span className="text-slate-300">•</span><span>{d.city}</span>
                                                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">{d.category}</span>
                                                {d.contact_phone && <span className="inline-flex items-center gap-1 text-blue-600"><Phone className="h-3 w-3" /> جوال</span>}
                                                {d.contact_email && <span className="inline-flex items-center gap-1 text-orange-600"><Mail className="h-3 w-3" /> إيميل</span>}
                                                {d.link && <span className="inline-flex items-center gap-1 text-emerald-600"><Globe className="h-3 w-3" /> {d.jobiba ? "التقديم عبر Jobiba" : "رابط"}</span>}
                                                {!d.hasContact && <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-700">غير جاهزة للنشر</span>}
                                            </p>
                                        </div>
                                        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isOpen && (
                                        <div className="border-t border-slate-100 p-5">
                                            <div className="grid gap-3 md:grid-cols-2">
                                                <label className="text-xs font-bold text-slate-500">المسمى<input className={input} value={d.title} onChange={e => upd(d.id, { title: e.target.value })} /></label>
                                                <label className="text-xs font-bold text-slate-500">الجهة<input className={input} value={d.company_name} onChange={e => upd(d.id, { company_name: e.target.value })} /></label>
                                                <label className="text-xs font-bold text-slate-500">القسم<select className={input} value={d.category} onChange={e => upd(d.id, { category: e.target.value })}>{cats.map(c => <option key={c}>{c}</option>)}</select></label>
                                                <label className="text-xs font-bold text-slate-500">المدينة<select className={input} value={cities.includes(d.city) ? d.city : 'السعودية'} onChange={e => upd(d.id, { city: e.target.value })}>{['السعودية', ...cities.filter(c => c !== 'السعودية')].map(c => <option key={c}>{c}</option>)}</select></label>
                                                <label className="text-xs font-bold text-slate-500">الجوال<input dir="ltr" className={input} readOnly={d.jobiba} value={d.contact_phone || ''} onChange={e => upd(d.id, { contact_phone: e.target.value })} /></label>
                                                <label className="text-xs font-bold text-slate-500">الإيميل<input dir="ltr" className={input} readOnly={d.jobiba} value={d.contact_email || ''} onChange={e => upd(d.id, { contact_email: e.target.value })} /></label>
                                                <label className="text-xs font-bold text-slate-500 md:col-span-2">رابط التقديم (اختياري)<input dir="ltr" className={input} value={d.link} readOnly={d.jobiba} onChange={e => upd(d.id, { link: e.target.value })} /></label>
                                                <label className="text-xs font-bold text-slate-500 md:col-span-2">الوصف<textarea rows={7} className={`${input} leading-7`} value={d.description} onChange={e => upd(d.id, { description: e.target.value })} /></label>
                                            </div>
                                            <div className="mt-4 flex flex-wrap justify-end gap-2">
                                                <button onClick={() => rejectOne(d)} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2 text-sm font-black text-red-700 hover:bg-red-100 disabled:opacity-50"><Trash2 className="h-4 w-4" /> حذف</button>
                                                <button onClick={() => save(d)} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Save className="h-4 w-4" /> حفظ التعديل</button>
                                                <button onClick={() => publishOne(d)} disabled={!!busy || !d.hasContact} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2 text-sm font-black text-white hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> نشر</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
