'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePathname } from '@/lib/pathname';
import { useState, type ReactNode } from 'react';
import { ChevronDown, MessageSquareText, Search, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useConversations } from '@/lib/queries';
import { useSession } from '@/lib/session';
import type { MessageKey } from '@onyx/core';
import { cn } from '@/lib/utils';
import { InstallBar, InstallNudge } from '../install/install-ui';
import { Logo, ProTag } from '../brand';
import { ButtonLink } from '../ui/button';
import { AccountButton, DemoBadge, LanguageToggle, OfflineBanner } from './common';
import { useShellActions } from './shell-actions';

export interface NavItem {
  href: string;
  key: MessageKey;
  match: (path: string) => boolean;
}
export interface TabItem extends NavItem {
  icon: LucideIcon;
}

/** Unread messages on one side of the marketplace (a professional can also be a client). */
export function useUnread(side: 'client' | 'technician') {
  const { data } = useConversations();
  return data?.reduce((n, c) => n + (c.side === side ? c.unread : 0), 0) ?? 0;
}

function CountBadge({ count, className }: { count: number; className?: string }) {
  if (!count) return null;
  return (
    <span className={cn('tabular grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[11px] leading-none font-semibold text-white', className)}>
      {count > 9 ? '9+' : count}
    </span>
  );
}

/** The header shared by clients and professionals: links and search on computers, the essentials on phones. */
export function TopNav({ home, pro = false, items, messagesHref, unread, search = false, children }: { home: string; pro?: boolean; items: readonly NavItem[]; messagesHref: string; unread: number; search?: boolean; children?: ReactNode }) {
  const { t, tp } = useI18n();
  const pathname = usePathname();
  const { status, session } = useSession();
  return (
    <>
      <InstallBar />
      <header className="sticky top-0 z-30 border-b border-line bg-white pt-safe">
        <div className="mx-auto flex h-15 max-w-[1240px] items-center gap-3 px-4 sm:px-6 lg:h-18 lg:gap-5">
          <Link href={home} className="flex items-center gap-2" aria-label={pro ? 'ONYX Pro' : 'ONYX'}>
            <Logo height={20} />
            {pro && <ProTag />}
          </Link>
          <DemoBadge />
          {items.length > 0 && (
            <nav aria-label={t('nav.mainNav')} className="ml-2 hidden lg:block">
              <ul className="flex items-center gap-5">
                {items.map(({ href, key, match }) => {
                  const active = match(pathname);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? 'page' : undefined}
                        className={cn('text-[15px] font-medium whitespace-nowrap underline-offset-8 hover:text-brand', active ? 'text-brand underline decoration-2' : 'text-ink')}
                      >
                        {t(key)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2 lg:gap-3">
            {search && <NavSearch className="hidden xl:flex" />}
            {children}
            {session && (
              <Link
                href={messagesHref}
                aria-label={unread ? tp('messages.unread', unread) : t('nav.messages')}
                className="relative hidden size-10 place-items-center rounded-full text-ink hover:bg-surface-2 lg:grid"
              >
                <MessageSquareText className="size-5" aria-hidden="true" />
                <CountBadge count={unread} className="absolute top-0 right-0" />
              </Link>
            )}
            {!session && <LanguageToggle className="hidden sm:flex" />}
            {status === 'signed-out' ? (
              <>
                <Link href="/auth/sign-in" className="hidden px-1 text-[15px] font-medium whitespace-nowrap text-ink hover:text-brand sm:block">
                  {t('nav.signIn')}
                </Link>
                <ButtonLink href={pro ? '/auth/sign-up?intent=technician' : '/auth/sign-up'} size="sm" className="lg:h-10 lg:px-5 lg:text-[15px]">
                  {t('nav.signUp')}
                </ButtonLink>
              </>
            ) : (
              <AccountButton href={pro ? '/pro/profile' : '/profile'} />
            )}
          </div>
        </div>
      </header>
      <OfflineBanner />
      <InstallNudge />
    </>
  );
}

function NavSearch({ className }: { className?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [where, setWhere] = useState<'technicians' | 'services'>('technicians');
  const [text, setText] = useState('');
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/${where}${text.trim() ? `?q=${encodeURIComponent(text.trim())}` : ''}`);
      }}
      className={cn('h-10 items-center rounded-full border border-line-strong pl-3.5 focus-within:border-brand', className)}
    >
      <Search className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={t('landing.search')}
        placeholder={t('landing.search')}
        className="w-22 bg-transparent px-2.5 2xl:w-32 text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
      />
      <span className="relative border-l border-line">
        <select
          aria-label={t('nav.searchIn')}
          value={where}
          onChange={(e) => setWhere(e.target.value as typeof where)}
          className="h-9 cursor-pointer appearance-none rounded-r-full bg-transparent pr-8 pl-3 text-[14px] font-medium text-ink focus:outline-none"
        >
          <option value="technicians">{t('nav.searchPros')}</option>
          <option value="services">{t('nav.searchServices')}</option>
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden="true" />
      </span>
    </form>
  );
}

export function SosButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const { openEmergency } = useShellActions();
  return (
    <button
      type="button"
      onClick={openEmergency}
      aria-label={t('nav.sos')}
      className={cn('flex h-9 items-center gap-1.5 rounded-full bg-danger/10 px-3 text-sm font-semibold text-danger-soft hover:bg-danger/18 lg:h-10', className)}
    >
      <TriangleAlert className="size-4" aria-hidden="true" />
      SOS
    </button>
  );
}

export function TabBar({ tabs, unread, messagesHref }: { tabs: readonly TabItem[]; unread: number; messagesHref: string }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t('nav.mainNav')} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-safe lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg auto-cols-fr grid-flow-col">
        {tabs.map(({ href, key, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn('relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium', active ? 'text-brand' : 'text-ink-3 hover:text-ink-2')}
              >
                <span className="relative">
                  <Icon className="size-[23px]" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                  {href === messagesHref && <CountBadge count={unread} className="absolute -top-1.5 -right-2.5" />}
                </span>
                <span className="max-w-full truncate px-0.5">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
