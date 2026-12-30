import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { appForHost } from '@/lib/served-app';
import { addresses, DRIVER_PAGES, driverUrl, PRO_PAGES, proUrl, publicPackages, publicTechnicians } from '@/server/seo';

/** A page in French and in English, each naming the other. */
const both = (base: (p: string) => string) => (path: string) => {
  const languages = addresses(path, base);
  return [languages.fr, languages.en].map((url) => ({ url, alternates: { languages } }));
};

/** Pages to show in search engines, for the address being asked. New technicians and packages join by themselves. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (appForHost((await headers()).get('host')) === 'pro') return Object.values(PRO_PAGES).flatMap(both(proUrl));
  const [technicians, packages] = await Promise.all([publicTechnicians(), publicPackages()]);
  return [...Object.values(DRIVER_PAGES), ...technicians.map((x) => `/technicians/${x.id}`), ...packages.map((x) => `/services/${x.id}`)].flatMap(both(driverUrl));
}
