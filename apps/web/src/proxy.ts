import { NextResponse, type NextRequest } from 'next/server';
import { isSnapshotBrowser } from '@onyx/core';
import { config as app, LOCALE_COOKIE } from './lib/config';
import { inSearch, isEnglishPath, LOCALE_HEADER, withLocale, withoutLocale } from './lib/locale-path';
import { appForHost } from './lib/served-app';
import { lightPage } from './server/light-page';
import { isTeamPass, TEAM_COOKIE, TEAM_HOME } from './server/team-pass';

const under = (path: string, bases: readonly string[]) => bases.some((b) => path === b || path.startsWith(`${b}/`));

/** A page of an address. Set piece by piece: glued together, "//elsewhere.com" would lead to another site. */
function at(base: string, path: string, search: string): URL {
  const url = new URL(base);
  url.pathname = path;
  url.search = search;
  return url;
}

/** Pages of the driver app that ONYX Pro replaces with its own. */
const PRO_VERSION: Record<string, string> = { '/': '/pro', '/app': '/pro/app', '/profile': '/pro/account', '/messages': '/pro/messages' };
/** Pages both apps serve. Everything else belongs to the driver app. */
const SHARED = ['/pro', '/auth', '/account', '/privacy', '/demo'] as const;

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (isEnglishPath(pathname)) return english(req, withoutLocale(pathname));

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
    if (own) return NextResponse.redirect(at(app.proUrl!, own, search));
    if (app.siteUrl) return NextResponse.redirect(at(app.siteUrl, pathname, search));
  }
  // Everything technicians do is on ONYX Pro's own address.
  const forTechnicians = under(pathname, ['/pro']) || (pathname === '/auth/sign-up' && req.nextUrl.searchParams.get('intent') === 'technician');
  if (forTechnicians && app.proUrl && appForHost(req.headers.get('host')) !== 'pro') return NextResponse.redirect(at(app.proUrl, pathname, search));
  const res = NextResponse.next();
  if (!inSearch(pathname)) res.headers.set('X-Robots-Tag', 'noindex');
  return res;
}

/** The English address of a public page. Any other page only takes the language with it. */
function english(req: NextRequest, path: string): Response {
  const { search } = req.nextUrl;
  const pro = appForHost(req.headers.get('host')) === 'pro';
  const remember = (res: NextResponse) => {
    if (req.cookies.get(LOCALE_COOKIE)?.value !== 'en') res.cookies.set(LOCALE_COOKIE, 'en', { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
    return res;
  };
  if (!inSearch(path)) return remember(NextResponse.redirect(at(req.url, path, search)));
  if (isSnapshotBrowser(req.headers.get('user-agent') ?? '') && path !== '/privacy') return lightPage(req, 'en');
  const forPro = under(path, ['/pro']);
  if (pro && !forPro && !under(path, SHARED)) {
    const own = PRO_VERSION[path];
    return NextResponse.redirect(own ? at(app.proUrl!, withLocale(own, 'en'), search) : at(app.siteUrl ?? req.url, withLocale(path, 'en'), search));
  }
  if (!pro && forPro && app.proUrl) return NextResponse.redirect(at(app.proUrl, withLocale(path, 'en'), search));
  const headers = new Headers(req.headers);
  headers.set(LOCALE_HEADER, 'en');
  return remember(NextResponse.rewrite(at(req.url, path, search), { request: { headers } }));
}

export const config = {
  // Pages only: not the API, not files.
  matcher: ['/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
