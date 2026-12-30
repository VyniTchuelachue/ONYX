/**
 * What a browser can do with ONYX, read from its user agent. Only for what cannot be
 * detected otherwise: which browser to suggest, and pages that never run in the phone.
 */

/** Opera Mini's data saving: pages run on Opera's servers, in an engine from 2012, and arrive as a picture of the page. */
export const isSnapshotBrowser = (ua: string): boolean => /Opera Mini\//.test(ua) && !/AppleWebKit/.test(ua);

/** Android browsers other than Chrome, and pages opened inside Facebook, WhatsApp, TikTok and the like. */
const NOT_CHROME =
  /OPR\/|Opera|SamsungBrowser|EdgA\/|UCBrowser|UCWEB|Firefox|YaBrowser|DuckDuckGo|MiuiBrowser|PHX\/|HuaweiBrowser|VivoBrowser|HeyTapBrowser|QQBrowser|Phoenix|; wv\)|FBAN|FBAV|FB_IAB|Instagram|WhatsApp|musical_ly|BytedanceWebview|Line\//i;
export const isOtherAndroidBrowser = (ua: string): boolean => /Android/.test(ua) && (NOT_CHROME.test(ua) || !/Chrome\/\d/.test(ua));

/** iPhone browsers other than Safari. */
export const isOtherIosBrowser = (ua: string): boolean => /iPhone|iPad|iPod/.test(ua) && (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|Opera|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|WhatsApp|musical_ly/i.test(ua) || !/Safari\//.test(ua));

/** Opens an address in Chrome on Android, or Chrome's page on Google Play without it. */
export function chromeLink(address: string): string {
  const { host, pathname, search, protocol } = new URL(address);
  const store = encodeURIComponent('https://play.google.com/store/apps/details?id=com.android.chrome');
  return `intent://${host}${pathname}${search}#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${store};end`;
}
