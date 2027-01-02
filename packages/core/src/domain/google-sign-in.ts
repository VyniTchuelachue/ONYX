/*
 * "Continue with Google" straight from ONYX's own address (OpenID Connect, ID token only), so
 * Google's screen names ONYX and not the database's address. Google sends the person back with
 * a signed ID token in the part of the address after "#", which Supabase then checks.
 */

/** What this device remembers between leaving for Google and coming back. */
export interface GoogleAttempt {
  /** Comes back unchanged: proves the answer belongs to this attempt. */
  state: string;
  /** Google signs its SHA-256 into the token, and Supabase compares them: a token works for one attempt only. */
  nonce: string;
  /** Where the person was going. */
  next: string | null;
  startedAt: number;
}

export type GoogleReturn = { kind: 'token'; token: string; nonce: string; next: string | null } | { kind: 'cancelled'; next: string | null } | { kind: 'failed'; detail: string };

/** Long enough to type a password and a phone code. */
const ATTEMPT_MS = 30 * 60_000;

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export async function startGoogleSignIn(opts: {
  clientId: string;
  /** Must be listed, letter for letter, in the Google Cloud console. */
  redirectUri: string;
  next?: string | null;
  now?: number;
}): Promise<{ url: string; attempt: GoogleAttempt }> {
  const attempt: GoogleAttempt = { state: secret(), nonce: secret(), next: opts.next ?? null, startedAt: opts.now ?? Date.now() };
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(attempt.nonce));
  const query = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    // Shared phones are common: always let people pick the right Google account.
    prompt: 'select_account',
    state: attempt.state,
    nonce: hex(new Uint8Array(digest)),
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${query}`, attempt };
}

/** Reads the address Google sent the person back to (`hash`: everything from "#"). */
export function readGoogleReturn(hash: string, attempt: GoogleAttempt | null, now = Date.now()): GoogleReturn {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const state = params.get('state');
  if (!attempt || !state || state !== attempt.state) return { kind: 'failed', detail: 'state_mismatch' };
  if (now - attempt.startedAt > ATTEMPT_MS) return { kind: 'failed', detail: 'attempt_expired' };
  const error = params.get('error');
  if (error === 'access_denied') return { kind: 'cancelled', next: attempt.next };
  const token = params.get('id_token');
  if (error || !token) return { kind: 'failed', detail: error ?? 'no_token' };
  return { kind: 'token', token, nonce: attempt.nonce, next: attempt.next };
}
