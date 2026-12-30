import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { createTranslator } from '@onyx/core';
import { ProShell } from '@/components/shell/pro-shell';
import { config } from '@/lib/config';
import { getRequestLocale } from '@/lib/locale-server';
import { appForHost } from '@/lib/served-app';
import { appIdentity } from '@/server/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  const ownAddress = appForHost((await headers()).get('host')) === 'pro';
  return {
    ...appIdentity('pro'),
    // On the drivers' address, ONYX Pro is not installed from here: its page there leads to its own address.
    manifest: ownAddress ? '/manifest.webmanifest' : config.proUrl ? null : '/pro.webmanifest',
    title: { absolute: t('common.metaTitlePro'), template: '%s | ONYX Pro' },
  };
}

export default function ProLayout({ children }: { children: React.ReactNode }) {
  return <ProShell>{children}</ProShell>;
}
