'use client';

import { useEffect, useRef, useState } from 'react';
import { Inbox, Search } from 'lucide-react';
import { toast } from 'sonner';
import { AVAILABILITY_STATUSES, nextTechnicianStep, type Availability, type TechnicianPrivate } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { createPersistentStore } from '@/lib/external-store';
import { useSession } from '@/lib/session';
import { ProWelcome } from '@/components/pro/welcome';
import { useAction, useInbox, useJobs, useMyServices, useProStats, useWorkFeed } from '@/lib/queries';
import { PageContainer, PageHeader } from '@/components/page';
import { RequireListing } from '@/components/pro/require-listing';
import { InboxCard } from '@/components/pro/inbox-card';
import { AlertsCard } from '@/components/alerts/alerts-card';
import { RequestRow } from '@/components/requests/request-row';
import { EmptyState, SectionTitle, Skeleton } from '@/components/ui/bits';
import { Segmented } from '@/components/ui/choice';
import { ButtonLink } from '@/components/ui/button';
import { WorkCard } from '@/components/pro/work-card';
import { cn } from '@/lib/utils';

/** Remembers that this device was signed in, so technicians don't see the welcome page flash. */
const wasSignedIn = createPersistentStore<boolean>('onyx.signed-in', false);

export function ProHome() {
  const { status } = useSession();
  const hint = wasSignedIn.useValue();
  useEffect(() => {
    if (status !== 'loading') wasSignedIn.set(status === 'signed-in');
  }, [status]);
  if (status === 'signed-out' || (status === 'loading' && !hint)) return <ProWelcome />;
  return <RequireListing>{(listing) => <Dashboard listing={listing} />}</RequireListing>;
}

const AVAILABILITY_STYLE: Record<Availability, string> = {
  available: 'border-brand bg-brand-tint text-brand',
  busy: 'border-warn bg-warn-tint text-warn',
  offline: 'border-line-strong bg-surface-3 text-ink',
};
const DOT: Record<Availability, string> = { available: 'bg-ok', busy: 'bg-warn', offline: 'bg-ink-3' };

