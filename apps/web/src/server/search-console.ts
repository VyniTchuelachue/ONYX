import 'server-only';
import type { SearchTraffic } from '@/lib/search-traffic';

/*
 * What people searched on Google before reaching ONYX, read from Google Search Console.
 *
 * No key is stored anywhere. Vercel signs a short-lived token saying "this is ONYX in production";
 * Google trusts that token (Workload Identity Federation) and lets it act, for a few minutes, as an
 * account that can only read this one Search Console property.
 */
const PROVIDER = process.env.GOOGLE_SEARCH_PROVIDER ?? ''; // projects/<number>/locations/global/workloadIdentityPools/<pool>/providers/<provider>
const ACCOUNT = process.env.GOOGLE_SEARCH_ACCOUNT ?? ''; // <name>@<project>.iam.gserviceaccount.com
const PROPERTY = process.env.GOOGLE_SEARCH_PROPERTY || 'sc-domain:onyxrepair.online';
const SITES = { driver: '^https://(www\\.)?onyxrepair\\.online/', pro: '^https://pro\\.onyxrepair\\.online/' } as const;

const DAY = 86_400_000;
const FRESH_MS = 60 * 60_000;
/** Google knows who is asking, but that account was not (or not yet) added to the Search Console property. */
class NoAccess extends Error {}

let kept: { at: number; value: SearchTraffic } | null = null;

async function call<T>(what: string, url: string, token: string | null, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detail = `${what}: ${res.status} ${(await res.text()).slice(0, 300)}`;
    throw res.status === 403 && /sufficient permission for site/.test(detail) ? new NoAccess(detail) : new Error(detail);
  }
  return (await res.json()) as T;
}

/** Vercel's token → Google's → the reader account's. */
async function accessToken(vercelToken: string): Promise<string> {
  const federated = await call<{ access_token: string }>('token exchange', 'https://sts.googleapis.com/v1/token', null, {
    grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
    audience: `//iam.googleapis.com/${PROVIDER}`,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
    subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
    subjectToken: vercelToken,
  });
  const reader = await call<{ accessToken: string }>(
    'reader account',
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(ACCOUNT)}:generateAccessToken`,
    federated.access_token,
    { scope: ['https://www.googleapis.com/auth/webmasters.readonly'], lifetime: '600s' },
  );
  return reader.accessToken;
}

interface Row {
  keys?: string[];
  clicks: number;
  impressions: number;
}

export async function searchTraffic(vercelToken: string | null, now = Date.now()): Promise<SearchTraffic> {
  if (!PROVIDER || !ACCOUNT || !vercelToken) return { connected: false };
  if (kept && now - kept.at < FRESH_MS) return kept.value;

  const token = await accessToken(vercelToken);
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const range = { startDate: date(now - 28 * DAY), endDate: date(now) };
  const query = async (extra: object) =>
    (await call<{ rows?: Row[] }>('search console', `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPERTY)}/searchAnalytics/query`, token, { ...range, ...extra })).rows ?? [];
  const site = async (expression: string) => {
    const [row] = await query({ dimensionFilterGroups: [{ filters: [{ dimension: 'page', operator: 'includingRegex', expression }] }] });
    return { clicks: row?.clicks ?? 0, impressions: row?.impressions ?? 0 };
  };
  let figures;
  try {
    figures = await Promise.all([site(SITES.driver), site(SITES.pro), query({ dimensions: ['query'], rowLimit: 8 })]);
  } catch (e) {
    if (!(e instanceof NoAccess)) throw e;
    console.warn('[search-console] add this account to the property, as a restricted user:', ACCOUNT);
    return { connected: false };
  }
  const [driver, pro, queries] = figures;
  const value: SearchTraffic = { connected: true, driver, pro, queries: queries.map((r) => ({ text: r.keys?.[0] ?? '', clicks: r.clicks, impressions: r.impressions })) };
  kept = { at: now, value };
  return value;
}
