'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { UserRole } from '@onyx/core';
import { useServedApp } from './apps';
import { useBackend } from './backend';
import { openTeamSpace } from './team';

/** Only same-site paths, never `//evil.com` or absolute URLs (open-redirect guard). */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  return value;
}

/** Takes someone who has just signed in to where they were going, or to their own home. */
export function useEnter() {
  const router = useRouter();
  const backend = useBackend();
  const served = useServedApp();
  return useCallback(
    async (role: UserRole, next?: string | null) => {
      if (next) return router.replace(next);
      if (served === 'pro' || role === 'technician') return router.replace('/pro');
      const team = role === 'admin' && backend ? await openTeamSpace(backend) : null;
      router.replace(team ?? '/');
    },
    [router, backend, served],
  );
}
