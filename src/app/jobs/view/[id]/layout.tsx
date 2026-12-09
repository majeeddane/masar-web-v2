import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://masar-web-v2.vercel.app';

async function getJob(id: string) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || !/^[0-9a-f-]{36}$/i.test(id)) return null;
    const { data } = await createClient(url, key).from('jobs').select('id,title,company_name,city,description,created_at,category,job_type,is_active').eq('id', id).maybeSingle();
    return data && data.is_active !== false ? data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const job = await getJob(id);
  if (!job) return { title: 'وظيفة', robots: { index: false, follow: true } };
  const desc = `${job.title} في ${job.company_name || 'شركة'}${job.city ? ` - ${job.city}` : ''}. قدّم الآن عبر مسار.`;
  return { title: job.title, description: desc, alternates: { canonical: `${SITE}/jobs/view/${id}` }, openGraph: { title: job.title, description: desc } };
}

export default async function JobLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await getJob(id);
  const ld = job ? {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: String(job.description || job.title).slice(0, 4000),
    datePosted: job.created_at,
    hiringOrganization: { '@type': 'Organization', name: job.company_name || 'مسار' },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.city || '', addressCountry: 'SA' } },
    url: `${SITE}/jobs/view/${id}`,
  } : null;
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      {children}
    </>
  );
}
