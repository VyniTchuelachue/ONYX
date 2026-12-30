'use client';

import { useSyncExternalStore } from 'react';
import { useAppForVisitor, useAppHref, useServedApp, type AppKind } from './apps';
import { isOtherAndroidBrowser, isOtherIosBrowser } from '@onyx/core';
import { createPersistentStore } from './external-store';
import { useInstallPrompt } from './install-prompt';

/*
 * ONYX suggests its app regularly without nagging: a bar at the top that comes back some
 * days after being closed, and one invitation at moments when the app would have helped
 * (work agreed, job posted, work finished).
 */
const DAY = 24 * 60 * 60 * 1000;
const BAR_PAUSE = 4 * DAY;
const NUDGE_PAUSE = 3 * DAY;

const store = createPersistentStore<{ barClosedAt: number; nudgedAt: number }>('onyx.install.v1', { barClosedAt: 0, nudgedAt: 0 });

export type Device = 'ios' | 'android' | 'computer';

const noSubscription = () => () => {};
function readDevice(): Device {
  const ua = navigator.userAgent;
  // iPadOS presents itself as a Mac with a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : 'computer';
}

/** Browsers that cannot install: the way is through Chrome on Android, Safari on iPhone. */
function readElsewhere(): 'chrome' | 'safari' | null {
  const ua = navigator.userAgent;
  return isOtherAndroidBrowser(ua) ? 'chrome' : isOtherIosBrowser(ua) ? 'safari' : null;
}

const readBarDue = () => Date.now() - store.get().barClosedAt > BAR_PAUSE;

/** Installing ONYX, or ONYX Pro for technicians. `app` settles which one where the page already says it. */
export function useInstall(only?: AppKind) {
  const served = useServedApp();
  const suggested = useAppForVisitor();
  const app = only ?? suggested;
  // A browser can only install the app of the address it is on.
  const here = app === served;
  const href = useAppHref()(app, app === 'pro' ? '/pro/app' : '/app');
  const prompt = useInstallPrompt();
  const device = useSyncExternalStore<Device | null>(noSubscription, readDevice, () => null);
  const elsewhere = useSyncExternalStore(noSubscription, readElsewhere, () => null);
  const barDue = useSyncExternalStore((l) => store.subscribe(l), readBarDue, () => false);
  const standalone = useSyncExternalStore(noSubscription, () => 'standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true, () => false);
  const installed = here && (prompt.installed || standalone);
  return {
    app,
    /** The page that installs this app. */
    href,
    device,
    installed,
    canInstall: here && prompt.canInstall,
    /** Set when this browser cannot install the app itself. Samsung Internet or Opera can, and then say so. */
    elsewhere: here && prompt.canInstall ? null : elsewhere,
    install: prompt.install,
    showBar: device !== null && !installed && barDue,
    closeBar: () => store.update((s) => ({ ...s, barClosedAt: Date.now() })),
  };
}

const nudgeListeners = new Set<() => void>();
export function onInstallNudge(listener: () => void) {
  nudgeListeners.add(listener);
  return () => {
    nudgeListeners.delete(listener);
  };
}

/** Suggest the app after something worth following. At most once every few days. */
export function nudgeInstall(delayMs = 6000) {
  const now = Date.now();
  if (now - store.get().nudgedAt < NUDGE_PAUSE) return;
  store.update((s) => ({ ...s, nudgedAt: now }));
  setTimeout(() => nudgeListeners.forEach((l) => l()), delayMs);
}
