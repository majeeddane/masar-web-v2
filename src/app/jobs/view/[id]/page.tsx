import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { stripContacts } from '@/lib/ai';
import { cleanDescription } from '@/lib/format';
import { jobibaUrl } from '@/lib/jobiba';
import { PUBLIC_JOB_COLUMNS } from '@/lib/jobColumns';
import JobDetail from './JobDetail';
import { jobDisplayTitle } from '@/lib/title';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://masar-web-v2.vercel.app';
export const dynamic = 'force-dynamic';

const getJob = cache(async (id: string) => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
    const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).from('jobs').select(PUBLIC_JOB_COLUMNS)
        .eq('id', id).eq('is_active', true).maybeSingle();
    if (error) throw error;
    if (!data || ['draft', 'rejected'].includes(data.type) || (data.source_expires_at && Date.parse(data.source_expires_at) <= Date.now())) return null;
    return data;
});

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const job = await getJob((await params).id);
    if (!job) return { title: 'الوظيفة غير متاحة', robots: { index: false, follow: true } };
    const title = [jobDisplayTitle(job), job.company_name, job.city].filter(Boolean).join(' | ');
    const text = stripContacts(cleanDescription(job.description)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const description = `${jobDisplayTitle(job)}${job.city ? ` في ${job.city}` : ''}. ${text}`.slice(0, 160).trim();
    const url = `${SITE}/jobs/view/${job.id}`;
    return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

function makePosting(job: NonNullable<Awaited<ReturnType<typeof getJob>>>) {
    const desc = stripContacts(cleanDescription(job.description)).trim();
    const posted = Date.parse(job.source_posted_at || '');
    const expiry = Date.parse(job.source_expires_at || '');
    // Only add rich results when we know the original date, hiring company, Saudi city, and apply URL.
    // The remaining ads still have ordinary SEO metadata and can appear in standard search.
    if (!jobibaUrl(job.application_link) || !job.title?.trim() || !job.company_name?.trim() || /^(شركة|جهة توظيف|الجهة المعلنة|غير محدد)$/.test(job.company_name.trim()) ||
        !job.city?.trim() || ['السعودية', 'الكل', 'العمل عن بعد', 'عن بعد', 'غير محدد'].includes(job.city.trim()) ||
        desc.length < 100 || !Number.isFinite(posted) || posted > Date.now()) return null;
    const escape = (text: string) => text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
    return {
        '@context': 'https://schema.org', '@type': 'JobPosting', title: jobDisplayTitle(job),
        description: `<p>${escape(desc).replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>')}</p>`,
        datePosted: new Date(posted).toISOString(),
        ...(Number.isFinite(expiry) ? { validThrough: new Date(expiry).toISOString() } : {}),
        hiringOrganization: { '@type': 'Organization', name: job.company_name },
        jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.city, addressCountry: 'SA' } },
        url: `${SITE}/jobs/view/${job.id}`,
    };
}

export default async function JobPage({ params }: Params) {
    const job = await getJob((await params).id);
    if (!job) notFound();
    const ld = makePosting(job);
    return <>
        {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
        <JobDetail key={job.id} job={job} />
    </>;
}
