import { createHmac, timingSafeEqual } from 'node:crypto';

/*
 * The team space answers "page not found" to everyone except browsers holding this pass. It
 * is given at sign-in to members of the ONYX team only (see /api/v1/team/pass). It just opens
 * the door: every figure and action behind it is still checked by the database.
 */
export const TEAM_HOME = '/equipe';
export const TEAM_COOKIE = 'onyx-pass';
export const TEAM_PASS_DAYS = 30;

const secret = () => process.env.TEAM_PASS_SECRET || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NODE_ENV === 'production' ? null : 'onyx-development');

const sign = (expires: string, key: string) => createHmac('sha256', key).update(`onyx-team-pass:${expires}`).digest('base64url');

export function createTeamPass(now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const expires = String(now + TEAM_PASS_DAYS * 86_400_000);
  return `${expires}.${sign(expires, key)}`;
}

export function isTeamPass(value: string | undefined, now = Date.now()): boolean {
  const key = secret();
  const [expires, signature] = (value ?? '').split('.');
  if (!key || !expires || !signature || !(Number(expires) > now)) return false;
  const expected = Buffer.from(sign(expires, key));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
