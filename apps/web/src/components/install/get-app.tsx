'use client';

import { useSyncExternalStore } from 'react';
import { BellRing, Feather, Smartphone, WifiOff } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useInstall } from '@/lib/install';
import type { AppKind } from '@/lib/apps';
import { InstallButton, OtherAppLink, PhonePreview } from './install-ui';
import { AppIcon } from '../brand';
import { cn } from '@/lib/utils';

const POINTS = [
  ['offline', WifiOff],
  ['alerts', BellRing],
  ['light', Feather],
] as const;

const never = () => () => {};

/** How to put ONYX, or ONYX Pro, on a phone. The browser installs it where it can; otherwise, the steps. */
export function GetApp({ app }: { app: AppKind }) {
  const pro = app === 'pro';
  const { t, ta } = useI18n();
  const { device, installed, canInstall } = useInstall(app);
  const texts = app === 'pro' ? 'installPro' : 'install';
  const host = useSyncExternalStore(never, () => window.location.host + window.location.pathname, () => '');
  const guides = [
    { id: 'android', title: t('install.androidTitle'), steps: ta('install.androidSteps') },
    { id: 'ios', title: t('install.iosTitle'), steps: ta('install.iosSteps') },
  ].sort((a, b) => Number(b.id === device) - Number(a.id === device));

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <section className={cn('grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20', pro ? 'price-lines mt-5 overflow-hidden rounded-2xl bg-night px-6 py-12 text-white sm:mt-8 sm:px-14 sm:py-16' : 'pt-8 sm:pt-14 lg:pr-16')}>
        <div>
          <AppIcon size={72} pro={app === 'pro'} />
          <h1 className="font-display mt-6 text-[42px] leading-[1.02] sm:text-[60px]">{t(`${texts}.title`)}</h1>
          <p className={cn('mt-4 max-w-[46ch] text-[18px] leading-relaxed', pro ? 'text-white/85' : 'text-ink-2')}>{t(`${texts}.sub`)}</p>
          {installed ? (
            <p className="mt-7 inline-block rounded-full bg-brand-tint px-5 py-3 text-[16px] font-medium text-brand">{t('install.installed')}</p>
          ) : canInstall ? (
            <InstallButton app={app} size="lg" className="mt-7" />
          ) : device === 'computer' ? (
            <p className={cn('mt-7 text-[16px]', pro ? 'text-white/85' : 'text-ink-2')}>
              {t('install.computerBody')} <strong className={cn('font-semibold', pro ? 'text-white' : 'text-ink')}>{host}</strong>
            </p>
          ) : null}
          <ul className="mt-10 space-y-6">
            {POINTS.map(([k, icon]) => [k, k === 'offline' && app === 'pro' ? Smartphone : icon] as const).map(([k, Icon]) => (
              <li key={k} className="flex gap-4">
                <Icon className={cn('mt-0.5 size-6 shrink-0', pro ? 'text-[#5fe0b7]' : 'text-brand')} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <p className="text-[17px] font-semibold">{t(`${texts}.points.${k}.title`)}</p>
                  <p className={cn('mt-0.5 max-w-[50ch] text-[16px]', pro ? 'text-white/80' : 'text-ink-2')}>{t(`${texts}.points.${k}.body`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <OtherAppLink app={app === 'pro' ? 'driver' : 'pro'} className="mt-10" />
        </div>
        <div className={cn('rounded-2xl', pro ? 'price-glow lg:p-14' : 'bg-brand-tint px-8 py-12 sm:px-16')}>
          <PhonePreview app={app} className="mx-auto" />
        </div>
      </section>

      {!installed && (
        <section className="mt-16 grid gap-5 md:grid-cols-2">
          {guides.map((g) => (
            <div key={g.id} className="rounded-2xl border border-line p-6 sm:p-8">
              <h2 className="font-display text-[26px] text-ink">{g.title}</h2>
              <ol className="mt-5 space-y-4">
                {g.steps.map((s, i) => (
                  <li key={i} className="flex gap-4 text-[17px] leading-snug text-ink">
                    <span className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-brand-tint text-[15px] font-semibold text-brand">{i + 1}</span>
                    <span className="pt-1">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
