'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Trash2, AlertTriangle, X, Briefcase, MessageSquare, UserSearch, Newspaper, Users, ShieldCheck } from 'lucide-react';

const CATS = [
    { id: 'jobs', label: 'الوظائف', icon: Briefcase, note: 'كل الوظائف (منشورة، مسودات، مخفية) مع الطلبات والمحفوظات المرتبطة فيها.' },
    { id: 'messages', label: 'الرسائل', icon: MessageSquare, note: 'كل رسائل المحادثات والإشعارات.' },
    { id: 'talents', label: 'منشورات الباحثين عن عمل', icon: UserSearch, note: 'كل ملفات ومنشورات الباحثين.' },
    { id: 'posts', label: 'المقالات', icon: Newspaper, note: 'كل مقالات مركز المعرفة.' },
    { id: 'users', label: 'المستخدمون التجريبيون', icon: Users, note: 'كل الحسابات وبياناتها ما عدا حسابات الأدمن (محمية دائماً).' },
] as const;

export default function CleanupPage() {
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [prot, setProt] = useState(0);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState('');
    const [msg, setMsg] = useState('');
    const [target, setTarget] = useState<typeof CATS[number] | null>(null);
    const [word, setWord] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true); setErr('');
        try {
            const r = await fetch('/api/admin/cleanup', { cache: 'no-store' });
            const d = await r.json(); if (!r.ok) throw new Error(d.error || 'تعذر التحميل');
            setCounts(d.counts); setProt(d.protectedUsers);
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setLoading(false);
    }, []);
    useEffect(() => { load(); }, [load]);

    const run = async () => {
        if (!target) return;
        setBusy(true); setErr(''); setMsg('');
        try {
            const r = await fetch('/api/admin/cleanup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category: target.id, confirm: word.trim() }) });
            const d = await r.json(); if (!r.ok) throw new Error(d.error || 'فشل الحذف');
            setMsg(`تم حذف ${d.deleted} من «${target.label}» نهائياً.` + (d.notes?.length ? ` ملاحظات: ${d.notes.join(' | ')}` : ''));
            setTarget(null); setWord(''); await load();
        } catch (e: any) { setErr(e.message || 'خطأ'); }
        setBusy(false);
    };

    return (
        <div className="min-h-screen p-4 md:p-6 text-slate-800" dir="rtl">
            <div className="max-w-4xl mx-auto">
                <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 mb-4"><ArrowRight className="h-4 w-4" /> لوحة التحكم</Link>
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 mb-1">تنظيف الموقع</h1>
                <p className="text-slate-500 text-sm mb-4">احذف البيانات التجريبية نهائياً قسم بقسم. كل حذف يحتاج كتابة كلمة «حذف»، وما يمكن التراجع عنه.</p>
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                    <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
                    <span>حسابات الأدمن محمية: حسابك (majeed.dane@gmail.com) وأي حساب is_admin وحساب السحب الآلي ما ينحذفون أبداً حتى مع حذف المستخدمين{prot ? ` (${prot} حساب محمي)` : ''}.</span>
                </div>
                {msg && <div className="mb-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
                {err && <div className="mb-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
                {loading ? <div className="py-16 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-teal-600" /></div> : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {CATS.map(c => (
                            <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <span className="rounded-xl bg-slate-100 p-2.5"><c.icon className="h-5 w-5 text-slate-700" /></span>
                                    <div className="flex-1"><div className="font-black text-slate-900">{c.label}</div><div className="text-xs text-slate-500">{c.note}</div></div>
                                    <div className="text-3xl font-black text-slate-900">{counts[c.id] ?? 0}</div>
                                </div>
                                <button disabled={!counts[c.id]} onClick={() => { setTarget(c); setWord(''); }} className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 py-2.5 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer">
                                    <Trash2 className="h-4 w-4" /> حذف كل {c.label}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            {target && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="w-full max-w-md rounded-3xl border border-red-300 bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3 text-red-600"><AlertTriangle className="h-7 w-7" /><h2 className="text-xl font-black">حذف نهائي: {target.label}</h2></div>
                            <button onClick={() => setTarget(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
                        </div>
                        <p className="mt-4 text-slate-700 leading-relaxed">بتحذف <b className="text-slate-900 text-lg">{counts[target.id]}</b> من «{target.label}» من الموقع وقاعدة البيانات. <b className="text-red-600">ما يمكن التراجع عن هذا.</b></p>
                        <p className="mt-3 text-sm text-slate-500">اكتب كلمة <b className="text-slate-900">حذف</b> للتأكيد:</p>
                        <input value={word} onChange={e => setWord(e.target.value)} autoFocus className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-red-500" />
                        <div className="mt-5 flex gap-3">
                            <button disabled={word.trim() !== 'حذف' || busy} onClick={run} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 font-bold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} احذف نهائياً
                            </button>
                            <button onClick={() => setTarget(null)} className="rounded-xl border border-slate-300 px-5 py-3 font-bold cursor-pointer">إلغاء</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
