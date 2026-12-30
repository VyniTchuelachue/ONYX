'use client';

import Link from 'next/link';
import { FileText } from 'lucide-react';
import type { SentProposal } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useSentProposals } from '@/lib/queries';
import { PageContainer, PageHeader } from '@/components/page';
import { PROPOSAL_TONE } from '@/components/pro/proposal-tone';
import { RequireListing } from '@/components/pro/require-listing';
import { EmptyState, Pill, SectionTitle, Skeleton } from '@/components/ui/bits';
import { ButtonLink } from '@/components/ui/button';

export default function ProposalsPage() {
  return <RequireListing>{() => <Proposals />}</RequireListing>;
}

function Proposals() {
  const { t } = useI18n();
  const { data } = useSentProposals();
  const pending = data?.filter((p) => p.status === 'submitted' || p.status === 'shortlisted') ?? [];
  const past = data?.filter((p) => !pending.includes(p)) ?? [];
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title={t('work.proposalsTitle')} />
      {!data ? (
        <div className="space-y-6">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState icon={<FileText className="size-6" aria-hidden="true" />} title={t('work.proposalsEmpty')} action={<ButtonLink href="/pro">{t('work.title')}</ButtonLink>} />
      ) : (
        <>
          <List title={t('work.proposalsActive')} items={pending} />
          <List title={t('work.proposalsPast')} items={past} />
        </>
      )}
    </PageContainer>
  );
}

function List({ title, items }: { title: string; items: SentProposal[] }) {
  const { t } = useI18n();
  const fmt = useFormat();
  if (!items.length) return null;
  return (
    <section className="mb-10">
      <SectionTitle className="mb-1">{title}</SectionTitle>
      <ul className="divide-y divide-line">
        {items.map((p) => (
          <li key={p.id}>
            <Link href={p.status === 'accepted' && p.job.requestId ? `/pro/jobs/${p.job.requestId}` : `/pro/work/${p.jobId}`} className="group flex items-start justify-between gap-5 py-5">
              <span className="min-w-0">
                <span className="block text-[18px] leading-snug font-semibold text-ink group-hover:underline">{p.job.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-ink-3">
                  <Pill tone={PROPOSAL_TONE[p.status]}>{t(`work.status.${p.status}`)}</Pill>
                  {p.job.placeLabel && <span>{p.job.placeLabel}</span>}
                  <span>{fmt.ago(p.createdAt)}</span>
                </span>
              </span>
              <span className="tabular shrink-0 text-[17px] font-semibold text-ink">{fmt.money(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
