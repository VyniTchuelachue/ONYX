import { cookies } from 'next/headers';
import { demoTeam, isDemo } from '@/lib/config';
import { bearer, isTeamMember } from '@/server/team-member';
import { createTeamPass, TEAM_COOKIE, TEAM_HOME, TEAM_PASS_DAYS } from '@/server/team-pass';

export const runtime = 'nodejs';

const notFound = () => new Response(null, { status: 404 });

/** Opens the team space on this browser, for team members only. */
export async function POST(req: Request) {
  const token = bearer(req);
  const allowed = isDemo ? demoTeam : !!token && (await isTeamMember(token).catch(() => false));
  const pass = allowed ? createTeamPass() : null;
  if (!pass) return notFound();
  (await cookies()).set(TEAM_COOKIE, pass, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: TEAM_PASS_DAYS * 86_400,
  });
  return Response.json({ home: TEAM_HOME }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Closes it again, at sign-out. */
export async function DELETE() {
  (await cookies()).delete(TEAM_COOKIE);
  return new Response(null, { status: 204 });
}
