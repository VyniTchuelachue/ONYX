import { demoTeam, isDemo } from '@/lib/config';
import { searchTraffic } from '@/server/search-console';
import { bearer, isTeamMember } from '@/server/team-member';

export const runtime = 'nodejs';

/** GET /api/v1/team/search — Google Search figures, for the ONYX team only. */
export async function GET(req: Request) {
  const token = bearer(req);
  const allowed = isDemo ? demoTeam : !!token && (await isTeamMember(token).catch(() => false));
  if (!allowed) return new Response(null, { status: 404 });
  try {
    const value = await searchTraffic(req.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN ?? null);
    return Response.json(value, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[search-console]', e instanceof Error ? e.message : e);
    return Response.json({ error: 'unavailable' }, { status: 502 });
  }
}
