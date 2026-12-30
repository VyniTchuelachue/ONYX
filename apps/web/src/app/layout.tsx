import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Host_Grotesk } from 'next/font/google';
import { createTranslator } from '@onyx/core';
import { getRequestLocale } from '@/lib/locale-server';
import { config } from '@/lib/config';
import { appForHost } from '@/lib/served-app';
import { appIdentity } from '@/server/metadata';
import { OldBrowserNotice } from '@/components/old-browser';
import { Providers } from './providers';
import './globals.css';

const host = Host_Grotesk({
  subsets: ['latin'],
  variable: '--font-host',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  const app = appForHost((await headers()).get('host'));
  return {
    ...appIdentity(app),
    manifest: '/manifest.webmanifest',
    ...(config.siteUrl ? { metadataBase: new URL(config.siteUrl) } : {}),
    title: {
      default: app === 'pro' ? t('common.metaTitlePro') : t('common.metaTitle'),
      template: app === 'pro' ? '%s | ONYX Pro' : '%s | ONYX',
    },
    description: t('common.metaDescription'),
    formatDetection: { telephone: false },
    openGraph: {
      title: 'ONYX',
      description: t('common.tagline'),
      type: 'website',
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getRequestLocale();
  const app = appForHost((await headers()).get('host'));
  return (
    <html lang={locale} className={host.variable}>
      <body>
        <OldBrowserNotice locale={locale} />
        <Providers initialLocale={locale} app={app}>{children}</Providers>
      </body>
    </html>
  );
}
