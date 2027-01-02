'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { Toaster } from 'sonner';
import { isBackendError } from '@onyx/core/backend';
import type { Locale } from '@onyx/core';
import { I18nProvider } from '@/lib/i18n';
import { ServedAppProvider, type AppKind } from '@/lib/apps';
import { BackendProvider } from '@/lib/backend';
import { SessionProvider } from '@/lib/session';
import { LocationProvider } from '@/lib/location';
import { AlertsBridge } from '@/components/alerts/alerts-bridge';
import { UsageBridge } from '@/components/usage-bridge';
// Registers the "add to home screen" listener early, before the event fires.
import '@/lib/install-prompt';

function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      /* the app works without it; offline support is a bonus */
    });
  }, []);
  return null;
}

export function Providers({ initialLocale, app, children }: { initialLocale: Locale; app: AppKind; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            // Retry network hiccups (common on mobile data), never permission or validation errors.
            retry: (count, error) => (isBackendError(error) && error.code !== 'network' ? false : count < 2),
          },
          mutations: { retry: false },
        },
      }),
  );

  return (
    <ServedAppProvider app={app}>
    <I18nProvider initialLocale={initialLocale}>
      <QueryClientProvider client={queryClient}>
        <BackendProvider>
          <SessionProvider>
            <LocationProvider>
              <MotionConfig reducedMotion="user">
                <LazyMotion features={domAnimation} strict>
                  {children}
                </LazyMotion>
              </MotionConfig>
              <Toaster
                position="top-center"
                theme="light"
                offset={16}
                mobileOffset={{ top: 'calc(12px + env(safe-area-inset-top))' }}
                toastOptions={{
                  classNames: {
                    toast: '!bg-white !border !border-line !text-ink !rounded-xl !font-sans !shadow-2xl',
                    description: '!text-ink-2',
                    success: '[&_[data-icon]]:!text-ok',
                    error: '[&_[data-icon]]:!text-danger-soft',
                  },
                }}
              />
              <ServiceWorkerRegistration />
              <AlertsBridge />
              <UsageBridge />
            </LocationProvider>
          </SessionProvider>
        </BackendProvider>
      </QueryClientProvider>
    </I18nProvider>
    </ServedAppProvider>
  );
}
