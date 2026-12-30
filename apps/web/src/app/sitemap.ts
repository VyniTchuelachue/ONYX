import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { appForHost } from '@/lib/served-app';
import { DRIVER_PAGES, driverUrl, PRO_PAGES, proUrl, publicPackages, publicTechnicians } from '@/server/seo';

/** Pages to show in search engines, for the address being asked. New technicians and packages join by themselves. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (appForHost((await headers()).get('host')) === 'pro') return Object.values(PRO_PAGES).map((p) => ({ url: proUrl(p) }));
  const [technicians, packages] = await Promise.all([publicTechnicians(), publicPackages()]);
  return [
    ...Object.values(DRIVER_PAGES).map((p) => ({ url: driverUrl(p) })),
    ...technicians.map((x) => ({ url: driverUrl(`/technicians/${x.id}`) })),
    ...packages.map((x) => ({ url: driverUrl(`/services/${x.id}`) })),
  ];
}
