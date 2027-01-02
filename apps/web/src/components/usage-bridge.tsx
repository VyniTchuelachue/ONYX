'use client';

import { useEffect } from 'react';
import { STORAGE_KEYS, doualaDate } from '@onyx/core';
import { useServedApp } from '@/lib/apps';
import { useBackend } from '@/lib/backend';
import { config, isDemo } from '@/lib/config';
import { useOnHomeScreen } from '@/lib/install-prompt';
import { usePathname } from '@/lib/pathname';
import { useSession } from '@/lib/session';
import { readJSON, writeJSON } from '@/lib/storage';

/**
 * Tells the dashboard that someone used the app today, and that this device installed it: once
 * each, never what they did. A failed call is simply tried again next time the app opens.
 */
export function UsageBridge() {
  const backend = useBackend();
  const served = useServedApp();
  const pathname = usePathname();
  const { session } = useSession();
  const installed = useOnHomeScreen();
  const userId = session?.userId ?? null;
  const app = served === 'pro' || (!config.proUrl && pathname.startsWith('/pro')) ? 'pro' : 'driver';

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
