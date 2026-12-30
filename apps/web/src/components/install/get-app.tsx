'use client';

import { useSyncExternalStore } from 'react';
import { BellRing, Copy, ExternalLink, Feather, Smartphone, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { chromeLink } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useInstall } from '@/lib/install';
import type { AppKind } from '@/lib/apps';
import { InstallButton, OtherAppLink, PhonePreview } from './install-ui';
import { AppIcon } from '../brand';
import { Button, buttonClass } from '../ui/button';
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
  const { device, installed, canInstall, elsewhere } = useInstall(app);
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
          ) : elsewhere ? (
            <Elsewhere browser={elsewhere} pro={pro} />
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

/** This browser cannot install apps: the same page opens in the one that can. */
function Elsewhere({ browser, pro }: { browser: 'chrome' | 'safari'; pro: boolean }) {
  const { t } = useI18n();
  const address = useSyncExternalStore(never, () => window.location.origin + window.location.pathname, () => '');
  const chrome = browser === 'chrome';
  const copy = () => {
    const done = () => toast.success(t('install.elsewhere.copied'));
    // Some of these browsers have no clipboard for pages: the address stays selectable below.
    void navigator.clipboard?.writeText(address).then(done, () => {});
  };
  return (
    <div className="mt-7 max-w-[460px] rounded-2xl bg-white p-5 text-ink shadow-[0_18px_50px_-24px_rgb(22_32_28/0.45)] ring-1 ring-line sm:p-6">
      <h2 className="text-[19px] font-semibold">{t(chrome ? 'install.elsewhere.title' : 'install.elsewhere.iosTitle')}</h2>
      <p className="mt-1.5 text-[16px] leading-relaxed text-ink-2">{t(chrome ? 'install.elsewhere.body' : 'install.elsewhere.iosBody')}</p>
      {chrome && address && (
        <a href={chromeLink(address)} className={buttonClass('primary', 'lg', 'mt-5 w-full')}>
          <ExternalLink className="size-4" aria-hidden="true" />
          {t('install.elsewhere.cta')}
        </a>
      )}
      {chrome && <p className="mt-5 text-[14px] text-ink-2">{t('install.elsewhere.or')}</p>}
      <p className={cn('rounded-xl bg-surface-2 px-3.5 py-3 text-[15px] break-all select-all', chrome ? 'mt-2' : 'mt-5')}>{address}</p>
      <Button variant={pro || chrome ? 'secondary' : 'primary'} className="mt-3 w-full" icon={<Copy className="size-4" aria-hidden="true" />} onClick={copy}>
        {t('install.elsewhere.copy')}
      </Button>
    </div>
  );
}
