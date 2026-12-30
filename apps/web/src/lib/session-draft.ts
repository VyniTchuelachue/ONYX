'use client';

import { useCallback, useState } from 'react';
import { readSession, writeSession } from './storage';

/** A form kept for this tab, so signing in halfway doesn't lose what was typed. Client-only. */
export function useSessionDraft<T extends object>(key: string, initial: T) {
  const [draft, setDraft] = useState<T>(() => ({ ...initial, ...readSession<T>(key) }));
  const update = useCallback(
    (patch: Partial<T>) =>
      setDraft((current) => {
        const next = { ...current, ...patch };
        writeSession(key, next);
        return next;
      }),
    [key],
  );
  return [draft, update, useCallback(() => writeSession(key, null), [key])] as const;
}
