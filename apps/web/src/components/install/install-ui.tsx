'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFormat } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { AppKind } from '@/lib/apps';
import { onInstallNudge, useInstall } from '@/lib/install';
import { cn } from '@/lib/utils';
import { AppIcon } from '../brand';
import { Button, buttonClass, type ButtonSize, type ButtonVariant } from '../ui/button';
import { Sheet } from '../ui/sheet';

/** Installs straight away where the browser allows it; elsewhere, opens the page that explains how. */
export function InstallButton({ app: only, size = 'md', variant = 'primary', label, className, onDone }: { app?: AppKind; size?: ButtonSize; variant?: ButtonVariant; label?: string; className?: string; onDone?: () => void }) {
  const { t } = useI18n();
  const { app, href, canInstall, install, installed } = useInstall(only);
  if (installed) return null;
  const text = label ?? t(app === 'pro' ? 'installPro.cta' : 'install.cta');
  const icon = <Download className="size-4" aria-hidden="true" />;
  return canInstall ? (
    <Button
      size={size}
      variant={variant}
      className={className}
      icon={icon}
      onClick={async () => {
        if (await install()) toast.success(t(app === 'pro' ? 'installPro.done' : 'install.done'));
        onDone?.();
      }}
    >
      {text}
    </Button>
  ) : (
    <Link href={href} onClick={onDone} className={buttonClass(variant, size, className)}>
      {icon}
      {text}
    </Link>
  );
}

