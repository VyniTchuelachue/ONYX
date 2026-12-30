import type { Metadata } from 'next';
import type { AppKind } from '@/lib/apps';
import { ICON_VERSION } from './manifest';

/** The name and icons a phone or a browser tab gives each app. */
export function appIdentity(app: AppKind): Metadata {
  const pro = app === 'pro';
  const icon = pro ? 'pro' : 'icon';
  return {
    applicationName: pro ? 'ONYX Pro' : 'ONYX',
    appleWebApp: { capable: true, title: pro ? 'ONYX Pro' : 'ONYX', statusBarStyle: 'default' },
    icons: {
      icon: [
        { url: `/icons/${icon}.svg${ICON_VERSION}`, type: 'image/svg+xml', sizes: 'any' },
        { url: `/icons/${icon}-96.png${ICON_VERSION}`, type: 'image/png', sizes: '96x96' },
        // For browsers that make a home-screen shortcut from the page's icon.
        { url: `/icons/${icon}-512.png${ICON_VERSION}`, type: 'image/png', sizes: '512x512' },
      ],
      apple: { url: `/icons/${icon}-apple.png${ICON_VERSION}`, sizes: '180x180' },
    },
  };
}
