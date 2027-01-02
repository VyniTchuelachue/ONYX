/*
 * What the team's dashboard says about website traffic: where visitors come from and which pages
 * they open. Only these words ever reach the server, never an address or what someone typed.
 */
export const VISIT_SOURCES = ['google', 'search', 'facebook', 'instagram', 'whatsapp', 'tiktok', 'app', 'onyx', 'other', 'direct'] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

export const VISIT_PAGES = [
  'home',
  'technicians',
  'services',
  'assistant',
  'howItWorks',
  'jobs',
  'request',
  'messages',
  'install',
  'signUp',
  'profile',
  'onboarding',
  'proposals',
  'privacy',
  'other',
] as const;
export type VisitPage = (typeof VISIT_PAGES)[number];

const BY_HOST: [RegExp, VisitSource][] = [
  // google.com, google.cm, google.co.uk, google.com.ng: never google.something-else.com.
  [/(^|\.)google\.(com|[a-z]{2}|com?\.[a-z]{2})$|googlequicksearchbox/, 'google'],
  [/(^|\.)(bing|duckduckgo|ecosia|qwant|yahoo|yandex)\.(com|org|[a-z]{2})$/, 'search'],
  [/(^|\.)(facebook|fb|messenger)\.(com|me)$|com\.facebook\./, 'facebook'],
  [/(^|\.)instagram\.com$|com\.instagram\./, 'instagram'],
  [/(^|\.)(whatsapp\.com|wa\.me)$|com\.whatsapp/, 'whatsapp'],
  [/(^|\.)tiktok\.com$|com\.zhiliaoapp\./, 'tiktok'],
  [/(^|\.)onyxrepair\.online$/, 'onyx'],
];

/**
 * How someone arrived. `referrer` is the page they came from, which many apps hide (WhatsApp nearly
 * always does): a link shared with ?utm_source=whatsapp says it anyway.
 */
export function visitSource(from: { referrer: string; search: string; homeScreen: boolean; userAgent: string; host: string }): VisitSource {
  if (from.homeScreen) return 'app';
  const tag = new URLSearchParams(from.search).get('utm_source')?.toLowerCase();
  if (tag) return (VISIT_SOURCES as readonly string[]).includes(tag) ? (tag as VisitSource) : 'other';
  if (/Instagram/.test(from.userAgent)) return 'instagram';
  if (/FBAN|FBAV/.test(from.userAgent)) return 'facebook';
  let host: string;
  try {
    host = new URL(from.referrer).hostname.toLowerCase();
  } catch {
    return 'direct';
  }
  // A page of the same site: a reload, or a new day on a page left open.
  if (!host || host === from.host) return 'direct';
  return BY_HOST.find(([pattern]) => pattern.test(host))?.[1] ?? 'other';
}

const BY_PATH: [RegExp, VisitPage][] = [
  [/^\/(pro)?$/, 'home'],
  [/^\/technicians/, 'technicians'],
  [/^\/(pro\/)?services/, 'services'],
  [/^\/assistant/, 'assistant'],
  [/^\/how-it-works/, 'howItWorks'],
  [/^\/(pro\/)?(jobs|work)/, 'jobs'],
  [/^\/requests?(\/|$)/, 'request'],
  [/^\/(pro\/)?messages/, 'messages'],
  [/^\/(pro\/)?app$/, 'install'],
  [/^\/auth\/sign-up/, 'signUp'],
  [/^\/(profile|account|pro\/account|pro\/profile)/, 'profile'],
  [/^\/pro\/onboarding/, 'onboarding'],
  [/^\/pro\/proposals/, 'proposals'],
  [/^\/privacy/, 'privacy'],
];

/** The page's family: /technicians/42 is "technicians". The address itself is not kept. */
export const visitPage = (path: string): VisitPage => BY_PATH.find(([pattern]) => pattern.test(path))?.[1] ?? 'other';
