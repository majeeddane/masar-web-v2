import JobibaCredit from '@/components/JobibaCredit';
import PostedAt from '@/components/PostedAt';
import Link from 'next/link';
import { Search, MapPin, Briefcase, Building2, Plus } from 'lucide-react';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SAUDI_CITIES, MASAR_JOB_CATEGORIES } from '@/lib/constants';
import { formatDate } from '@/lib/format';
import SaveJobButton from '@/components/SaveJobButton';
import { jobDisplayTitle } from '@/lib/title';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'البحث عن وظائف | مسار' };

export default async function JobSearchPage({ searchParams }: { searchParams: Promise<{ q?: string; city?: string; category?: string; type?: string; sort?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q || '').trim().slice(0, 80).replace(/[%,()*\\]/g, ' ');
  const city = (sp.city || '').trim();
  const category = (sp.category || '').trim();
  const type = (sp.type || '').trim();
  const sort = sp.sort === 'old' ? 'old' : 'new';

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xyz.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder',
    { cookies: { get: (n: string) => cookieStore.get(n)?.value } }
  );

  let query = supabase.from('jobs').select('id,title,title_ar,company_name,city,category,created_at,job_type,salary_range,application_link,source_posted_at').eq('is_active', true).or(`source_expires_at.is.null,source_expires_at.gt.${new Date().toISOString()}`);
  if (q) query = query.or(`title.ilike.%${q}%,title_ar.ilike.%${q}%,company_name.ilike.%${q}%,category.ilike.%${q}%`);
  if (city && city !== 'الكل') query = query.eq('city', city);
  if (category && MASAR_JOB_CATEGORIES.includes(category)) query = query.eq('category', category);
  if (type && ['Full-time', 'Part-time', 'Contract', 'Remote', 'Freelance'].includes(type)) query = query.eq('job_type', type);
  const { data } = await query.order('created_at', { ascending: sort === 'old' }).limit(60);
  const jobs = data || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-16" dir="rtl">
      <div className="bg-gradient-to-br from-[#0b3f6b] via-[#115d9a] to-[#0e7490] text-white py-12">
        <div className="mx-auto max-w-5xl px-4">
          <h1 className="text-3xl md:text-4xl font-black mb-6">البحث عن وظائف</h1>
          <form action="/jobs/search" method="GET" className="rounded-3xl bg-white p-2 flex flex-col md:flex-row gap-2 text-gray-900 shadow-xl">
            <label className="flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 bg-slate-50">
              <Search className="h-5 w-5 text-[#115d9a]" />
              <input name="q" defaultValue={q} placeholder="المسمى الوظيفي أو الشركة" className="w-full bg-transparent outline-none" />
            </label>
            <label className="flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 bg-slate-50">
              <MapPin className="h-5 w-5 text-[#115d9a]" />
              <select name="city" defaultValue={city} className="w-full bg-transparent outline-none">
                <option value="">كل المدن</option>
                {SAUDI_CITIES.filter((c) => c !== 'الكل').map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            </label>
            <label className="flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 bg-slate-50">
              <Briefcase className="h-5 w-5 text-[#115d9a]" />
              <select name="category" defaultValue={category} className="w-full bg-transparent outline-none">
                <option value="">كل التخصصات</option>
                {MASAR_JOB_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            </label>
            <button className="rounded-2xl bg-[#115d9a] hover:bg-[#0e4d82] text-white font-black px-8 py-3">بحث</button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <form action="/jobs/search" method="GET" className="contents">
              {q && <input type="hidden" name="q" value={q} />}{city && <input type="hidden" name="city" value={city} />}{category && <input type="hidden" name="category" value={category} />}
              <select name="type" defaultValue={type} className="rounded-xl bg-white/15 px-3 py-2 text-white outline-none [&>option]:text-gray-900">
                <option value="">كل أنواع الدوام</option><option value="Full-time">دوام كامل</option><option value="Part-time">دوام جزئي</option><option value="Contract">عقد</option><option value="Remote">عن بعد</option><option value="Freelance">عمل حر</option>
              </select>
              <select name="sort" defaultValue={sort} className="rounded-xl bg-white/15 px-3 py-2 text-white outline-none [&>option]:text-gray-900">
                <option value="new">الأحدث أولاً</option><option value="old">الأقدم أولاً</option>
              </select>
              <button className="rounded-xl bg-white/25 px-4 py-2 font-bold">تطبيق</button>
              {(q || city || category || type) && <Link href="/jobs/search" className="rounded-xl border border-white/40 px-4 py-2 font-bold">مسح الفلاتر</Link>}
            </form>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-10">
        <p className="mb-6 text-gray-500 font-bold">{jobs.length} نتيجة{q ? ` لـ "${q}"` : ''}{city ? ` في ${city}` : ''}</p>
        {jobs.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((j: any) => (
              <div key={j.id} className="relative group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all hover:border-[#115d9a] hover:shadow-lg">
                <Link href={`/jobs/view/${j.id}`} aria-label={jobDisplayTitle(j)} className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#115d9a]" />
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#115d9a]"><Building2 className="h-6 w-6" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-black text-gray-900 group-hover:text-[#115d9a] line-clamp-2">{jobDisplayTitle(j)}</h2>
                    <p className="mt-1 text-sm text-gray-500 line-clamp-1">{j.company_name}{j.city ? ` • ${j.city}` : ''}</p>
                <div className="mb-2 empty:hidden"><JobibaCredit url={j.application_link} /></div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      {j.category && <span className="rounded-lg bg-blue-50 px-2 py-1 font-bold text-[#115d9a]">{j.category}</span>}
                      <span className="rounded-lg bg-gray-100 px-2 py-1 text-gray-600"><PostedAt iso={j.source_posted_at || j.created_at} /></span>

                    </div>
                  </div>
                  <SaveJobButton jobId={j.id} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white py-16 text-center">
            <Briefcase className="mx-auto mb-4 h-12 w-12 text-gray-300" />
            <h2 className="text-xl font-black text-gray-800 mb-2">ما لقينا وظائف مطابقة</h2>
            <p className="text-gray-500 mb-6">جرّب كلمة أخرى أو مدينة مختلفة. نضيف وظائف سعودية جديدة كل يوم.</p>
            <Link href="/post/job" className="inline-flex items-center gap-2 rounded-2xl bg-[#115d9a] px-6 py-3 font-black text-white"><Plus className="h-5 w-5" /> انشر وظيفة</Link>
          </div>
        )}
      </div>
    </div>
  );
}
