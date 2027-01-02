import 'server-only';
import { config } from '@/lib/config';

export const bearer = (req: Request) => /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1] ?? null;

/** Is the holder of this access token in the ONYX team? The database answers. */
export async function isTeamMember(token: string): Promise<boolean> {
  const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/my_team_level`, {
    method: 'POST',
    headers: { apikey: config.supabaseKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  return res.ok && typeof (await res.json()) === 'string';
}
