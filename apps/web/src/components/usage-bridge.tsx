'use client';

import { useEffect } from 'react';
import { STORAGE_KEYS, doualaDate, visitPage, visitSource } from '@onyx/core';
import { useServedApp } from '@/lib/apps';
import { useBackend } from '@/lib/backend';
import { config, isDemo } from '@/lib/config';
import { useOnHomeScreen } from '@/lib/install-prompt';
import { usePathname } from '@/lib/pathname';
import { useSession } from '@/lib/session';
import { readJSON, writeJSON } from '@/lib/storage';

/** How this page load began. Read at once: the address changes as people move around. */
const ARRIVAL =
  typeof window === 'undefined'
    ? 'direct'
    : visitSource({
        referrer: document.referrer,
        search: window.location.search,
        homeScreen: window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
        userAgent: navigator.userAgent,
        host: window.location.hostname,
      });

/** This device's random number, or null in a browser that keeps nothing: it would be a new visitor on every page. */
function thisVisitor(): string | null {
  const known = readJSON<string>(STORAGE_KEYS.visitor);
  if (known) return known;
  const fresh = crypto.randomUUID();
  writeJSON(STORAGE_KEYS.visitor, fresh);
  return readJSON<string>(STORAGE_KEYS.visitor) === fresh ? fresh : null;
}

/**
 * What the team's dashboard counts: visitors and pages opened (a random number per device, tied to nobody), people who used
 * the app today while signed in, and devices that installed it. Never who read what. A failed call
 * is simply tried again next time the app opens.
 */
export function UsageBridge() {
  const backend = useBackend();
  const served = useServedApp();
  const pathname = usePathname();
  const { status, session } = useSession();
  const installed = useOnHomeScreen();
  const userId = session?.userId ?? null;
  const app = served === 'pro' || (!config.proUrl && pathname.startsWith('/pro')) ? 'pro' : 'driver';

  // The team's own visits would drown everyone else's.
  const counted = !isDemo && status !== 'loading' && session?.profile.role !== 'admin' && (!pathname.startsWith('/auth/') || pathname === '/auth/sign-up');
  useEffect(() => {
    if (!counted || navigator.webdriver) return;
    const view = { app, visitor: thisVisitor(), source: ARRIVAL, page: visitPage(pathname) };
    void fetch('/api/v1/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(view), keepalive: true }).catch(() => {});
  }, [counted, app, pathname]);

  useEffect(() => {
    if (isDemo || !backend || !userId) return;
    const count = () => {
      if (document.visibilityState !== 'visible') return;
      const visit = `${userId}:${app}:${doualaDate(new Date())}`;
      if (readJSON<string>(STORAGE_KEYS.visit) === visit) return;
      backend.usage.visit(app).then(
        () => writeJSON(STORAGE_KEYS.visit, visit),
        () => {},
      );
    };
    count();
    // An app left open overnight counts again the next day.
    document.addEventListener('visibilitychange', count);
    return () => document.removeEventListener('visibilitychange', count);
  }, [backend, userId, app]);

  useEffect(() => {
    if (isDemo || !backend || !installed) return;
    const known = readJSON<{ device: string; counted: string[] }>(STORAGE_KEYS.install) ?? { device: crypto.randomUUID(), counted: [] };
    if (known.counted.includes(app)) return;
    // Kept before the call, so that a second try is not taken for another device.
    writeJSON(STORAGE_KEYS.install, known);
    backend.usage.installed(app, known.device).then(
      () => writeJSON(STORAGE_KEYS.install, { ...known, counted: [...known.counted, app] }),
      () => {},
    );
  }, [backend, installed, app]);

  return null;
}
