import { VISIT_PAGES, VISIT_SOURCES } from '@onyx/core';
import { config } from '@/lib/config';
import { clientKey, rateLimit } from '@/server/rate-limit';

export const runtime = 'nodejs';

const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const ROBOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|monitor|curl|wget|python|node/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isOne = (list: readonly string[], value: unknown): value is string => typeof value === 'string' && list.includes(value);
const done = () => new Response(null, { status: 204 });

/**
 * POST /api/v1/visit — counts one page opened on ONYX or ONYX Pro.
 * Body: { app, visitor, source, page }: the site, this device's random number (or null), how it
 * arrived and the family of the page. The address is used for the limit below, in memory, then forgotten.
 */
export async function POST(req: Request) {
  const agent = req.headers.get('user-agent') ?? '';
  if (config.mode !== 'supabase' || !secretKey || !agent || ROBOTS.test(agent)) return done();
  // Many people share one address on mobile networks: generous, but not endless.
  if (!rateLimit(`visit:${clientKey(req)}`, 240, 60_000).ok) return done();

  let body: { app?: unknown; visitor?: unknown; source?: unknown; page?: unknown } | null;
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  const visitor = body?.visitor ?? null;
  const valid = isOne(['driver', 'pro'], body?.app) && isOne(VISIT_SOURCES, body?.source) && isOne(VISIT_PAGES, body?.page) && (visitor === null || (typeof visitor === 'string' && UUID.test(visitor)));
  if (!valid) return Response.json({ error: 'validation' }, { status: 400 });

  try {
    const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/record_view`, {
      method: 'POST',
      headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_app: body!.app, p_visitor: visitor, p_source: body!.source, p_page: body!.page }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('[visit] not counted:', res.status, (await res.text()).slice(0, 200));
  } catch (e) {
    console.error('[visit] not counted:', e);
  }
  return done();
}
