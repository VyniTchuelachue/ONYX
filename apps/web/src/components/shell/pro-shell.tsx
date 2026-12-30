'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Briefcase, FileText, MessageSquareText, Search, UserRound } from 'lucide-react';
import { useAppHref } from '@/lib/apps';
import { useBackend } from '@/lib/backend';
import { useSession } from '@/lib/session';
import { useMyTechnician } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { LocationSheet } from '../location-sheet';
import { SkipLink } from './common';
import { ShellActionsContext } from './shell-actions';
import { TabBar, TopNav, useUnread, type NavItem, type TabItem } from './top-nav';

const WORK: NavItem = { href: '/pro', key: 'nav.findWork', match: (p) => p === '/pro' || p.startsWith('/pro/work') };
const PROPOSALS: NavItem = { href: '/pro/proposals', key: 'nav.proposals', match: (p) => p.startsWith('/pro/proposals') };
const JOBS: NavItem = { href: '/pro/jobs', key: 'nav.proJobs', match: (p) => p.startsWith('/pro/jobs') };
const SERVICES: NavItem = { href: '/pro/services', key: 'services.mine', match: (p) => p.startsWith('/pro/services') };

const TABS: readonly TabItem[] = [
  { ...WORK, key: 'nav.workShort', icon: Search },
  { ...PROPOSALS, icon: FileText },
  { ...JOBS, icon: Briefcase },
  { href: '/pro/messages', key: 'nav.messages', icon: MessageSquareText, match: (p) => p.startsWith('/pro/messages') },
  { href: '/pro/profile', key: 'nav.proProfile', icon: UserRound, match: (p) => p.startsWith('/pro/profile') || p.startsWith('/pro/services') || p.startsWith('/pro/account') },
];

export function ProShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const backend = useBackend();
  const listing = useMyTechnician().data;
  const unread = useUnread('technician');
  const [locationOpen, setLocationOpen] = useState(false);
  const actions = useMemo(() => ({ openEmergency: () => {}, openLocation: () => setLocationOpen(true) }), []);
  // No listing yet means no dashboard or jobs: keep onboarding free of dead ends.
  const { status } = useSession();
  const showNav = listing !== null && status !== 'signed-out';
  const appHref = useAppHref();
  const client: NavItem = { href: appHref('driver', '/'), key: 'nav.driverApp', match: () => false };
  const inThread = pathname.startsWith('/pro/messages/');

  // Keep "available" honest: technicians who leave the app stop looking available after a while.
  useEffect(() => {
    if (!backend || !listing) return;
    void backend.pro.heartbeat().catch(() => {});
    const id = setInterval(() => void backend.pro.heartbeat().catch(() => {}), 60_000);
    return () => clearInterval(id);
  }, [backend, listing]);

  return (
    <ShellActionsContext.Provider value={actions}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <TopNav home="/pro" pro items={showNav ? [WORK, PROPOSALS, JOBS, SERVICES, client] : [client]} messagesHref="/pro/messages" unread={unread} />
        <main id="main" className={cn('flex-1', inThread ? '' : 'pb-12')}>
          {children}
        </main>
        {showNav && !inThread && (
          <>
            <div className="h-[calc(64px+var(--safe-bottom))] shrink-0 lg:hidden" aria-hidden="true" />
            <TabBar tabs={TABS} unread={unread} messagesHref="/pro/messages" />
          </>
        )}
      </div>
      <LocationSheet open={locationOpen} onClose={() => setLocationOpen(false)} />
    </ShellActionsContext.Provider>
  );
}
