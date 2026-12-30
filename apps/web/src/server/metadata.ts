import type { Metadata } from 'next';
import type { AppKind } from '@/lib/apps';

/** The name and icons a phone or a browser tab gives each app. */
export function appIdentity(app: AppKind): Metadata {
  const pro = app === 'pro';
  const icon = pro ? 'pro' : 'icon';
  return {
    applicationName: pro ? 'ONYX Pro' : 'ONYX',
    appleWebApp: { capable: true, title: pro ? 'ONYX Pro' : 'ONYX', statusBarStyle: 'default' },
    icons: {
      icon: [
        { url: `/icons/${icon}.svg`, type: 'image/svg+xml', sizes: 'any' },
        { url: `/icons/${icon}-96.png`, type: 'image/png', sizes: '96x96' },
      ],
      apple: { url: `/icons/${icon}-apple.png`, sizes: '180x180' },
    },
  };
}
