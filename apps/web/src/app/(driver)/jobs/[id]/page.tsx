'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import type { JobDetail, ReceivedProposal } from '@onyx/core';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { errorMessage } from '@/lib/errors';
import { useFormat } from '@/lib/format';
import { nudgeInstall } from '@/lib/install';
import { useAction, useMyPost } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { PageContainer, PageHeader, PageSkeleton, RequireSession } from '@/components/page';
import { JOB_TONE, JobFacts, TechRating, VerifiedMark } from '@/components/market/cards';
import { MessageButton } from '@/components/market/message-button';
import { NearbyPros } from '@/components/market/suggestions';
import { CancelSheet } from '@/components/requests/cancel-sheet';
import { vehicleText } from '@/components/visit-fields';
import { Segmented } from '@/components/ui/choice';
import { Sheet } from '@/components/ui/sheet';
import { Avatar, EmptyState, Pill } from '@/components/ui/bits';
import { Button, ButtonLink } from '@/components/ui/button';

export default function JobPage() {
  const { t } = useI18n();
  return (
    <RequireSession title={t('jobs.title')} body={t('jobs.signInBody')}>
      <Job />
    </RequireSession>
  );
}

function Job() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { data } = useMyPost(id);
  if (data === undefined) return <PageSkeleton />;
  if (!data) {
    return (
      <PageContainer>
        <EmptyState title={t('jobs.notFound')} action={<ButtonLink href="/jobs">{t('jobs.title')}</ButtonLink>} />
      </PageContainer>
    );
  }
  return <JobView detail={data} />;
}

const SORTS = ['best', 'price', 'near'] as const;
type Sort = (typeof SORTS)[number];

const compare: Record<Sort, (a: ReceivedProposal, b: ReceivedProposal) => number> = {
  // A single 5-star review shouldn't outrank forty at 4.8.
  best: (a, b) => score(b) - score(a),
  price: (a, b) => a.price - b.price,
  near: (a, b) => a.distanceKm - b.distanceKm,
};
const score = (p: ReceivedProposal) => (p.technician.ratingAvg * p.technician.ratingCount + 4 * 5) / (p.technician.ratingCount + 5);

function JobView({ detail: { job, proposals } }: { detail: JobDetail }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const router = useRouter();
  const [sort, setSort] = useState<Sort>('best');
  const [hiring, setHiring] = useState<ReceivedProposal | null>(null);
  const [closing, setClosing] = useState(false);
  const hire = useAction((b, p: ReceivedProposal) => b.jobs.hire(p.id, p.price), { silentError: true });
  const close = useAction((b, _: void) => b.jobs.close(job.id), { success: t('jobs.closed') });

  const chosen = proposals.find((p) => p.status === 'accepted');
  const live = proposals
    .filter((p) => p.status === 'submitted' || p.status === 'shortlisted')
    .sort((a, b) => Number(b.status === 'shortlisted') - Number(a.status === 'shortlisted') || compare[sort](a, b));
  const declined = proposals.filter((p) => p.status === 'declined').length;

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader
        back="/jobs"
        title={job.title}
        className="pb-4"
        subtitle={
          <span className="flex flex-wrap items-center gap-3">
            <Pill tone={JOB_TONE[job.status]}>{t(`jobs.status.${job.status}`)}</Pill>
            <span>
              {t(`specialties.${job.specialty}`)}, {t('jobs.postedAgo', { time: fmt.ago(job.createdAt) }).toLowerCase()}
            </span>
          </span>
        }
      />
      <JobFacts job={job} className="text-[15px]" />
      <p className="mt-4 max-w-[70ch] text-[17px] leading-relaxed whitespace-pre-line text-ink">{job.description}</p>
      <p className="mt-3 text-[15px] text-ink-2">{vehicleText(t, job.vehicle)}</p>
      {job.status === 'open' && (
        <button type="button" onClick={() => setClosing(true)} className="mt-4 text-[15px] font-medium text-danger-soft underline-offset-4 hover:underline">
          {t('jobs.close')}
        </button>
      )}

      {chosen && (
        <section className="mt-8 flex flex-wrap items-center gap-4 rounded-xl bg-brand-tint p-5">
          <Avatar name={chosen.technician.businessName} photoUrl={chosen.technician.photoUrl} />
          <div className="min-w-0 flex-1">
            <p className="text-[18px] font-semibold text-ink">{chosen.technician.businessName}</p>
            <p className="tabular text-[15px] text-ink-2">
              {t('request.agreedPrice')} {fmt.money(chosen.price)}
            </p>
          </div>
          {job.requestId && <ButtonLink href={`/requests/${job.requestId}`} className="max-sm:w-full">{t('jobs.seeWork')}</ButtonLink>}
        </section>
      )}

      {job.status === 'open' && (
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <h2 className="font-display text-[26px] text-ink" aria-live="polite">
              {live.length ? tp('jobs.proposals', live.length) : t('jobs.waitingTitle')}
            </h2>
            {live.length > 1 && (
              <Segmented
                size="sm"
                label={t('jobs.sort')}
                value={sort}
                onChange={setSort}
                options={SORTS.map((s) => ({ value: s, label: t(`jobs.sorts.${s}`) }))}
              />
            )}
          </div>
          {live.length === 0 ? (
            <div className="pt-4">
              <p className="mb-6 max-w-[60ch] text-[16px] text-ink-2">{t('jobs.waitingBody')}</p>
              <NearbyPros />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {live.map((p) => (
                <li key={p.id}>
                  <Proposal proposal={p} onHire={() => setHiring(p)} />
                </li>
              ))}
            </ul>
          )}
          {declined > 0 && <p className="mt-4 text-[14px] text-ink-3">{tp('jobs.declinedCount', declined)}</p>}
        </section>
      )}

      <Sheet
        open={!!hiring}
        onClose={() => setHiring(null)}
        title={hiring ? t('jobs.hireTitle', { name: hiring.technician.businessName }) : ''}
        description={hiring ? t('jobs.hireBody', { amount: fmt.money(hiring.price) }) : ''}
      >
        <Button
          size="lg"
          className="w-full"
          loading={hire.isPending}
          onClick={() =>
            hiring &&
            hire.mutate(hiring, {
              onSuccess: (request) => {
                toast.success(t('jobs.hired'));
                router.push(`/requests/${request.id}`);
                nudgeInstall();
              },
              onError: (e) => {
                setHiring(null);
                toast.error(isBackendError(e) && e.code === 'conflict' ? t('jobs.changed') : errorMessage(t, e));
              },
            })
          }
        >
          {t('jobs.hireConfirm')}
        </Button>
      </Sheet>
      <CancelSheet
        open={closing}
        onClose={() => setClosing(false)}
        title={t('jobs.closeTitle')}
        description={t('jobs.closeBody')}
        withReasons={false}
        loading={close.isPending}
        onConfirm={() => close.mutate(undefined, { onSuccess: () => setClosing(false) })}
      />
    </PageContainer>
  );
}

