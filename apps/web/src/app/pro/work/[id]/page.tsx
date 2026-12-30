'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { COMMISSION_RATE, PROPOSAL_STARTS, proposalInputSchema, type JobListing, type ProposalInput, type ProposalStart, type TechnicianPrivate } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { issueMessages } from '@/lib/errors';
import { useAction, useWorkListing } from '@/lib/queries';
import { Facts, PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { JobFacts } from '@/components/market/cards';
import { showFirstError } from '@/components/market/form-section';
import { MessageButton } from '@/components/market/message-button';
import { PROPOSAL_TONE } from '@/components/pro/proposal-tone';
import { RequireListing } from '@/components/pro/require-listing';
import { vehicleText } from '@/components/visit-fields';
import { Segmented } from '@/components/ui/choice';
import { EmptyState, Pill } from '@/components/ui/bits';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input, MoneyInput, Textarea } from '@/components/ui/field';
import type { MapMarker } from '@/components/map/onyx-map';

const OnyxMap = dynamic(() => import('@/components/map/onyx-map'), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

export default function WorkPage() {
  return <RequireListing>{(listing) => <Work listing={listing} />}</RequireListing>;
}

function Work({ listing }: { listing: TechnicianPrivate }) {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { data } = useWorkListing(id);
  if (data === undefined) return <PageSkeleton />;
  if (!data) {
    return (
      <PageContainer>
        <EmptyState title={t('work.closedToYou')} action={<ButtonLink href="/pro">{t('work.title')}</ButtonLink>} />
      </PageContainer>
    );
  }
  return <WorkView job={data} listing={listing} />;
}

function WorkView({ job: j, listing }: { job: JobListing; listing: TechnicianPrivate }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const [editing, setEditing] = useState(false);
  const mine = j.myProposal;
  const live = mine && (mine.status === 'submitted' || mine.status === 'shortlisted') ? mine : null;
  const canPropose = j.status === 'open' && listing.verificationStatus === 'verified' && (!mine || mine.status === 'withdrawn' || !!live);
  const withdraw = useAction((b, id: string) => b.jobs.withdraw(id), { success: t('work.withdrawn') });
  const markers = useMemo<MapMarker[]>(() => [{ id: 'job', point: j.approxLocation, kind: 'driver' }], [j.approxLocation]);

  return (
    <PageContainer wide className="pb-8">
      <PageHeader
        back="/pro"
        title={j.title}
        className="pb-4"
        subtitle={`${t(`specialties.${j.specialty}`)}, ${t('jobs.postedAgo', { time: fmt.ago(j.createdAt) }).toLowerCase()}`}
      />
      <div className="gap-14 lg:grid lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <JobFacts job={j} distanceKm={j.distanceKm} className="text-[16px]" />
          <p className="mt-5 max-w-[70ch] text-[17px] leading-relaxed whitespace-pre-line text-ink">{j.description}</p>
          <Facts
            className="mt-7"
            items={[
              { label: t('work.client'), value: j.clientName },
              { label: t('request.vehicle'), value: vehicleText(t, j.vehicle) },
              { label: t('nav.proposals'), value: j.proposalCount ? tp('jobs.proposals', j.proposalCount) : t('jobs.noProposals') },
            ]}
          />
          <div className="mt-6 overflow-hidden rounded-xl border border-line">
            <div className="h-52">
              <OnyxMap center={j.approxLocation} zoom={13} markers={markers} label={t('request.place')} />
            </div>
            <p className="border-t border-line px-4 py-3 text-[14px] text-ink-2">{t('work.approx')}</p>
          </div>
        </div>

        <aside className="mt-8 lg:mt-0">
          <div className="rounded-xl border border-line p-5 sm:p-6 lg:sticky lg:top-24">
            {live && !editing ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-[24px] text-ink">{t('work.yourProposal')}</h2>
                  <Pill tone={PROPOSAL_TONE[live.status]}>{t(`work.status.${live.status}`)}</Pill>
                </div>
                <p className="tabular mt-3 text-[22px] font-semibold text-ink">{fmt.money(live.price)}</p>
                <p className="text-[15px] text-ink-2">
                  {t(`work.starts.${live.start}`)}, {tp('jobs.duration', live.durationHours)}
                </p>
                <p className="mt-3 text-[16px] leading-relaxed whitespace-pre-line text-ink">{live.message}</p>
                <div className="mt-5 space-y-2">
                  <MessageButton target={{ jobId: j.id }} base="/pro/messages" label={t('pro.writeDriver')} variant="primary" className="w-full" />
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => setEditing(true)}>
                      {t('common.edit')}
                    </Button>
                    <Button variant="ghost" loading={withdraw.isPending} onClick={() => withdraw.mutate(live.id)}>
                      {t('work.withdraw')}
                    </Button>
                  </div>
                </div>
              </>
            ) : canPropose ? (
              <ProposalForm job={j} onDone={() => setEditing(false)} onCancel={editing ? () => setEditing(false) : undefined} />
            ) : (
              <p className="text-[16px] text-ink-2">
                {mine && mine.status !== 'withdrawn' ? t(`work.status.${mine.status}`) : j.status === 'open' ? t('work.notVerified') : t('work.closedToYou')}
              </p>
            )}
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}

