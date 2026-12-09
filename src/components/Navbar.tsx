'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import Image from 'next/image';
import { Bell, MessageSquare, Briefcase, User, Menu, X, Building2, BookOpen, LayoutDashboard, FileText, Home, Layers, Bookmark } from 'lucide-react';

export default function Navbar() {
    const pathname = usePathname();
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const [unreadNotif, setUnreadNotif] = useState(0);
    const [unreadMsg, setUnreadMsg] = useState(0);
    const [authReady, setAuthReady] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    const supabase = getSupabaseBrowserClient();

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 10);
        window.addEventListener('scroll', handleScroll);

        const fetchData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            setIsLoggedIn(!!user);
            setAuthReady(true);
            if (!user) return;

            const { count: notifCount } = await supabase
                .from('notifications')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .eq('is_read', false);
            setUnreadNotif(notifCount || 0);

            const { count: msgCount } = await supabase
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('receiver_id', user.id)
                .eq('is_read', false);
            setUnreadMsg(msgCount || 0);
        };

        fetchData();
        return () => window.removeEventListener('scroll', handleScroll);
    }, [supabase]);

    const NAV_LINKS = [
        { name: 'الرئيسية', href: '/', icon: Home },
        { name: 'الوظائف الشاغرة', href: '/jobs', icon: Building2 },
        { name: 'الشركات المميزة', href: '/companies', icon: Briefcase },
        { name: 'الباحثين عن عمل', href: '/talents', icon: User },
        { name: 'مركز المعرفة', href: '/news', icon: BookOpen },
        { name: 'المحفوظة', href: '/saved', icon: Bookmark },
        ...(isLoggedIn ? [
            { name: 'لوحة التحكم', href: '/dashboard', icon: LayoutDashboard },
            { name: 'إعلاناتي', href: '/dashboard/my-jobs', icon: Layers },
        ] : []),
    ];

    return (
        <nav className={`fixed top-0 left-0 right-0 z-[999] transition-all duration-500 ${isScrolled ? 'py-2 bg-white/95 backdrop-blur-xl shadow-md border-b border-slate-200' : 'py-3 bg-white border-b border-slate-100'}`} dir="rtl">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
                {/* Reduced gap on mobile to gap-2 so elements don't overflow */}
                <div className="flex items-center justify-between gap-2 md:gap-8">

                    {/* ✅ الحل النهائي للشعار: */}
                    <Link href="/" className="flex items-center gap-2 group flex-shrink-0 z-[1001]">
                        {/* Reduced mobile width to w-[110px] and height to h-[38px] to save space */}
                        <div className="relative w-[96px] h-[40px] md:w-[110px] md:h-[46px] lg:w-[120px] lg:h-[50px] transition-transform group-hover:scale-105">
                            <Image
                                src="/logo.png"
                                alt="Masar Logo"
                                fill
                                className="object-contain object-right"
                                sizes="(max-width: 768px) 96px, 120px"
                                priority
                            />
                        </div>
                    </Link>

                    {/* القائمة الوسطى - Compact Layout */}
                    <div className="hidden lg:flex flex-1 justify-center items-center min-w-0">
                        <div className="flex items-center gap-0.5 bg-slate-50 p-1 rounded-2xl border border-slate-200/50">
                            {NAV_LINKS.map((link) => (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className={`flex items-center gap-1.5 px-2.5 py-2 xl:px-3 text-[12px] xl:text-[13px] font-bold transition-all whitespace-nowrap overflow-hidden text-ellipsis ${pathname === link.href ? 'bg-white text-[#115d9a] shadow-sm' : 'text-slate-500 hover:text-[#115d9a] hover:bg-white/50'}`}
                                >
                                    <link.icon className={`w-3.5 h-3.5 xl:w-4 xl:h-4 flex-shrink-0 ${pathname === link.href ? 'text-[#115d9a]' : 'text-slate-400'}`} />
                                    {link.name}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* الأزرار اليسرى */}
                    {/* Reduced gap-1.5 to gap-1 on mobile to group items tighter */}
                    <div className="flex items-center justify-end gap-1.5 md:gap-2 xl:gap-3 flex-shrink-0 z-[1001]">
                        {authReady && !isLoggedIn && (
                            <div className="flex items-center gap-1.5">
                                <Link href="/login" className="hidden sm:inline-flex px-3 py-2 rounded-xl text-[13px] font-bold text-slate-600 hover:bg-slate-100 transition-all">تسجيل الدخول</Link>
                                <Link href="/signup" className="px-3 md:px-4 py-2 rounded-xl text-[12px] md:text-[13px] font-black bg-[#115d9a] text-white hover:bg-[#0e4d82] transition-all">حساب جديد</Link>
                            </div>
                        )}
                        {isLoggedIn && (
                            <>
                        <div className="flex items-center gap-1 md:gap-1.5">
                            {/* Reduced button sizes on mobile to w-9 h-9 */}
                            <Link href="/notifications" className="w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#115d9a] transition-all relative">
                                <Bell className="w-4 h-4 md:w-5 md:h-5" />
                                {unreadNotif > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] md:text-[10px] font-black w-4 h-4 md:w-5 md:h-5 rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                                        {unreadNotif}
                                    </span>
                                )}
                            </Link>
                            <Link href="/messages" className="w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#115d9a] transition-all relative">
                                <MessageSquare className="w-4 h-4 md:w-5 md:h-5" />
                                {unreadMsg > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-[#115d9a] text-white text-[9px] md:text-[10px] font-black w-4 h-4 md:w-5 md:h-5 rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                                        {unreadMsg}
                                    </span>
                                )}
                            </Link>
                        </div>

                        <div className="h-6 w-px bg-slate-200 mx-0.5 md:mx-1 hidden sm:block"></div>

                        <Link href="/profile" className="hidden sm:flex items-center gap-2 p-1 pl-3 rounded-2xl border border-slate-200 hover:bg-white hover:shadow-sm transition-all group bg-slate-50/50">
                            <div className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-white flex items-center justify-center text-slate-400 group-hover:bg-[#115d9a] group-hover:text-white transition-colors overflow-hidden shadow-sm flex-shrink-0">
                                <User className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            </div>
                            <div className="hidden md:flex flex-col items-start leading-none gap-0.5">
                                <span className="text-[11px] font-black text-slate-800">حسابي</span>
                                <span className="text-[9px] text-slate-500 font-bold group-hover:text-[#115d9a] transition-colors">ملف شخصي</span>
                            </div>
                        </Link>

                            </>
                        )}

                        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="lg:hidden w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl bg-[#115d9a] text-white shadow-lg active:scale-95 transition-transform z-[1002]">
                            {isMobileMenuOpen ? <X className="w-4 h-4 md:w-5 md:h-5" /> : <Menu className="w-4 h-4 md:w-5 md:h-5" />}
                        </button>
                    </div>
                </div>
            </div>

            {/* القائمة الجانبية للجوال المعززة */}
            {isMobileMenuOpen && (
                <div className="lg:hidden absolute top-[100%] left-0 right-0 bg-white/95 backdrop-blur-3xl border-t border-slate-200 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.1)] p-4 max-h-[85vh] overflow-y-auto z-[998] animate-in slide-in-from-top-2 duration-300">
                    {/* Welcome Section in Mobile Menu */}
                    {isLoggedIn ? <div className="sm:hidden flex items-center gap-3 p-4 mb-3 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-[#115d9a]">
                            <User className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="font-black text-slate-800">أهلاً بك 👋</h3>
                            <Link href="/profile" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-bold text-[#115d9a]">عرض الملف الشخصي</Link>
                        </div>
                    </div> : (
                        <div className="sm:hidden flex gap-2 mb-3">
                            <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="flex-1 text-center p-3 rounded-2xl border border-slate-200 font-bold text-slate-700">تسجيل الدخول</Link>
                            <Link href="/signup" onClick={() => setIsMobileMenuOpen(false)} className="flex-1 text-center p-3 rounded-2xl bg-[#115d9a] text-white font-black">حساب جديد</Link>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-1.5">
                        {NAV_LINKS.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={`flex items-center gap-4 p-4 rounded-2xl font-bold transition-all ${pathname === link.href ? 'bg-gradient-to-r from-blue-50 to-emerald-50 text-[#115d9a] border border-blue-100/50' : 'hover:bg-slate-50 text-slate-700'}`}
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${pathname === link.href ? 'bg-white shadow-sm text-[#115d9a]' : 'bg-slate-100 text-slate-400'}`}>
                                    <link.icon className="w-4 h-4" />
                                </div>
                                <span className={pathname === link.href ? 'font-black' : ''}>{link.name}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </nav>
    );
}