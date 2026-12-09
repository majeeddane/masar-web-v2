import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://masar-web-v2.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/admin', '/dashboard', '/messages', '/notifications',
        '/saved', '/update-password'] }],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