function ProposalForm({ job, onDone, onCancel }: { job: JobListing; onDone: () => void; onCancel?: () => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const before = job.myProposal;
  const [price, setPrice] = useState<number | null>(before?.price ?? job.budget);
  const [start, setStart] = useState<ProposalStart>(before?.start ?? 'today');
  const [hours, setHours] = useState(String(before?.durationHours ?? 2));
  const [message, setMessage] = useState(before?.message ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const propose = useAction((b, input: ProposalInput) => b.jobs.propose(job.id, input), { success: t('work.submitted') });
  const fee = Math.round((price ?? 0) * COMMISSION_RATE);

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = proposalInputSchema.safeParse({ price: price ?? 0, start, durationHours: Number(hours), message });
        if (!parsed.success) {
          setErrors(issueMessages(t, parsed.error.issues));
          showFirstError();
          return;
        }
        setErrors({});
        propose.mutate(parsed.data, { onSuccess: onDone });
      }}
    >
      <h2 className="font-display text-[24px] text-ink">{t('work.proposeTitle')}</h2>
      <Field label={t('work.price')} hint={t('work.priceHelp')} error={errors.price}>
        {(p) => <MoneyInput {...p} value={price} onChange={setPrice} />}
      </Field>
      {!!price && (
        <dl className="tabular space-y-1.5 rounded-lg bg-surface-2 px-4 py-3 text-[15px]">
          <div className="flex justify-between gap-4 text-ink-2">
            <dt>{t('work.fee')}</dt>
            <dd>− {fmt.money(fee)}</dd>
          </div>
          <div className="flex justify-between gap-4 font-semibold text-ink">
            <dt>{t('work.youGet')}</dt>
            <dd>{fmt.money(price - fee)}</dd>
          </div>
        </dl>
      )}
      <div>
        <p className="mb-1.5 text-[15px] font-medium text-ink">{t('work.startLabel')}</p>
        <Segmented size="sm" label={t('work.startLabel')} value={start} onChange={setStart} options={PROPOSAL_STARTS.map((v) => ({ value: v, label: t(`work.starts.${v}`) }))} />
      </div>
      <Field label={t('work.durationLabel')} error={errors.durationHours}>
        {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={200} value={hours} onChange={(e) => setHours(e.target.value)} />}
      </Field>
      <Field label={t('work.messageLabel')} error={errors.message}>
        {(p) => <Textarea {...p} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('work.messagePlaceholder')} maxLength={1000} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={propose.isPending}>
        {onCancel ? t('work.update') : t('work.submit')}
      </Button>
      {onCancel && (
        <Button variant="ghost" className="w-full" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      )}
    </form>
  );
}
