import { NextResponse, type NextRequest } from 'next/server';
import { isSnapshotBrowser } from '@onyx/core';
import { config as app } from './lib/config';
import { appForHost } from './lib/served-app';
import { lightPage } from './server/light-page';
import { isTeamPass, TEAM_COOKIE, TEAM_HOME } from './server/team-pass';

const under = (path: string, bases: readonly string[]) => bases.some((b) => path === b || path.startsWith(`${b}/`));

/** Pages of the driver app that ONYX Pro replaces with its own. */
const PRO_VERSION: Record<string, string> = { '/': '/pro', '/app': '/pro/app', '/profile': '/pro/account', '/messages': '/pro/messages' };
/** Pages both apps serve. Everything else belongs to the driver app. */
const SHARED = ['/pro', '/auth', '/account', '/privacy', '/demo'] as const;

/** What search engines may show. Everything else is somebody's own page, or a step on the way to one. */
const IN_SEARCH = /^\/(|technicians(\/[^/]+)?|services(\/[^/]+)?|how-it-works|app|privacy|account\/delete|pro|pro\/app)$/;

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (isSnapshotBrowser(req.headers.get('user-agent') ?? '') && !under(pathname, [TEAM_HOME, '/privacy'])) return lightPage(req);

  if (under(pathname, [TEAM_HOME])) {
    if (appForHost(req.headers.get('host')) === 'pro' || !isTeamPass(req.cookies.get(TEAM_COOKIE)?.value)) {
      // Exactly what a page that never existed answers.
      return NextResponse.rewrite(new URL('/introuvable', req.url), { headers: { 'X-Robots-Tag': 'noindex' } });
    }
    const res = NextResponse.next();
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    // Tells the service worker not to keep a copy on the device.
    res.headers.set('X-Onyx-Private', '1');
    return res;
  }

  if (appForHost(req.headers.get('host')) === 'pro' && !under(pathname, SHARED)) {
    const own = PRO_VERSION[pathname];
    if (own) return NextResponse.redirect(new URL(`${own}${search}`, app.proUrl!));
    if (app.siteUrl) return NextResponse.redirect(new URL(`${pathname}${search}`, app.siteUrl));
  }
  // Everything technicians do is on ONYX Pro's own address.
  const forTechnicians = under(pathname, ['/pro']) || (pathname === '/auth/sign-up' && req.nextUrl.searchParams.get('intent') === 'technician');
  if (forTechnicians && app.proUrl && appForHost(req.headers.get('host')) !== 'pro') return NextResponse.redirect(new URL(`${pathname}${search}`, app.proUrl));
  const res = NextResponse.next();
  if (!IN_SEARCH.test(pathname)) res.headers.set('X-Robots-Tag', 'noindex');
  return res;
}

export const config = {
  // Pages only: not the API, not files.
  matcher: ['/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
