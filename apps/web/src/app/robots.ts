import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { appForHost } from '@/lib/served-app';
import { driverUrl, proUrl } from '@/server/seo';

/** Private pages are not listed here: a public file is no place to name them. They answer "noindex" (src/proxy.ts). */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const pro = appForHost((await headers()).get('host')) === 'pro';
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: (pro ? proUrl : driverUrl)('/sitemap.xml') };
}
