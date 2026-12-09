// Unified formatting: Latin digits everywhere, Gregorian dates, SAR currency.
export function formatDate(d: string | number | Date | null | undefined): string {
    if (!d) return '';
    const date = new Date(d);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' });
}
export function formatTime(d: string | number | Date): string {
    return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
export function formatSalary(n: number | string | null | undefined): string | null {
    if (n === null || n === undefined || n === '' || Number(n) <= 0) return null;
    return `${Number(n).toLocaleString('en-US')} ر.س`;
}
const SAUDI = ['الرياض','جدة','مكة','المدينة','الدمام','الخبر','الظهران','الطائف','تبوك','أبها','ابها','بريدة','حائل','جازان','نجران','الجبيل','ينبع','الأحساء','الاحساء','القطيف','الباحة','عرعر','سكاكا','خميس مشيط','نيوم','السعودية','Saudi','Riyadh','Jeddah','Makkah','Mecca','Medina','Dammam','Khobar','Dhahran','Taif','Tabuk','Abha','Buraidah','Hail','Jazan','Najran','Jubail','Yanbu','Hofuf','Qatif','Remote','عن بعد'];
export function isSaudiOrRemote(city?: string | null): boolean {
    if (!city) return true;
    const c = city.toLowerCase();
    return SAUDI.some(s => c.includes(s.toLowerCase()));
}
export const POST_CATEGORY_AR: Record<string, string> = {
    'General': 'عام', 'Career Tips': 'نصائح مهنية', 'Market News': 'أخبار السوق', 'Success Stories': 'قصص نجاح',
};
export function postCategoryAr(c?: string | null): string {
    if (!c) return 'عام';
    return POST_CATEGORY_AR[c] || c;
}
export function isTestPost(p: { title?: string | null; excerpt?: string | null }): boolean {
    const t = `${p.title || ''} ${p.excerpt || ''}`;
    return /لاختبار|اختبار العرض|تجريب|\btest\b|lorem ipsum/i.test(t);
}

const JOB_TYPE_AR: Record<string, string> = {
    'full-time': 'دوام كامل', full_time: 'دوام كامل', fulltime: 'دوام كامل',
    'part-time': 'دوام جزئي', part_time: 'دوام جزئي', parttime: 'دوام جزئي',
    contract: 'عقد', contractor: 'عقد', remote: 'عن بعد', freelance: 'عمل حر', internship: 'تدريب', temporary: 'مؤقت',
};
export function jobTypeAr(t?: string | null): string {
    if (!t) return '';
    return JOB_TYPE_AR[t.trim().toLowerCase()] || t;
}
export function cleanDescription(t?: string | null): string {
    return (t || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
}

export function jobSource(link?: string | null): { name: string; url: string } | null {
    try {
        if (!link) return null;
        const u = new URL(link);
        if (u.hostname === 'jobiba.com' || u.hostname.endsWith('.jobiba.com')) return { name: 'Jobiba', url: link };
    } catch {}
    return null;
}
