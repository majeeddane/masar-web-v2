'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Sparkles, Phone, Mail, Globe, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

type Job = {
    id: string; raw: string; title: string; company: string; city: string; category: string; job_type: string;
    experience_level: string; description: string; phone: string; email: string; link: string;
    duplicate: boolean; hasContact: boolean; selected?: boolean; status?: 'ok' | 'error'; msg?: string; jobId?: string;
};

const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#115d9a]';

export default function IntakePage() {
    const [text, setText] = useState('');
    const [jobs, setJobs] = useState<Job[]>([]);
    const [cats, setCats] = useState<string[]>([]);
    const [cities, setCities] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [note, setNote] = useState('');

    const upd = (id: string, patch: Partial<Job>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...patch } : j)));

    const analyze = async () => {
        setBusy(true); setErr(''); setNote(''); setJobs([]);
        try {
            const r = await fetch('/api/admin/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'preview', text }) });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'تعذر التحليل');
            setCats(d.categories); setCities(d.cities);
            setJobs(d.jobs.map((j: Job) => ({ ...j, selected: j.hasContact && !j.duplicate })));
            setNote(`تم تحليل ${d.jobs.length} إعلان${d.truncated ? ` (أول ${d.jobs.length} من ${d.total}، الباقي أعد لصقه)` : ''}. راجع كل بطاقة ثم انشر.`);
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setBusy(false);
    };

    const publish = async (list: Job[]) => {
        const todo = list.filter(j => j.status !== 'ok');
        if (!todo.length) return;
        setBusy(true); setErr('');
        try {
            const r = await fetch('/api/admin/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'publish', jobs: todo.map(j => ({ ...j, raw: undefined, force: j.duplicate && j.selected })) }) });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'تعذر النشر');
            for (const res of d.results) upd(res.id, res.ok ? { status: 'ok', jobId: res.jobId, msg: 'تم النشر' } : { status: 'error', msg: res.error });
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setBusy(false);
    };

    const selected = jobs.filter(j => j.selected && j.status !== 'ok');
    const published = jobs.filter(j => j.status === 'ok').length;

    return (
        <div className="min-h-screen bg-slate-50 px-4 py-8" dir="rtl">
            <div className="mx-auto max-w-5xl">
                <Link href="/admin" className="mb-4 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#115d9a]"><ArrowRight className="h-4 w-4" /> العودة للوحة الأدمن</Link>
                <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-8">
                    <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900"><Sparkles className="h-6 w-6 text-[#115d9a]" /> إضافة وظائف بالذكاء الاصطناعي</h1>
                    <p className="mt-2 text-sm leading-7 text-slate-500">الصق نص إعلان واحد أو عدة إعلانات (من قنوات واتساب أو غيرها). افصل بين الإعلانات بسطر فيه <span dir="ltr" className="font-black">---</span>. الذكاء الاصطناعي ينظف النص ويحدد القسم والمدينة، والرقم والإيميل والرابط يُستخرجون من النص نفسه بدقة وما يُخترع شي. الزائر يشوفهم بعد ضغط "إظهار".</p>
                    <textarea value={text} onChange={e => setText(e.target.value)} rows={9} placeholder={'مطلوب محاسب لدى شركة ... في الرياض\nالمتطلبات: ...\nللتواصل: 0555555555 أو hr@company.sa\n---\nإعلان ثاني ...'} className={`${input} mt-4 leading-7`} />
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button onClick={analyze} disabled={busy || text.trim().length < 25} className="inline-flex items-center gap-2 rounded-xl bg-[#115d9a] px-6 py-3 text-sm font-black text-white shadow hover:bg-[#0e4d82] disabled:opacity-50">
                            {busy && !jobs.length ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} تحليل الإعلانات
                        </button>
                        <span className="text-xs text-slate-400">حتى 12 إعلان في المرة. يتأخر نحو 10 ثواني لكل 3 إعلانات.</span>
                    </div>
                    {err && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{err}</p>}
                    {note && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">{note}</p>}
                </div>

                {jobs.length > 0 && (
                    <div className="mt-6 space-y-4">
                        <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow backdrop-blur">
                            <span className="text-sm font-bold text-slate-600">المحدد للنشر: {selected.length} • منشور: {published}</span>
                            <button onClick={() => publish(selected)} disabled={busy || !selected.length} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-black text-white hover:bg-emerald-500 disabled:opacity-50">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} نشر المحدد ({selected.length})
                            </button>
                        </div>

                        {jobs.map((j, i) => (
                            <div key={j.id} className={`rounded-3xl border bg-white p-5 shadow-sm md:p-6 ${j.status === 'ok' ? 'border-emerald-200' : 'border-slate-100'}`}>
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <label className="flex items-center gap-2 text-sm font-black text-slate-700">
                                        <input type="checkbox" checked={!!j.selected} disabled={j.status === 'ok' || (!j.phone && !j.email && !j.link)} onChange={e => upd(j.id, { selected: e.target.checked })} className="h-4 w-4" />
                                        إعلان {i + 1}
                                    </label>
                                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                                        {!j.phone && !j.email && !j.link && <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-red-700"><AlertTriangle className="h-3 w-3" /> بدون رقم أو إيميل أو رابط (ما ينشر)</span>}
                                        {j.duplicate && <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-amber-700"><AlertTriangle className="h-3 w-3" /> يشبه وظيفة موجودة (حدد المربع إذا تبي تنشره)</span>}
                                        {j.status === 'ok' && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">تم النشر {j.jobId && <a href={`/jobs/view/${j.jobId}`} target="_blank" className="underline">عرض</a>}</span>}
                                        {j.status === 'error' && <span className="rounded-lg bg-red-50 px-2 py-1 text-red-700">{j.msg}</span>}
                                    </div>
                                </div>
                                <div className="grid gap-3 md:grid-cols-2">
                                    <label className="text-xs font-bold text-slate-500">المسمى<input className={input} value={j.title} onChange={e => upd(j.id, { title: e.target.value })} /></label>
                                    <label className="text-xs font-bold text-slate-500">الجهة / الشركة<input className={input} value={j.company} placeholder="جهة توظيف" onChange={e => upd(j.id, { company: e.target.value })} /></label>
                                    <label className="text-xs font-bold text-slate-500">القسم
                                        <select className={input} value={j.category} onChange={e => upd(j.id, { category: e.target.value })}>{cats.map(c => <option key={c}>{c}</option>)}</select>
                                    </label>
                                    <label className="text-xs font-bold text-slate-500">المدينة
                                        <select className={input} value={cities.includes(j.city) ? j.city : 'السعودية'} onChange={e => upd(j.id, { city: e.target.value })}>{['السعودية', ...cities.filter(c => c !== 'السعودية')].map(c => <option key={c}>{c}</option>)}</select>
                                    </label>
                                    <label className="text-xs font-bold text-slate-500"><span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> الجوال</span><input dir="ltr" className={input} value={j.phone} onChange={e => upd(j.id, { phone: e.target.value, selected: !!(e.target.value || j.email || j.link) })} placeholder="+9665XXXXXXXX" /></label>
                                    <label className="text-xs font-bold text-slate-500"><span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> الإيميل</span><input dir="ltr" className={input} value={j.email} onChange={e => upd(j.id, { email: e.target.value })} /></label>
                                    <label className="text-xs font-bold text-slate-500 md:col-span-2"><span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" /> رابط التقديم (اختياري، يظهر بزر "إظهار رابط التقديم")</span><input dir="ltr" className={input} value={j.link} onChange={e => upd(j.id, { link: e.target.value })} /></label>
                                    <label className="text-xs font-bold text-slate-500 md:col-span-2">الوصف بعد التنظيف (بدون أي رقم أو رابط)
                                        <textarea rows={6} className={`${input} leading-7`} value={j.description} onChange={e => upd(j.id, { description: e.target.value })} />
                                    </label>
                                </div>
                                <div className="mt-3 flex justify-end">
                                    <button onClick={() => publish([{ ...j, selected: true }])} disabled={busy || j.status === 'ok' || (!j.phone && !j.email && !j.link)} className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2 text-sm font-black text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">نشر هذه الوظيفة فقط</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
