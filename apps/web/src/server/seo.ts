import 'server-only';
import type { Metadata } from 'next';
import { createTranslator } from '@onyx/core';
import { config } from '@/lib/config';
import { getRequestLocale } from '@/lib/locale-server';

/*
 * What search engines read. Only these pages are offered to them: the proxy marks every
 * other page "noindex". Pages of ONYX Pro have their own address.
 */
export const DRIVER_PAGES = { home: '/', technicians: '/technicians', services: '/services', how: '/how-it-works', app: '/app', privacy: '/privacy', deletion: '/account/delete' } as const;
export const PRO_PAGES = { pro: '/pro', proApp: '/pro/app' } as const;
type PageKey = keyof typeof DRIVER_PAGES | keyof typeof PRO_PAGES;

export const driverUrl = (path: string) => (config.siteUrl ? new URL(path, config.siteUrl).href : path);
export const proUrl = (path: string) => (config.proUrl ? new URL(path, config.proUrl).href : driverUrl(path));

/** The title, the description and the one address a page is known by. */
export async function pageMeta(key: PageKey): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  const url = key in PRO_PAGES ? proUrl(PRO_PAGES[key as keyof typeof PRO_PAGES]) : driverUrl(DRIVER_PAGES[key as keyof typeof DRIVER_PAGES]);
  return described(t(`seo.${key}.title`), t(`seo.${key}.description`), url);
}

function described(title: string, description: string, url: string): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', siteName: 'ONYX', images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630 }] },
  };
}

interface Listing {
  id: string;
  business_name: string;
  area: string;
}
interface Package {
  id: string;
  title: string;
}

/** Public listings, read as any visitor can: only verified technicians and packages on sale come back. */
async function read<T>(query: string): Promise<T[]> {
  if (config.mode !== 'supabase') return [];
  try {
    const res = await fetch(`${config.supabaseUrl}/rest/v1/${query}`, { headers: { apikey: config.supabaseKey }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    return res.ok ? ((await res.json()) as T[]) : [];
  } catch {
    // A page or a sitemap without them is better than an error.
    return [];
  }
}
export const publicTechnicians = () => read<Listing>('technicians?select=id,business_name,area&verification_status=eq.verified&limit=5000');
export const publicPackages = () => read<Package>('services?select=id,title&active=eq.true&limit=5000');

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function technicianMeta(id: string): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  const [x] = isId(id) ? await read<Listing>(`technicians?select=id,business_name,area&verification_status=eq.verified&id=eq.${id}`) : [];
  if (!x) return { robots: { index: false } };
  const texts = { name: x.business_name, area: x.area };
  return described(t('seo.technician.title', texts), t('seo.technician.description', texts), driverUrl(`/technicians/${x.id}`));
}

export async function packageMeta(id: string): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  const [x] = isId(id) ? await read<Package>(`services?select=id,title&active=eq.true&id=eq.${id}`) : [];
  if (!x) return { robots: { index: false } };
  return described(t('seo.package.title', { title: x.title }), t('seo.package.description', { title: x.title }), driverUrl(`/services/${x.id}`));
}
