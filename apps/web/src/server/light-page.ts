import { DEFAULT_LOCALE, LOCALES, chromeLink, createTranslator, type Locale } from '@onyx/core';
import type { NextRequest } from 'next/server';
import { LOCALE_COOKIE } from '@/lib/config';

const isLocale = (v: string | undefined): v is Locale => (LOCALES as readonly string[]).includes(v ?? '');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * What Opera Mini gets while its data saving runs pages on Opera's servers: ONYX cannot
 * work there, so a plain page says why and how to go on. No script, no modern CSS.
 */
export function lightPage(req: NextRequest, forced?: Locale): Response {
  const saved = req.cookies.get(LOCALE_COOKIE)?.value;
  const wanted = (req.headers.get('accept-language') ?? '').split(',').map((p) => p.trim().slice(0, 2).toLowerCase());
  const locale = forced ?? (isLocale(saved) ? saved : (wanted.find(isLocale) ?? DEFAULT_LOCALE));
  const { t, ta } = createTranslator(locale);
  const local = /^(localhost|127\.|\[::1\]|[a-z]+\.localhost)/.test(req.headers.get('host') ?? '');
  const address = `${local ? 'http' : 'https'}://${req.headers.get('host')}${req.nextUrl.pathname}`;
  const android = /Android/.test(req.headers.get('user-agent') ?? '');
  const k = (key: string) => esc(t(`install.oldBrowser.${key}` as 'install.oldBrowser.title'));
  const html = `<!DOCTYPE html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>ONYX</title></head>
<body style="margin:0;background:#ffffff;color:#16201c;font-family:sans-serif;font-size:17px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:20px 18px 40px">
<p style="margin:0 0 24px;font-size:26px;font-weight:bold;color:#007a5a">onyx</p>
<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2">${k('saverTitle')}</h1>
<p style="margin:0 0 26px">${k('saverBody')}</p>
<h2 style="margin:0 0 10px;font-size:20px">${k('chromeWay')}</h2>
${android ? `<p style="margin:0 0 14px"><a href="${esc(chromeLink(address))}" style="display:block;padding:15px;background:#007a5a;color:#ffffff;text-align:center;font-weight:bold;text-decoration:none">${esc(t('install.elsewhere.cta'))}</a></p>` : ''}
<p style="margin:0 0 6px">${k('chromeHelp')}</p>
<p style="margin:0 0 28px;padding:12px;background:#f3f5f4;font-weight:bold">${esc(address.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</p>
<h2 style="margin:0 0 10px;font-size:20px">${k('miniWay')}</h2>
<ol style="margin:0;padding-left:22px">${ta('install.oldBrowser.miniSteps').map((s) => `<li style="margin-bottom:8px">${esc(s)}</li>`).join('')}</ol>
</div></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'User-Agent' } });
}
