'use client';

import Link from 'next/link';
import type { JobListing } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { JobFacts } from '../market/cards';
import { Pill } from '../ui/bits';

/** An open job in the professional's feed. */
export function WorkCard({ job: j }: { job: JobListing }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const sent = j.myProposal && j.myProposal.status !== 'withdrawn';
  return (
    <article className="group relative py-6 hover:bg-surface-2/60 sm:-mx-4 sm:rounded-xl sm:px-4">
      <p className="text-[14px] text-ink-3">{t('jobs.postedAgo', { time: fmt.ago(j.createdAt) })}</p>
      <h3 className="mt-1 text-[20px] leading-snug font-semibold text-ink">
        <Link href={`/pro/work/${j.id}`} className="group-hover:text-brand group-hover:underline after:absolute after:inset-0">
          {j.title}
        </Link>
      </h3>
      <JobFacts job={j} distanceKm={j.distanceKm} className="mt-1.5" />
      <p className="mt-3 line-clamp-2 max-w-[70ch] text-[16px] leading-relaxed text-ink-2">{j.description}</p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <Pill>{t(`specialtyShort.${j.specialty}`)}</Pill>
        {sent && <Pill tone="ok">{t('work.sent')}</Pill>}
        <span className="tabular text-[14px] text-ink-3">{j.proposalCount ? tp('jobs.proposals', j.proposalCount) : t('jobs.noProposals')}</span>
      </div>
    </article>
  );
}
