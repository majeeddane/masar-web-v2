'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Trash2, Search, AlertTriangle, X } from 'lucide-react';
import PostedAt from '@/components/PostedAt';

type Row = { id: string; title: string; company: string; city: string; category: string; status: string; source: string; hasContact: boolean; ageDays: number; created_at: string };
const STATUS: Record<string, { t: string; c: string }> = {
    published: { t: 'منشورة', c: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' },
    draft: { t: 'مسودة', c: 'bg-amber-500/15 text-amber-700 border-amber-500/30' },
    closed: { t: 'مغلقة', c: 'bg-slate-500/15 text-slate-600 border-slate-500/30' },
    hidden: { t: 'مخفية', c: 'bg-slate-500/15 text-slate-500 border-slate-600/40' },
};
const SOURCE: Record<string, string> = { ai: 'مسحوبة / ملصوقة', admin: 'نشرها الأدمن', user: 'مستخدم حقيقي' };
const sel = 'rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600';

export default function AdminJobsManager() {
    const [rows, setRows] = useState<Row[]>([]);
    const [total, setTotal] = useState(0);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [page, setPage] = useState(1);
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('all');
    const [source, setSource] = useState('all');
    const [contact, setContact] = useState('all');
    const [older, setOlder] = useState('0');
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState('');
    const [msg, setMsg] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [word, setWord] = useState('');
    const [busy, setBusy] = useState(false);
    const size = 50;

    const qs = useMemo(() => new URLSearchParams({ q, status, source, contact, olderThan: older }), [q, status, source, contact, older]);

    const load = useCallback(async () => {
        setLoading(true); setErr('');
        try {
            const p = new URLSearchParams(qs); p.set('page', String(page)); p.set('size', String(size));
            const r = await fetch('/api/admin/jobs?' + p, { cache: 'no-store' });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'تعذر التحميل');
            setRows(d.jobs); setTotal(d.total); setCounts(d.counts);
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setLoading(false);
    }, [qs, page]);
    useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
    useEffect(() => { setPage(1); }, [q, status, source, contact, older]);

    const pageIds = rows.map(r => r.id);
    const allOnPage = pageIds.length > 0 && pageIds.every(i => picked.has(i));
    const toggle = (id: string) => setPicked(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
    const togglePage = () => setPicked(s => { const n = new Set(s); if (allOnPage) pageIds.forEach(i => n.delete(i)); else pageIds.forEach(i => n.add(i)); return n; });
    const selectAllMatching = async () => {
        try {
            const r = await fetch('/api/admin/jobs?idsOnly=1&' + qs, { cache: 'no-store' });
            const d = await r.json(); if (!r.ok) throw new Error(d.error);
            setPicked(new Set(d.ids)); setMsg(d.total > d.ids.length ? `تم تحديد أول ${d.ids.length} من ${d.total} (الحد الأقصى 2000 بالمرة).` : '');
        } catch (e: any) { setErr(e.message || 'خطأ'); }
    };
    const doDelete = async () => {
        setBusy(true); setErr('');
        try {
            const r = await fetch('/api/admin/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', ids: [...picked] }) });
            const d = await r.json(); if (!r.ok) throw new Error(d.error || 'فشل الحذف');
            setMsg(`تم حذف ${d.deleted} وظيفة نهائياً.` + (d.notes?.length ? ` (تنبيه: ${d.notes.join(' | ')})` : ''));
            setPicked(new Set()); setConfirm(false); setWord(''); await load();
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setBusy(false);
    };

    return (
        <div className="min-h-screen text-slate-800 p-4 md:p-6" dir="rtl">
            <div className="max-w-7xl mx-auto">
                <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 mb-4"><ArrowRight className="h-4 w-4" /> لوحة التحكم</Link>
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 mb-1">إدارة الوظائف والحذف الجماعي</h1>
                <p className="text-slate-500 text-sm mb-5">ابحث عن الوظائف القديمة أو بدون تواصل، حدد، واحذف نهائياً من قاعدة البيانات.</p>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
                    {[['الكل', counts.total], ['منشورة', counts.published], ['مسودات', counts.draft], ['مغلقة', counts.closed], ['مخفية', counts.hidden]].map(([l, v]) => (
                        <div key={String(l)} className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4">
                            <div className="text-xs text-slate-500 font-bold">{l}</div><div className="text-2xl font-black mt-1">{v ?? 0}</div>
                        </div>
                    ))}
                </div>

                <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 mb-4 grid grid-cols-1 md:grid-cols-5 gap-3">
                    <div className="relative md:col-span-1">
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input value={q} onChange={e => setQ(e.target.value)} placeholder="بحث بالعنوان أو الشركة" className={sel + ' w-full pr-9'} />
                    </div>
                    <select value={status} onChange={e => setStatus(e.target.value)} className={sel}>
                        <option value="all">كل الحالات</option><option value="published">منشورة</option><option value="draft">مسودات</option><option value="closed">مغلقة</option><option value="hidden">مخفية</option>
                    </select>
                    <select value={source} onChange={e => setSource(e.target.value)} className={sel}>
                        <option value="all">كل المصادر</option><option value="ai">مسحوبة بالذكاء / ملصوقة</option><option value="admin">نشرها الأدمن</option><option value="user">نشرها مستخدمون</option>
                    </select>
                    <select value={contact} onChange={e => setContact(e.target.value)} className={sel}>
                        <option value="all">التواصل: الكل</option><option value="none">بدون رقم/إيميل</option><option value="has">فيها تواصل</option>
                    </select>
                    <select value={older} onChange={e => setOlder(e.target.value)} className={sel}>
                        <option value="0">كل الأعمار</option><option value="4">أقدم من 4 أيام</option><option value="7">أقدم من 7 أيام</option><option value="14">أقدم من 14 يوم</option><option value="30">أقدم من 30 يوم</option><option value="60">أقدم من 60 يوم</option>
                    </select>
                </div>

                <div className="sticky top-2 z-20 bg-white/95 backdrop-blur border border-slate-200 shadow-sm rounded-2xl p-3 mb-4 flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
                        <input type="checkbox" checked={allOnPage} onChange={togglePage} className="h-4 w-4 accent-teal-500" /> تحديد الكل (هذه الصفحة)
                    </label>
                    <button onClick={selectAllMatching} className="text-sm font-bold text-teal-700 hover:text-teal-900 cursor-pointer">تحديد كل النتائج ({total})</button>
                    {picked.size > 0 && <button onClick={() => setPicked(new Set())} className="text-sm text-slate-500 hover:text-slate-900 cursor-pointer">إلغاء التحديد</button>}
                    <div className="flex-1" />
                    <span className="text-sm text-slate-600">المحدد: <b className="text-slate-900">{picked.size}</b></span>
                    <button disabled={!picked.size} onClick={() => { setConfirm(true); setWord(''); }} className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer">
                        <Trash2 className="h-4 w-4" /> حذف نهائي ({picked.size})
                    </button>
                </div>

                {msg && <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
                {err && <div className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700">{err}</div>}

                {loading ? <div className="py-16 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-teal-400" /></div> : rows.length === 0 ? (
                    <div className="py-16 text-center text-slate-500">ما فيه وظائف تطابق الفلاتر.</div>
                ) : (
                    <div className="space-y-2">
                        {rows.map(r => (
                            <label key={r.id} className={`flex items-start gap-3 rounded-2xl border p-3 md:p-4 cursor-pointer transition-colors ${picked.has(r.id) ? 'border-teal-500 bg-teal-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                                <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 h-4 w-4 accent-teal-500 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <div className="font-bold text-slate-900 truncate">{r.title}</div>
                                    <div className="text-xs text-slate-500 mt-0.5 truncate">{[r.company, r.city, r.category].filter(Boolean).join(' • ')}</div>
                                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className={`rounded-md border px-2 py-0.5 font-bold ${STATUS[r.status]?.c}`}>{STATUS[r.status]?.t}</span>
                                        <span className="rounded-md border border-slate-300 px-2 py-0.5 text-slate-600">{SOURCE[r.source]}</span>
                                        {!r.hasContact && <span className="rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-red-600">بدون تواصل</span>}
                                        <PostedAt iso={r.created_at} className="text-slate-500" />
                                    </div>
                                </div>
                            </label>
                        ))}
                    </div>
                )}

                {total > size && (
                    <div className="flex items-center justify-center gap-3 mt-5">
                        <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-40 cursor-pointer">السابق</button>
                        <span className="text-sm text-slate-500">صفحة {page} من {Math.ceil(total / size)}</span>
                        <button disabled={page >= Math.ceil(total / size)} onClick={() => setPage(p => p + 1)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-40 cursor-pointer">التالي</button>
                    </div>
                )}
            </div>

            {confirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                    <div className="w-full max-w-md rounded-3xl border border-red-500/40 bg-white p-6">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3 text-red-600"><AlertTriangle className="h-7 w-7" /><h2 className="text-xl font-black">حذف نهائي</h2></div>
                            <button onClick={() => setConfirm(false)} className="text-slate-500 hover:text-slate-900 cursor-pointer"><X className="h-5 w-5" /></button>
                        </div>
                        <p className="mt-4 text-gray-200 leading-relaxed">بتحذف <b className="text-slate-900 text-lg">{picked.size}</b> وظيفة نهائياً من الموقع وقاعدة البيانات مع الطلبات والمحفوظات المرتبطة فيها. <b className="text-red-600">ما يمكن التراجع عن هذا.</b></p>
                        <p className="mt-3 text-sm text-slate-500">اكتب كلمة <b className="text-slate-900">حذف</b> للتأكيد:</p>
                        <input value={word} onChange={e => setWord(e.target.value)} className={sel + ' w-full mt-2'} autoFocus />
                        <div className="mt-5 flex gap-3">
                            <button disabled={word.trim() !== 'حذف' || busy} onClick={doDelete} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 font-bold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} احذف نهائياً
                            </button>
                            <button onClick={() => setConfirm(false)} className="rounded-xl border border-slate-300 px-5 py-3 font-bold cursor-pointer">إلغاء</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
