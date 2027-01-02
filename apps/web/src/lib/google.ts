import { STORAGE_KEYS, readGoogleReturn, startGoogleSignIn, type GoogleAttempt, type GoogleReturn } from '@onyx/core';
import { config } from './config';
import { readJSON, safeStorage, writeJSON } from './storage';

/**
 * Leaves for Google, which sends the person back to /auth/google on this same address. False when
 * that isn't possible (no client ID, an address Google doesn't know, no storage): the caller then
 * goes through Supabase's address instead.
 */
export async function leaveForGoogle(next?: string): Promise<boolean> {
  const { origin } = window.location;
  const known = [config.siteUrl, config.proUrl].some((url) => url && new URL(url).origin === origin);
  if (!config.googleClientId || !known || !window.crypto?.subtle) return false;
  const { url, attempt } = await startGoogleSignIn({ clientId: config.googleClientId, redirectUri: `${origin}/auth/google`, next });
  writeJSON(STORAGE_KEYS.googleAttempt, attempt);
  if (readJSON<GoogleAttempt>(STORAGE_KEYS.googleAttempt)?.state !== attempt.state) return false;
  window.location.assign(url);
  return true;
}

let answer: GoogleReturn | null = null;

/** What Google answered. Read once per page load, then wiped from the address and the device. */
export function takeGoogleReturn(): GoogleReturn {
  if (!answer) {
    answer = readGoogleReturn(window.location.hash, readJSON<GoogleAttempt>(STORAGE_KEYS.googleAttempt));
    void safeStorage.removeItem(STORAGE_KEYS.googleAttempt);
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }
  return answer;
}
