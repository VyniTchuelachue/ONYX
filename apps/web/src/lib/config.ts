/**
 * Public runtime configuration. `NEXT_PUBLIC_*` values are inlined at build time.
 * Without Supabase credentials the app runs entirely on the on-device demo backend.
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const forceDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export const config = {
  supabaseUrl,
  supabaseKey,
  mode: (!forceDemo && supabaseUrl && supabaseKey ? 'supabase' : 'demo') as 'supabase' | 'demo',
  /** Public address for link previews. Unset on Vercel, Next.js uses the deployment's own address. */
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || null,
  /** Address of ONYX Pro, the technicians' app. Unset, their pages stay under /pro on the main address. */
  proUrl: process.env.NEXT_PUBLIC_PRO_URL || null,
  /**
   * Where links in emails and the Google sign-in return to. On Vercel this is the production
   * domain: deployment-specific addresses ask visitors to log in to Vercel.
   */
  authSiteUrl:
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : null),
  /**
   * Google client of the "Continue with Google" button. Set, Google sends people straight back to
   * ONYX's own address (/auth/google) and its screen names ONYX. Unset, the sign-in goes through
   * Supabase's address. Not a secret.
   */
  googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || null,
  /** Where people can write about their data or their account (privacy policy, account deletion). */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null,
  /** Web Push public key (VAPID). Alerts stay off until it is set. */
  pushPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '',
  map: {
    // OpenStreetMap's own tiles: free, no key, fine for development and light use. For
    // production traffic, point this at a keyed provider (MapTiler, Stadia…) per OSM's policy.
    tileUrl: process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
} as const;

export const isDemo = config.mode === 'demo';
/** The demo offers the ONYX team's account only to people working on ONYX, never on a deployed site. */
export const demoTeam = isDemo && (process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO_TEAM === 'true');
export const LOCALE_COOKIE = 'onyx-locale';
