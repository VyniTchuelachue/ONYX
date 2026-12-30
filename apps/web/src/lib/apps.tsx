'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { usePathname } from './pathname';
import { config } from './config';
import { useI18n } from './i18n';
import { withLocale } from './locale-path';
import { useSession } from './session';

/*
 * ONYX is two apps: ONYX for drivers, on the main address, and ONYX Pro for technicians, on
 * its own address (NEXT_PUBLIC_PRO_URL). Browsers only treat them as separate apps when the
 * addresses differ. Both are this same website; proxy.ts decides which pages each one serves.
 * Without that address (local work, previews) the technician pages live under /pro as usual.
 */
export type AppKind = 'driver' | 'pro';

const ServedAppContext = createContext<AppKind>('driver');

export function ServedAppProvider({ app, children }: { app: AppKind; children: ReactNode }) {
  return <ServedAppContext.Provider value={app}>{children}</ServedAppContext.Provider>;
}

/** The app this address serves. */
export const useServedApp = () => useContext(ServedAppContext);

/** The app this person needs: technicians get ONYX Pro, everyone else ONYX. */
export function useAppForVisitor(): AppKind {
  const served = useServedApp();
  const pathname = usePathname();
  const { session } = useSession();
  if (served === 'pro' || pathname.startsWith('/pro')) return 'pro';
  return session?.profile.role === 'technician' ? 'pro' : 'driver';
}

/** Address of a page of the other app: absolute when that app has its own address. */
export function useAppHref() {
  const served = useServedApp();
  const { locale } = useI18n();
  return (app: AppKind, path: string) => {
    const base = app === 'pro' ? config.proUrl : config.siteUrl;
    return served === app || !config.proUrl || !base ? path : `${base}${withLocale(path, locale)}`; // the other address does not know the language chosen here
  };
}
