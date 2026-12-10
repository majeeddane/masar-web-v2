import JobibaCredit from '@/components/JobibaCredit';
import PostedAt from '@/components/PostedAt';
import { PUBLIC_JOB_COLUMNS } from '@/lib/jobColumns';
import { formatDate, formatSalary, isSaudiOrRemote, postCategoryAr, isTestPost } from '@/lib/format';
import Link from 'next/link';
import {
  Briefcase, Users, Building2, MapPin,
  ArrowRight, Star, ArrowLeft,
  Code, PenTool, BarChart3, Stethoscope, HardHat,
  MessageCircle, FileText, Newspaper, TrendingUp,
  Search, Calculator, GraduationCap, Headphones, Utensils, Car
} from 'lucide-react';
import { SAUDI_CITIES } from '@/lib/constants';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { jobDisplayTitle } from '@/lib/title';

export default async function LandingPage() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xyz.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5eiIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjIwMDAwMDAwMDB9.placeholder',
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );

  // 1. Fetch Stats
  const { count: jobsCount } = await supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('is_active', true);
  const { count: companiesCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'employer');
  const { count: seekersCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'job_seeker');

  // 2. Fetch Latest Jobs (Limit 4)
  const { data: latestJobs } = await supabase
    .from('jobs')
    .select(PUBLIC_JOB_COLUMNS)
    .eq('is_active', true).or(`source_expires_at.is.null,source_expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(12);

  // 3. Fetch Latest Posts (Limit 3)
  const { data: latestPosts } = await supabase
    .from('posts')
    .select('id, title, excerpt, published_at, cover_image, category')
    .order('published_at', { ascending: false })
    .limit(8);

  const jobsShown = ((latestJobs || []) as any[]).filter((j: any) => isSaudiOrRemote(j.city)).slice(0, 4);
  const postsShown = (latestPosts || []).filter((p) => !isTestPost(p)).slice(0, 3);
  const showStats = (jobsCount || 0) + (seekersCount || 0) + (companiesCount || 0) > 0;

  return (
    <div className="min-h-screen bg-white font-sans text-right" dir="rtl">

      {/* 1. Hero + search */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b3f6b] via-[#115d9a] to-[#0e7490] text-white">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-20 md:pt-20 md:pb-24 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-4 py-1.5 text-sm font-bold mb-6">
            <Star className="h-4 w-4 text-teal-300" /> منصة التوظيف السعودية
          </span>
          <h1 className="text-4xl md:text-6xl font-black leading-[1.25] mb-5">
            وظيفتك القادمة <br className="md:hidden" />
            <span className="text-teal-300">بين أيدي الكفاءات السعودية</span>
          </h1>
          <p className="text-lg md:text-xl text-blue-100/90 max-w-2xl mx-auto mb-10 leading-relaxed">
            ابحث في وظائف المملكة حسب المسمى والمدينة والتخصص، أو انشر وظيفتك واوصل لأفضل المرشحين.
          </p>

          <form action="/jobs/search" method="GET" className="mx-auto max-w-4xl rounded-3xl bg-white p-2 shadow-2xl shadow-black/20 flex flex-col md:flex-row gap-2 text-gray-900">
            <label className="flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 md:py-4 bg-slate-50 md:bg-transparent">
              <Search className="h-5 w-5 text-[#115d9a] shrink-0" />
              <input name="q" placeholder="المسمى الوظيفي أو الشركة" className="w-full bg-transparent outline-none text-base placeholder:text-gray-400" />
            </label>
            <label className="flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 md:py-4 bg-slate-50 md:bg-transparent md:border-r md:border-gray-100">
              <MapPin className="h-5 w-5 text-[#115d9a] shrink-0" />
              <select name="city" defaultValue="" className="w-full bg-transparent outline-none text-base text-gray-700">
                <option value="">كل المدن</option>
                {SAUDI_CITIES.filter((c) => c !== 'الكل').map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            </label>
            <button type="submit" className="rounded-2xl bg-[#115d9a] hover:bg-[#0e4d82] text-white font-black px-8 py-4 transition-colors">
              ابحث عن وظيفة
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-blue-100">
            <span className="opacity-80">الأكثر بحثاً:</span>
            {['مبيعات وتسويق', 'حسابات', 'مهندس', 'طب وتمريض', 'برمجة'].map((t) => (
              <Link key={t} href={`/jobs/${encodeURIComponent(t)}`} className="rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1 transition-colors">{t}</Link>
            ))}
          </div>

          <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/post/job" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white text-[#115d9a] font-black px-6 py-3 hover:bg-blue-50 transition-colors">
              <Building2 className="h-5 w-5" /> انشر وظيفة
            </Link>
            <Link href="/talents" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/30 text-white font-bold px-6 py-3 hover:bg-white/10 transition-colors">
              <Users className="h-5 w-5" /> ابحث عن مرشحين
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Trust & Stats Bar - DYNAMIC (real counts only) */}
      {showStats && <div className="bg-[#115d9a] text-white py-12 relative z-20 shadow-lg -mt-4 mx-4 md:mx-auto max-w-6xl rounded-3xl overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-blue-400/30">

          <div className="flex flex-col items-center justify-center gap-2 group">
            <Briefcase className="h-8 w-8 text-blue-200 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-4xl font-black font-numeric">{(jobsCount || 0)}+</h3>
            <p className="text-blue-100 font-medium">فرصة وظيفية متاحة</p>
          </div>

          <div className="flex flex-col items-center justify-center gap-2 group">
            <Users className="h-8 w-8 text-teal-300 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-4xl font-black font-numeric">{(seekersCount || 0)}+</h3>
            <p className="text-blue-100 font-medium">كفاءة مهنية مسجلة</p>
          </div>

          <div className="flex flex-col items-center justify-center gap-2 group">
            <Building2 className="h-8 w-8 text-sky-200 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-4xl font-black font-numeric">{(companiesCount || 0)}+</h3>
            <p className="text-blue-100 font-medium">شركة توظف عبر مسار</p>
          </div>

        </div>
      </div>}

      {/* 3. Latest Jobs - DYNAMIC */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-3xl font-black text-gray-900 mb-2">أحدث الفرص الوظيفية</h2>
            <p className="text-gray-500">اكتشف الوظائف التي تم إضافتها مؤخراً</p>
          </div>
          <Link href="/jobs" className="hidden md:flex items-center gap-2 text-[#115d9a] font-bold hover:gap-3 transition-all">
            عرض كل الوظائف <ArrowLeft className="h-5 w-5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {jobsShown.length > 0 ? (
            jobsShown.map((job) => (
              <div  key={job.id} className="relative group bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-xl hover:border-blue-100 transition-all duration-300 block">
                <Link href={`/jobs/view/${job.id}`} aria-label={jobDisplayTitle(job)} className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#115d9a]" />
                <div className="flex items-start justify-between mb-4">
                  <div className="bg-blue-50 w-12 h-12 rounded-xl flex items-center justify-center text-[#115d9a] font-bold text-lg group-hover:bg-[#115d9a] group-hover:text-white transition-colors">
                    {job.company?.[0] || 'م'}
                  </div>
                  <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-md font-medium">
                    <PostedAt iso={job.source_posted_at || job.created_at} />
                  </span>
                </div>
                <h3 className="font-bold text-lg text-gray-900 mb-2 group-hover:text-[#115d9a] transition-colors line-clamp-1">
                  {jobDisplayTitle(job)}
                </h3>
                <p className="text-gray-500 text-sm mb-4 line-clamp-1">{job.company} • {job.city}</p>

                <div className="mb-2 empty:hidden"><JobibaCredit url={job.application_link} /></div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded-lg font-medium">{job.work_type}</span>
                  <span className="bg-teal-50 text-teal-700 px-2 py-1 rounded-lg font-medium">{formatSalary(job.salary_min) || 'راتب تنافسي'}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <Briefcase className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">نضيف وظائف جديدة من السعودية كل يوم. تابعنا أو انشر وظيفتك الآن.</p>
            </div>
          )}
        </div>

        <div className="mt-8 text-center md:hidden">
          <Link href="/jobs" className="inline-flex items-center gap-2 text-[#115d9a] font-bold">
            تصفح المزيد <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 4. Categories */}
      <div className="bg-[#f8fafc] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-black text-gray-900 mb-3">تصفح الوظائف حسب التخصص</h2>
            <p className="text-gray-500">اختر مجالك وشاهد الفرص المتاحة في المملكة</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: 'برمجة', icon: Code }, { name: 'تصميم', icon: PenTool },
              { name: 'مبيعات وتسويق', icon: BarChart3 }, { name: 'حسابات', icon: Calculator },
              { name: 'مهندس', icon: HardHat }, { name: 'طب وتمريض', icon: Stethoscope },
              { name: 'تعليم وتدريس', icon: GraduationCap }, { name: 'إدارة', icon: Briefcase },
              { name: 'خدمة الزبائن', icon: Headphones }, { name: 'موارد بشرية', icon: Users },
              { name: 'سياحة ومطاعم', icon: Utensils }, { name: 'سائق', icon: Car },
            ].map((cat) => (
              <Link
                href={`/jobs/${encodeURIComponent(cat.name)}`}
                key={cat.name}
                className="group bg-white border border-gray-100 hover:border-[#115d9a] rounded-2xl p-5 flex flex-col items-center gap-3 text-center transition-all hover:shadow-lg hover:-translate-y-0.5"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#115d9a] group-hover:bg-[#115d9a] group-hover:text-white transition-colors">
                  <cat.icon className="h-6 w-6" />
                </span>
                <span className="font-bold text-gray-800 group-hover:text-[#115d9a] transition-colors">{cat.name}</span>
              </Link>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link href="/jobs" className="inline-flex items-center gap-2 text-[#115d9a] font-bold">كل التخصصات <ArrowLeft className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>

      {/* 4b. How it works */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="text-3xl font-black text-gray-900 text-center mb-12">كيف يعمل مسار؟</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { n: '1', t: 'أنشئ حسابك', d: 'سجّل مجاناً كباحث عن عمل أو كصاحب عمل في دقيقة.', icon: Users },
            { n: '2', t: 'ابحث أو انشر', d: 'تصفح الوظائف بحسب المدينة والتخصص، أو انشر وظيفتك.', icon: Search },
            { n: '3', t: 'تواصل وقدّم', d: 'قدّم بضغطة، وتواصل مباشرة مع أصحاب العمل.', icon: MessageCircle },
          ].map((x) => (
            <div key={x.n} className="rounded-3xl border border-gray-100 bg-white p-8 text-center shadow-sm">
              <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#115d9a] text-white"><x.icon className="h-7 w-7" /></span>
              <h3 className="text-xl font-black text-gray-900 mb-2">{x.t}</h3>
              <p className="text-gray-500 leading-relaxed">{x.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Latest Insights (Blog) - DYNAMIC */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-3xl font-black text-gray-900 mb-2">مركز المعرفة</h2>
            <p className="text-gray-500">نصائح مهنية وأخبار تهم مسارك الوظيفي</p>
          </div>
          <Link href="/news" className="hidden md:flex items-center gap-2 text-[#115d9a] font-bold hover:gap-3 transition-all">
            المزيد من المقالات <ArrowLeft className="h-5 w-5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {postsShown.length > 0 ? (
            postsShown.map((post) => (
              <Link href={`/news/${post.id}`} key={post.id} className="group cursor-pointer">
                <div className="h-48 rounded-2xl bg-gray-100 overflow-hidden mb-4 relative">
                  {post.cover_image ? (
                    <img src={post.cover_image} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-300">
                      <Newspaper className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm shadow-sm px-3 py-1 rounded-lg text-xs font-bold text-[#115d9a]">
                    {postCategoryAr(post.category)}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                  <span>{formatDate(post.published_at)}</span>
                  <span>•</span>
                  <span>5 دقائق قراءة</span>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2 leading-snug group-hover:text-[#115d9a] transition-colors line-clamp-2">
                  {post.title}
                </h3>
                <p className="text-gray-500 text-sm line-clamp-2 leading-relaxed">
                  {post.excerpt}
                </p>
              </Link>
            ))
          ) : (
            <div className="col-span-full py-16 text-center">
              <p className="text-gray-400">لا توجد مقالات منشورة بعد.</p>
            </div>
          )}
        </div>
      </div>

      {/* 6. Final CTA */}
      <div className="bg-[#115d9a] text-white py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="max-w-4xl mx-auto px-4 text-center relative z-10">
          <h2 className="text-4xl md:text-5xl font-black mb-8 leading-tight">ابدأ مسارك المهني اليوم <br /> مع أفضل الشركات السعودية</h2>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/signup"
              className="bg-white text-[#115d9a] text-xl font-bold py-5 px-12 rounded-full shadow-2xl hover:bg-gray-50 transition-all hover:scale-105 hover:shadow-white/20"
            >
              سجّل الآن مجاناً
            </Link>
          </div>
        </div>
      </div>

    </div>
  );
}