function Dashboard({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const verified = listing.verificationStatus === 'verified';

  return (
    <PageContainer wide className="pb-10">
      <PageHeader title={t('work.title')} subtitle={listing.businessName} className="pb-5" />
      {!verified && <VerificationBanner listing={listing} />}
      <div className="gap-12 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
        <aside className="lg:order-2">
          <div className="lg:sticky lg:top-24">
            <AvailabilityControl listing={listing} />
            {verified && <AlertsCard audience="technician" className="mb-6" />}
            <div className="hidden lg:block">
              <Stats />
              <PackagesHint />
            </div>
          </div>
        </aside>
        <div className="min-w-0">
          {verified && <InboxSection listing={listing} />}
          <ActiveJobs />
          <Feed listing={listing} />
          <div className="mt-10 lg:hidden">
            <PackagesHint />
            <Stats />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

/** Jobs posted by clients, best matches first. */
function Feed({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const { data } = useWorkFeed();
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const list = data?.filter((j) => scope === 'all' || listing.specialties.includes(j.specialty));
  return (
    <section aria-labelledby="feed-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h2 id="feed-title" className="font-display text-[26px] leading-tight text-ink">
          {t('work.feedTitle')}
        </h2>
        <Segmented
          size="sm"
          label={t('work.feedTitle')}
          value={scope}
          onChange={setScope}
          options={[
            { value: 'mine', label: t('work.matching') },
            { value: 'all', label: t('work.all') },
          ]}
        />
      </div>
      {!list ? (
        <div className="space-y-8 pt-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={<Search className="size-6" aria-hidden="true" />} title={t('work.feedEmpty')} body={t('work.feedEmptyBody')} />
      ) : (
        <ul className="divide-y divide-line">
          {list.map((j) => (
            <li key={j.id}>
              <WorkCard job={j} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Shown until the professional has a first package. */
function PackagesHint() {
  const { t } = useI18n();
  const mine = useMyServices();
  if (!mine.data || mine.data.length > 0) return null;
  return (
    <section className="mb-8 rounded-xl bg-brand-tint p-5 lg:mt-6">
      <p className="text-[17px] font-semibold text-ink">{t('work.completeProfile')}</p>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{t('work.completeProfileBody')}</p>
      <ButtonLink href="/pro/services" size="sm" className="mt-4">
        {t('services.create')}
      </ButtonLink>
    </section>
  );
}

function VerificationBanner({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const s = listing.verificationStatus;
  const danger = s === 'rejected' || s === 'suspended';
  return (
    <section className={cn('mb-6 rounded-xl border p-4', danger ? 'border-danger/30 bg-danger/6' : 'border-warn/30 bg-warn-tint')}>
      <p className={cn('text-[15px] font-semibold', danger ? 'text-danger-soft' : 'text-warn')}>{t(`pro.verification.${s}`)}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{t(`pro.verificationBody.${s}`, { note: listing.verificationNote ?? '—' })}</p>
    </section>
  );
}

function AvailabilityControl({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const set = useAction((b, a: Availability) => b.pro.setAvailability(a), {
    success: (_) => null,
  });
  const current = set.isPending && set.variables ? set.variables : listing.availability;
  return (
    <section aria-labelledby="availability-title" className="mb-8">
      <SectionTitle id="availability-title">{t('pro.availabilityTitle')}</SectionTitle>
      <div role="radiogroup" aria-labelledby="availability-title" className="grid grid-cols-3 gap-2">
        {AVAILABILITY_STATUSES.map((a) => {
          const active = current === a;
          return (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={listing.verificationStatus === 'suspended'}
              onClick={() =>
                a !== listing.availability &&
                set.mutate(a, { onSuccess: () => toast.success(t('pro.availabilityChanged', { status: t(`availability.${a}`) })) })
              }
              className={cn(
                'flex h-14 items-center justify-center gap-2 rounded-lg border text-[14px] font-semibold transition-colors disabled:opacity-50',
                active ? AVAILABILITY_STYLE[a] : 'border-line-strong bg-white text-ink-2 hover:text-ink',
              )}
            >
              <span className={cn('size-2.5 rounded-full', active ? DOT[a] : 'bg-ink-3/50')} aria-hidden="true" />
              {t(`availability.${a}`)}
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-[14px] text-ink-3">{t(`pro.availabilityHelp.${current}`)}</p>
    </section>
  );
}

function InboxSection({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const inbox = useInbox(true);
  const seen = useRef<Set<string> | null>(null);

  // Ring the bell for requests that arrive while the dashboard is open.
  useEffect(() => {
    if (!inbox.data) return;
    const ids = new Set(inbox.data.map((i) => i.id));
    if (seen.current) {
      const fresh = inbox.data.filter((i) => !seen.current!.has(i.id));
      if (fresh.length) {
        const label = t('pro.newRequest', { category: t(`categories.${fresh[0]!.category}`) });
        toast(label);
        navigator.vibrate?.([200, 100, 200]);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
          new Notification('ONYX Pro', { body: label, icon: '/icons/pro-192.png' });
        }
      }
    }
    seen.current = ids;
  }, [inbox.data, t]);

  return (
    <section className="mb-10" aria-labelledby="inbox-title">
      <SectionTitle id="inbox-title">
        {t('work.urgentTitle')}
        {inbox.data && inbox.data.length > 0 && <span className="tabular ml-2 text-ink-3">{inbox.data.length}</span>}
      </SectionTitle>
      {inbox.data === undefined ? (
        <Skeleton className="h-44 w-full rounded-xl" />
      ) : inbox.data.length === 0 ? (
        <p className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-4 text-[15px] text-ink-2">
          <Inbox className="size-5 shrink-0 text-ink-3" aria-hidden="true" />
          {listing.availability === 'available' ? t('pro.inboxEmpty') : t('pro.inboxHiddenWhileOffline')}
        </p>
      ) : (
        <div className="space-y-3">
          {inbox.data.map((item) => (
            <InboxCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

function ActiveJobs() {
  const { t } = useI18n();
  const jobs = useJobs('active');
  if (!jobs.data?.length) return null;
  return (
    <section className="mb-8" aria-labelledby="jobs-title">
      <SectionTitle id="jobs-title">{t('pro.activeJobs')}</SectionTitle>
      <div className="divide-y divide-line rounded-xl border border-line px-4">
          {jobs.data.map((j) => {
            const step = nextTechnicianStep(j.status, j.agreedPrice);
            return (
              <div key={j.id}>
                <RequestRow request={j} href={`/pro/jobs/${j.id}`} who="driver" />
                {step && step !== 'accept' && <p className="-mt-2 pb-3 pl-[58px] text-[13px] font-medium text-brand">{t(`pro.steps.${step}`)}</p>}
              </div>
            );
          })}
      </div>
    </section>
  );
}

function Stats() {
  const { t } = useI18n();
  const fmt = useFormat();
  const stats = useProStats();
  const s = stats.data;
  const tiles = [
    { label: t('pro.stats.jobs'), value: s ? fmt.number(s.jobsThisMonth) : null },
    { label: t('pro.stats.revenue'), value: s ? fmt.money(s.revenueThisMonth) : null },
    { label: t('pro.stats.commission'), value: s ? fmt.money(s.commissionDue) : null },
    { label: t('pro.stats.rating'), value: s ? (s.ratingCount ? fmt.number(s.ratingAvg, 1) : '—') : null },
  ];
  return (
    <section aria-labelledby="stats-title">
      <SectionTitle id="stats-title">{t('pro.statsTitle')}</SectionTitle>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-xl border border-line p-5">
        {tiles.map((tile) => (
          <div key={tile.label}>
            <dt className="text-[13px] text-ink-3">{tile.label}</dt>
            <dd className="font-display tabular mt-0.5 text-[20px] text-ink">{tile.value ?? <Skeleton className="h-6 w-16" />}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