/** The bar above the header. Closing it hides it for a few days. */
export function InstallBar() {
  const { t } = useI18n();
  const pathname = usePathname();
  const { app, showBar, closeBar } = useInstall();
  const texts = app === 'pro' ? 'installPro' : 'install';
  if (!showBar || pathname === '/app' || pathname === '/pro/app' || pathname.includes('/messages')) return null;
  return (
    <aside aria-label={t(`${texts}.bannerTitle`)} className="border-b border-line bg-surface-2 pt-safe">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 pr-2 pl-4 sm:px-6">
        <AppIcon size={34} pro={app === 'pro'} />
        <p className="min-w-0 flex-1 leading-tight sm:flex sm:items-baseline sm:gap-2">
          <span className="block truncate text-[14px] font-semibold text-ink">{t(`${texts}.bannerTitle`)}</span>
          <span className="block truncate text-[13px] text-ink-2 max-sm:hidden">{t(`${texts}.bannerBody`)}</span>
        </p>
        <InstallButton size="sm" className="[&>svg]:hidden" />
        <button type="button" onClick={closeBar} aria-label={t('common.close')} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-3 hover:text-ink">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

/** The invitation shown after a key moment (see nudgeInstall). */
export function InstallNudge() {
  const { t } = useI18n();
  const { app, installed } = useInstall();
  const texts = app === 'pro' ? 'installPro' : 'install';
  const [open, setOpen] = useState(false);
  useEffect(() => onInstallNudge(() => setOpen(true)), []);
  return (
    <Sheet open={open && !installed} onClose={() => setOpen(false)} title={t(`${texts}.nudgeTitle`)} description={t(`${texts}.nudgeBody`)}>
      <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
        <InstallButton size="lg" className="sm:flex-1" onDone={() => setOpen(false)} />
        <Button size="lg" variant="ghost" onClick={() => setOpen(false)}>
          {t('install.later')}
        </Button>
      </div>
    </Sheet>
  );
}

/** The app on a phone, drawn with the real interface pieces. */
export function PhonePreview({ app = 'driver', className }: { app?: AppKind; className?: string }) {
  const { t, tp, ta } = useI18n();
  const fmt = useFormat();
  if (app === 'pro') return <ProPhonePreview title={t('work.title')} jobs={ta('installPro.sampleJobs')} cta={t('installPro.samplePropose')} className={className} />;
  const rows = [
    { n: '09', name: 'Froid Auto Bali', price: 25000, rating: 4.9 },
    { n: '01', name: 'Garage Akwa Auto', price: 28000, rating: 4.8 },
    { n: '16', name: 'Clim Express', price: 22500, rating: 4.6 },
  ];
  return (
    <div aria-hidden="true" className={cn('w-[270px] shrink-0 rounded-[44px] bg-night p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)]', className)}>
      <div className="overflow-hidden rounded-[35px] bg-white pb-6 text-left">
        <div className="mx-auto mt-2.5 h-5 w-20 rounded-full bg-night" />
        <div className="px-4 pt-5">
          <p className="font-display text-[19px] leading-tight text-ink">{tp('jobs.proposals', 3)}</p>
          <ul className="mt-3 space-y-2.5">
            {rows.map((r, i) => (
              <li key={r.n} className={cn('rounded-xl border p-3', i === 0 ? 'border-brand' : 'border-line')}>
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/people/pro-${r.n}.webp`} alt="" loading="lazy" className="size-9 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-ink">{r.name}</p>
                    <p className="text-[11px] text-ink-2">
                      <span className="text-star">★</span> {fmt.number(r.rating, 1)}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="tabular text-[14px] font-semibold text-ink">{fmt.money(r.price)}</span>
                  <span className={cn('rounded-full px-3 py-1 text-[11px] font-medium', i === 0 ? 'bg-brand text-white' : 'border border-brand text-brand')}>{t('jobs.hire')}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** ONYX Pro on a phone: jobs waiting for a price. */
function ProPhonePreview({ title, jobs, cta, className }: { title: string; jobs: readonly string[]; cta: string; className?: string }) {
  const fmt = useFormat();
  const places = [`Akwa, ${fmt.distance(1.2)}`, `Bonapriso, ${fmt.distance(2.6)}`, `Makepe, ${fmt.distance(4.1)}`];
  const budgets = [30000, 18000, 45000].map((n) => fmt.money(n));
  return (
    <div aria-hidden="true" className={cn('w-[270px] shrink-0 rounded-[44px] bg-night p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)]', className)}>
      <div className="overflow-hidden rounded-[35px] bg-white pb-6 text-left">
        <div className="mx-auto mt-2.5 h-5 w-20 rounded-full bg-night" />
        <div className="px-4 pt-5">
          <p className="font-display text-[19px] leading-tight text-ink">{title}</p>
          <ul className="mt-3 space-y-2.5">
            {jobs.map((job, i) => (
              <li key={job} className={cn('rounded-xl border p-3', i === 0 ? 'border-brand' : 'border-line')}>
                <p className="text-[13px] leading-snug font-semibold text-ink">{job}</p>
                <p className="mt-0.5 text-[11px] text-ink-2">{places[i]}</p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="tabular text-[14px] font-semibold text-ink">{budgets[i]}</span>
                  <span className={cn('rounded-full px-3 py-1 text-[11px] font-medium', i === 0 ? 'bg-brand text-white' : 'border border-brand text-brand')}>{cta}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** "Are you a technician? Get ONYX Pro", and the reverse: people sometimes land on the wrong app. */
export function OtherAppLink({ app, className }: { app: AppKind; className?: string }) {
  const { t } = useI18n();
  const { href } = useInstall(app);
  return (
    <Link href={href} className={cn('inline-flex items-center gap-3 text-[15px] underline-offset-4 hover:underline', className)}>
      <AppIcon size={32} pro={app === 'pro'} />
      {t(app === 'pro' ? 'installPro.other' : 'install.other')}
    </Link>
  );
}

export function InstallPromo({ className }: { className?: string }) {
  const { t } = useI18n();
  const { app, installed } = useInstall();
  const texts = app === 'pro' ? 'installPro' : 'install';
  if (installed) return null;
  return (
    <section className={cn('overflow-hidden rounded-2xl text-white', app === 'pro' ? 'bg-night' : 'bg-brand', className)}>
      <div className="grid items-end gap-10 px-6 pt-10 sm:px-12 md:grid-cols-[minmax(0,1fr)_auto] md:pt-14">
        <div className="self-center md:pb-14">
          <h2 className="font-display text-[34px] leading-[1.05] sm:text-[48px]">{t(`${texts}.title`)}</h2>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-relaxed text-white/90">{t(`${texts}.sub`)}</p>
          <InstallButton size="lg" variant="white" className="mt-7" />
          {app === 'driver' && <OtherAppLink app="pro" className="mt-6 flex text-white" />}
        </div>
        <PhonePreview app={app} className="mx-auto -mb-36 md:mr-6 md:-mb-28" />
      </div>
    </section>
  );
}
