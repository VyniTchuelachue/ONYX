'use client';

import Link from 'next/link';
import { notFound, usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Banknote, ChartNoAxesCombined, ChartColumn, ClipboardList, LayoutDashboard, LogOut, Search, ShieldCheck, Users } from 'lucide-react';
import { isTeamAdmin } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useBackend } from '@/lib/backend';
import { useAdminMetrics, useAdminRequests } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { closeTeamSpace } from '@/lib/team';
import { cn } from '@/lib/utils';
import { AdminSearch } from '../admin/search';
import { Logo } from '../brand';
import { PageSkeleton } from '../page';
import { Avatar } from '../ui/bits';
import { DemoBadge, LanguageToggle, SkipLink } from './common';

const NAV = [
  { href: '/equipe', key: 'nav.adminOverview', short: 'nav.home', icon: LayoutDashboard, match: (p: string) => p === '/equipe' },
  // On phones, the overview leads to it: the tab bar is full.
  { href: '/equipe/audience', key: 'nav.adminAudience', short: 'nav.adminAudience', icon: ChartNoAxesCombined, match: (p: string) => p.startsWith('/equipe/audience'), railOnly: true },
  { href: '/equipe/technicians', key: 'nav.adminTechnicians', short: 'nav.adminTechnicians', icon: Users, match: (p: string) => p.startsWith('/equipe/technicians') },
  { href: '/equipe/requests', key: 'nav.adminRequests', short: 'nav.adminRequests', icon: ClipboardList, match: (p: string) => p.startsWith('/equipe/requests') },
  { href: '/equipe/payments', key: 'nav.adminPayments', short: 'nav.adminPayments', icon: Banknote, match: (p: string) => p.startsWith('/equipe/payments'), adminsOnly: true },
  { href: '/equipe/quality', key: 'nav.adminQuality', short: 'nav.adminQuality', icon: ChartColumn, match: (p: string) => p.startsWith('/equipe/quality') },
  { href: '/equipe/team', key: 'nav.adminTeam', short: 'nav.adminTeam', icon: ShieldCheck, match: (p: string) => p.startsWith('/equipe/team'), adminsOnly: true },
] as const;

/** The ONYX team's workspace: a dark rail on computers, a tab bar on phones, and search everywhere. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, session } = useSession();
  // Someone holding the team's pass whose session ended signs in again and comes back here.
  const signedOut = status === 'signed-out';
  useEffect(() => {
    if (signedOut) router.replace(`/auth/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);
  if (status === 'loading' || !session) return <PageSkeleton />;
  // Anyone else gets what any unknown address answers (proxy.ts already does the same on the server).
  const level = session.profile.teamLevel;
  if (!level) notFound();
  if (NAV.some((item) => 'adminsOnly' in item && item.match(pathname)) && !isTeamAdmin(level)) notFound();
  return <Workspace>{children}</Workspace>;
}

function Workspace({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const backend = useBackend();
  const { session } = useSession();
  const [searching, setSearching] = useState(false);
  const openSearch = useCallback(() => setSearching(true), []);
  const profile = session!.profile;
  const level = profile.teamLevel!;
  const items = NAV.filter((item) => !('adminsOnly' in item) || isTeamAdmin(level));
  // What is waiting for the team, beside the place where it is dealt with.
  const pending = useAdminMetrics().data?.technicians.pending ?? 0;
  const waiting = useAdminRequests('pending').data?.length ?? 0;
  const badge = (href: string) => (href.endsWith('/technicians') ? pending : href.endsWith('/requests') ? waiting : 0);

  const signOut = async () => {
    await closeTeamSpace();
    await backend?.auth.signOut();
    window.location.assign('/');
  };

  return (
    <div className="min-h-dvh bg-surface-2 lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh flex-col bg-night px-4 py-6 text-white lg:flex">
        <div className="flex items-center gap-2.5 px-2">
          <Link href="/equipe" aria-label={t('admin.title')}>
            <Logo height={21} inverted />
          </Link>
          <DemoBadge className="bg-white/15 text-white" />
        </div>
        <button type="button" onClick={openSearch} className="mt-7 flex h-11 items-center gap-2.5 rounded-full border border-white/20 px-4 text-[15px] text-white/75 hover:border-white/45 hover:text-white">
          <Search className="size-[18px]" aria-hidden="true" />
          {t('admin.search.cta')}
          <kbd className="ml-auto text-[12px] text-white/60">Ctrl K</kbd>
        </button>
        <nav aria-label={t('nav.mainNav')} className="mt-6">
          <ul className="space-y-1">
            {items.map(({ href, key, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('flex h-11 items-center gap-3 rounded-full px-4 text-[15px] font-medium transition-colors', active ? 'bg-white text-ink' : 'text-white/80 hover:bg-white/10 hover:text-white')}
                  >
                    <Icon className={cn('size-[19px]', active && 'text-brand')} aria-hidden="true" />
                    {t(key)}
                    <Count n={badge(href)} className="ml-auto" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto space-y-4">
          <Link href="/" className="flex items-center gap-2 px-4 text-[14px] text-white/75 hover:text-white">
            {t('admin.toSite')}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
          <LanguageToggle className="ml-2 w-fit border-white/20 [&>button]:text-white/70 [&>button[aria-pressed=true]]:bg-white [&>button[aria-pressed=true]]:text-ink" />
          <div className="flex items-center gap-3 rounded-2xl bg-white/8 p-3">
            <Avatar name={profile.fullName || session!.email || '?'} size="sm" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[14px] font-semibold">{profile.fullName || session!.email}</p>
              <p className="mt-0.5 text-[13px] text-white/70">{t(`team.levels.${level}`)}</p>
            </div>
            <button type="button" onClick={() => void signOut()} aria-label={t('profile.signOut')} title={t('profile.signOut')} className="grid size-9 place-items-center rounded-full text-white/75 hover:bg-white/15 hover:text-white">
              <LogOut className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 bg-night pt-safe text-white lg:hidden">
          <div className="flex h-15 items-center gap-2.5 px-4">
            <Link href="/equipe" aria-label={t('admin.title')}>
              <Logo height={20} inverted />
            </Link>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[12px] font-medium">{t(`team.levels.${level}`)}</span>
            <button type="button" onClick={openSearch} aria-label={t('admin.search.title')} className="ml-auto grid size-10 place-items-center rounded-full hover:bg-white/15">
              <Search className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => void signOut()} aria-label={t('profile.signOut')} className="grid size-10 place-items-center rounded-full hover:bg-white/15">
              <LogOut className="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <main id="main" className="flex-1 pb-28 lg:pb-16">
          {children}
        </main>
        <nav aria-label={t('nav.mainNav')} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-safe lg:hidden">
          <ul className="mx-auto grid h-16 max-w-xl auto-cols-fr grid-flow-col">
            {items.filter((item) => !('railOnly' in item)).map(({ href, short, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <li key={href} className="min-w-0">
                  <Link href={href} aria-current={active ? 'page' : undefined} className={cn('flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium', active ? 'text-brand' : 'text-ink-3')}>
                    <span className="relative">
                      <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                      <Count n={badge(href)} className="absolute -top-2 -right-3" />
                    </span>
                    <span className="max-w-full truncate px-0.5">{t(short)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      <AdminSearch open={searching} onOpen={openSearch} onClose={() => setSearching(false)} />
    </div>
  );
}

function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return <span className={cn('tabular grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] leading-none font-semibold text-white', className)}>{n > 99 ? '99+' : n}</span>;
}
