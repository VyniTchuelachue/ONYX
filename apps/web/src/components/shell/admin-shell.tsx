'use client';

import Link from 'next/link';
import { notFound, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Banknote, ChartColumn, ClipboardList, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import { isTeamAdmin } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { Logo, Mark } from '../brand';
import { PageSkeleton } from '../page';
import { AccountButton, DemoBadge, LanguageToggle, SkipLink } from './common';

const NAV = [
  { href: '/equipe', key: 'nav.adminOverview', icon: LayoutDashboard, match: (p: string) => p === '/equipe' },
  { href: '/equipe/technicians', key: 'nav.adminTechnicians', icon: Users, match: (p: string) => p.startsWith('/equipe/technicians') },
  { href: '/equipe/requests', key: 'nav.adminRequests', icon: ClipboardList, match: (p: string) => p.startsWith('/equipe/requests') },
  { href: '/equipe/payments', key: 'nav.adminPayments', icon: Banknote, match: (p: string) => p.startsWith('/equipe/payments'), adminsOnly: true },
  { href: '/equipe/quality', key: 'nav.adminQuality', icon: ChartColumn, match: (p: string) => p.startsWith('/equipe/quality') },
  { href: '/equipe/team', key: 'nav.adminTeam', icon: ShieldCheck, match: (p: string) => p.startsWith('/equipe/team'), adminsOnly: true },
] as const;

/** Desktop-first operations console; on phones the sections become a scrollable tab row. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { status, session } = useSession();
  if (status === 'loading') return <PageSkeleton />;
  // Anyone else gets what any unknown address answers (proxy.ts already does the same on the server).
  const level = session?.profile.teamLevel;
  if (!level) notFound();
  const items = NAV.filter((item) => !('adminsOnly' in item) || isTeamAdmin(level));
  if (NAV.some((item) => 'adminsOnly' in item && item.match(pathname)) && !isTeamAdmin(level)) notFound();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <div className="flex items-center gap-2 px-2">
          <Link href="/equipe" aria-label={t('admin.title')}>
            <Logo height={20} />
          </Link>
          <DemoBadge />
        </div>
        <p className="mt-4 px-2 text-[14px] text-ink-3">{t(`team.levels.${level}`)}</p>
        <nav aria-label={t('nav.mainNav')} className="mt-8">
          <ul className="space-y-1">
            {items.map(({ href, key, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-10 items-center gap-3 rounded-full px-3.5 text-[15px] font-medium',
                      active ? 'bg-brand-tint text-brand' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    <Icon className={cn('size-[18px]', active ? 'text-brand' : 'text-ink-3')} aria-hidden="true" />
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-6 border-t border-line pt-6">
          <Link href="/" className="flex h-10 items-center rounded-md px-3 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink">
            {t('nav.driverSpace')}
          </Link>
        </div>
        <LanguageToggle className="mt-auto w-fit" />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-white pt-safe lg:hidden">
          <div className="flex h-14 items-center gap-2.5 px-4">
            <Link href="/equipe" aria-label={t('admin.title')}>
              <Mark size={28} className="text-brand" />
            </Link>
            <span className="text-sm font-medium text-ink-2">{t('nav.adminSpace')}</span>
            <DemoBadge />
            <div className="ml-auto flex items-center gap-2">
              <AccountButton />
            </div>
          </div>
          <nav aria-label={t('nav.mainNav')} className="scrollbar-none flex gap-1 overflow-x-auto px-3 pb-2">
            {items.map(({ href, key, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'h-8 shrink-0 rounded-full px-3 text-[13px] leading-8 font-medium',
                    active ? 'bg-brand-tint text-brand' : 'text-ink-3 hover:text-ink-2',
                  )}
                >
                  {t(key)}
                </Link>
              );
            })}
          </nav>
        </header>
        <main id="main" className="flex-1 pb-16">
          {children}
        </main>
      </div>
    </div>
  );
}
