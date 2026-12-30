'use client';

import { usePathname } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { ClipboardList, House, MessageSquareText, Search, UserRound } from 'lucide-react';
import { useOfflinePackSync } from '@/lib/offline-pack';
import { useAppHref } from '@/lib/apps';
import { useSession } from '@/lib/session';
import { useTeamHome } from '@/lib/team';
import { cn } from '@/lib/utils';
import { EmergencySheet } from '../emergency-sheet';
import { LocationSheet } from '../location-sheet';
import { SkipLink } from './common';
import { Footer } from './footer';
import { ShellActionsContext } from './shell-actions';
import { SosButton, TabBar, TopNav, useUnread, type NavItem, type TabItem } from './top-nav';

const FIND: NavItem = { href: '/technicians', key: 'nav.find', match: (p) => p.startsWith('/technicians') || p === '/offline' };
const SERVICES: NavItem = { href: '/services', key: 'nav.services', match: (p) => p.startsWith('/services') };
const JOBS: NavItem = { href: '/jobs', key: 'nav.myJobs', match: (p) => p.startsWith('/jobs') || p.startsWith('/requests') };
const ASSISTANT: NavItem = { href: '/assistant', key: 'nav.assistant', match: (p) => p.startsWith('/assistant') };

const TABS: readonly TabItem[] = [
  { href: '/', key: 'nav.home', icon: House, match: (p) => p === '/' || p.startsWith('/assistant') },
  { ...FIND, key: 'nav.findShort', icon: Search, match: (p) => FIND.match(p) || SERVICES.match(p) },
  { ...JOBS, key: 'nav.jobsShort', icon: ClipboardList, match: (p) => JOBS.match(p) || p.startsWith('/request') },
  { href: '/messages', key: 'nav.messages', icon: MessageSquareText, match: (p) => p.startsWith('/messages') },
  { href: '/profile', key: 'nav.profile', icon: UserRound, match: (p) => p.startsWith('/profile') },
];

/** Pages that fill the screen: a footer below them would only get in the way. */
const NO_FOOTER = ['/assistant', '/messages', '/request/new'];

export function DriverShell({ children }: { children: ReactNode }) {
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  useOfflinePackSync();
  const pathname = usePathname();
  const { status, session } = useSession();
  const unread = useUnread('client');
  const actions = useMemo(() => ({ openEmergency: () => setEmergencyOpen(true), openLocation: () => setLocationOpen(true) }), []);
  const role = session?.profile.role;
  const teamHome = useTeamHome();
  const proHref = useAppHref()('pro', '/pro');
  const items: NavItem[] = session
    ? [
        FIND,
        SERVICES,
        JOBS,
        ASSISTANT,
        ...(role === 'technician' ? [{ href: proHref, key: 'nav.proSpace', match: () => false } as NavItem] : []),
        ...(teamHome ? [{ href: teamHome, key: 'nav.adminSpace', match: () => false } as NavItem] : []),
      ]
    : [FIND, SERVICES, { href: proHref, key: 'landing.work', match: () => false }];
  const inThread = pathname.startsWith('/messages/');

  return (
    <ShellActionsContext.Provider value={actions}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <TopNav home="/" items={items} messagesHref="/messages" unread={unread} search>
          <SosButton />
        </TopNav>
        <main id="main" className={cn('flex-1', inThread ? '' : 'pb-12')}>
          {children}
        </main>
        {!NO_FOOTER.some((p) => pathname.startsWith(p)) && <Footer className={status === 'signed-in' ? 'hidden lg:block' : ''} />}
        {!inThread && (
          <>
            <div className="h-[calc(64px+var(--safe-bottom))] shrink-0 lg:hidden" aria-hidden="true" />
            <TabBar tabs={TABS} unread={unread} messagesHref="/messages" />
          </>
        )}
      </div>
      <EmergencySheet open={emergencyOpen} onClose={() => setEmergencyOpen(false)} />
      <LocationSheet open={locationOpen} onClose={() => setLocationOpen(false)} />
    </ShellActionsContext.Provider>
  );
}
