import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { MASAR_JOB_CATEGORIES, SAUDI_CITIES } from '@/lib/constants';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://masar-web-v2.vercel.app';
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date().toISOString();
  const staticPages = ['', '/jobs', '/jobs/search', '/talents', '/companies', '/news', '/about', '/contact', '/privacy', '/terms'].map((p) => ({
    url: `${BASE}${p}`, changeFrequency: 'daily' as const, priority: p === '' ? 1 : 0.7,
  }));
  const categories = MASAR_JOB_CATEGORIES.map((c) => ({
    url: `${BASE}/jobs/${encodeURIComponent(c)}`, changeFrequency: 'daily' as const, priority: 0.6,
  }));
  const cities = SAUDI_CITIES.filter((c) => c !== 'الكل' && c !== 'العمل عن بعد').map((c) => ({
    url: `${BASE}/jobs/city/${encodeURIComponent(c)}`, changeFrequency: 'daily' as const, priority: 0.5,
  }));

  let jobs: MetadataRoute.Sitemap = [];
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const supabase = createClient(url, key);
      const { data } = await supabase.from('jobs').select('id, created_at, type').eq('is_active', true).or(`source_expires_at.is.null,source_expires_at.gt.${now}`).order('created_at', { ascending: false }).limit(2000);
      jobs = (data || []).filter(j => !['draft', 'rejected'].includes(j.type) && Number.isFinite(Date.parse(j.created_at))).map((j: any) => ({ url: `${BASE}/jobs/view/${j.id}`, lastModified: new Date(j.created_at), changeFrequency: 'weekly' as const, priority: 0.8 }));
    }
  } catch {}
  return [...staticPages, ...categories, ...cities, ...jobs];
}
