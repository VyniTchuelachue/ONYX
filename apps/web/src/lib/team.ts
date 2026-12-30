import { useSyncExternalStore } from 'react';
import type { OnyxBackend } from '@onyx/core/backend';

/*
 * The way into the ONYX team's space. Its address is not written anywhere in the public
 * site: the server gives it, with a pass for this browser, once it has checked that the
 * signed-in account belongs to the team.
 */
let home: string | null = null;
const listeners = new Set<() => void>();
const set = (next: string | null) => {
  home = next;
  listeners.forEach((l) => l());
};

/** Asks for the pass. Returns where the team works, or null for everyone else. */
export async function openTeamSpace(backend: OnyxBackend): Promise<string | null> {
  try {
    const token = await backend.auth.getAccessToken();
    const res = await fetch('/api/v1/team/pass', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} });
    set(res.ok ? ((await res.json()) as { home: string }).home : null);
  } catch {
    // Offline: keep what is known; the pass lasts for weeks.
  }
  return home;
}

export async function closeTeamSpace(): Promise<void> {
  if (!home) return;
  set(null);
  await fetch('/api/v1/team/pass', { method: 'DELETE' }).catch(() => {});
}

export function useTeamHome(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => home,
    () => null,
  );
}
