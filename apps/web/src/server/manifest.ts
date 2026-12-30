import type { MetadataRoute } from 'next';
import type { AppKind } from '@/lib/apps';

/** Changes with the drawing: phones and browsers keep an icon for as long as its address stays the same. */
export const ICON_VERSION = '?v=2';

/** One file per screen density (see scripts/generate-icons.mjs): the phone never has to resize them. */
const PLAIN = [96, 144, 192, 384, 512, 1024];
const CUT_OUT = [125, 166, 218, 228, 249, 291, 332, 384, 512, 1024];
const list = (name: string, sizes: number[], purpose: 'any' | 'maskable') =>
  sizes.map((s) => ({ src: `/icons/${name}-${s}.png${ICON_VERSION}`, sizes: `${s}x${s}`, type: 'image/png', purpose }));

/** What phones read to install each app. */
export function appManifest(app: AppKind, scope: '/' | '/pro' = '/'): MetadataRoute.Manifest {
  const pro = app === 'pro';
  const icon = pro ? 'pro' : 'icon';
  const maskable = pro ? 'pro-maskable' : 'maskable';
  return {
    name: pro ? 'ONYX Pro, pour les techniciens' : 'ONYX, mécaniciens à Douala',
    short_name: pro ? 'ONYX Pro' : 'ONYX',
    description: pro
      ? 'Trouvez des clients près de votre atelier, envoyez vos prix et suivez vos interventions.'
      : 'Trouvez un mécanicien vérifié, comparez les prix et faites-vous dépanner à Douala.',
    id: pro ? '/pro' : '/',
    start_url: pro ? '/pro' : '/',
    scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    lang: 'fr',
    categories: pro ? ['business', 'productivity'] : ['travel', 'utilities', 'business'],
    icons: [...list(icon, PLAIN, 'any'), ...list(maskable, CUT_OUT, 'maskable')],
    shortcuts: pro
      ? [
          { name: 'Trouver du travail', short_name: 'Travaux', url: '/pro' },
          { name: 'Mes interventions', short_name: 'Interventions', url: '/pro/jobs' },
          { name: 'Messages', short_name: 'Messages', url: '/pro/messages' },
        ]
      : [
          { name: 'Dépannage urgent', short_name: 'SOS', url: '/request/new' },
          { name: 'Trouver un mécanicien', short_name: 'Trouver', url: '/technicians' },
          { name: 'Publier un travail', short_name: 'Publier', url: '/jobs/new' },
          { name: 'Hors ligne', short_name: 'Hors ligne', url: '/offline' },
        ],
  };
}