function Proposal({ proposal: p, onHire }: { proposal: ReceivedProposal; onHire: () => void }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const x = p.technician;
  const starred = p.status === 'shortlisted';
  const shortlist = useAction((b, on: boolean) => b.jobs.shortlist(p.id, on));
  const decline = useAction((b, _: void) => b.jobs.decline(p.id), { success: t('jobs.declined') });
  return (
    <article className="py-6">
      <div className="flex gap-4">
        <Avatar name={x.businessName} photoUrl={x.photoUrl} className="max-sm:size-12" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-1.5 text-[18px] leading-snug font-semibold text-ink">
                <Link href={`/technicians/${x.id}`} className="truncate hover:underline">
                  {x.businessName}
                </Link>
                {x.verificationStatus === 'verified' && <VerifiedMark />}
              </h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[14px] text-ink-2">
                <TechRating technician={x} />
                <span className="tabular">{tp('technicians.jobs', x.jobsCompleted)}</span>
                <span className="tabular">{fmt.distance(p.distanceKm)}</span>
              </p>
            </div>
            <button
              type="button"
              aria-pressed={starred}
              aria-label={starred ? t('jobs.shortlisted') : t('jobs.shortlist')}
              title={starred ? t('jobs.shortlisted') : t('jobs.shortlist')}
              disabled={shortlist.isPending}
              onClick={() => shortlist.mutate(!starred)}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-brand hover:bg-brand-tint"
            >
              <Heart className={cn('size-[18px]', starred && 'fill-brand')} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-[15px] text-ink-2 max-sm:-ml-16">
            <span className="tabular mr-3 text-[20px] font-semibold text-ink max-sm:block">{fmt.money(p.price)}</span>
            {t(`jobs.start.${p.start}`)}, {tp('jobs.duration', p.durationHours)}
          </p>
          <p className="mt-2 max-w-[66ch] max-sm:-ml-16 text-[16px] leading-relaxed whitespace-pre-line text-ink">{p.message}</p>
          <div className="mt-4 flex items-center gap-2 max-sm:-ml-16 max-sm:gap-1">
            <Button onClick={onHire}>{t('jobs.hire')}</Button>
            <MessageButton target={{ technicianId: x.id }} label={t('jobs.message')} />
            <Button variant="ghost" loading={decline.isPending} onClick={() => decline.mutate()}>
              {t('jobs.decline')}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
