import type { Locale } from '@onyx/core';

/*
 * Each public page has two addresses: /technicians in French, /en/technicians in English, so
 * that search engines can offer both. The proxy serves the same page behind them. Everywhere
 * else the language is a preference (a cookie), not part of the address.
 */
const PREFIX = '/en';

/** Set by the proxy: this address is the English one. */
export const LOCALE_HEADER = 'x-onyx-locale';

/** What search engines may show. Everything else is somebody's own page, or a step on the way to one. */
export const inSearch = (path: string) => /^\/(|technicians(\/[^/]+)?|services(\/[^/]+)?|how-it-works|app|privacy|account\/delete|pro|pro\/app)$/.test(path);

export const isEnglishPath = (path: string) => path === PREFIX || path.startsWith(`${PREFIX}/`);
export const withoutLocale = (path: string) => (isEnglishPath(path) ? path.slice(PREFIX.length) || '/' : path);
export const withLocale = (path: string, locale: Locale) => (locale === 'en' ? `${PREFIX}${path === '/' ? '' : path}` : path);
