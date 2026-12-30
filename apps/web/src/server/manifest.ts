import type { MetadataRoute } from 'next';
import type { AppKind } from '@/lib/apps';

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
    icons: [
      { src: `/icons/${icon}-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `/icons/${icon}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `/icons/${icon}-1024.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' },
      { src: `/icons/${maskable}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: `/icons/${maskable}-1024.png`, sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
    ],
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
