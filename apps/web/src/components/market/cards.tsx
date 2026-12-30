'use client';

import Link from 'next/link';
import { BadgeCheck, MapPin } from 'lucide-react';
import { effectiveAvailability, startingPrice, type JobPost, type ServiceListing, type ServiceOffer, type Specialty, type Technician, type TechnicianWithDistance } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Avatar, Pill, Rating, Skeleton, type Tone } from '../ui/bits';

export const specialtyPhoto = (s: Specialty) => `/photos/cat-${s}.webp`;

export function Photo({ src, className, eager = false }: { src: string; className?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed
  return <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" className={cn('size-full object-cover', className)} />;
}

export function TechRating({ technician: x, className }: { technician: Pick<Technician, 'ratingAvg' | 'ratingCount'>; className?: string }) {
  const { t } = useI18n();
  return x.ratingCount > 0 ? <Rating value={x.ratingAvg} count={`(${x.ratingCount})`} className={className} /> : <span className={cn('text-[14px] text-ink-3', className)}>{t('technicians.newcomer')}</span>;
}

export function VerifiedMark({ className }: { className?: string }) {
  const { t } = useI18n();
  return <BadgeCheck className={cn('size-[18px] shrink-0 fill-brand text-white', className)} aria-label={t('technicians.verified')} />;
}

/** A professional, photo first. For the landing page and suggestions. */
export function ProCard({ technician: x }: { technician: TechnicianWithDistance }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const available = effectiveAvailability(x, new Date()) === 'available';
  return (
    <article className="group relative">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface-2">
        {x.photoUrl ? <Photo src={x.photoUrl} /> : <Avatar name={x.businessName} size="xl" className="absolute inset-0 m-auto" />}
        {available && (
          <Pill tone="white" dot className="absolute bottom-2.5 left-2.5">
            {t('availability.available')}
          </Pill>
        )}
      </div>
      <h3 className="mt-3 flex items-center gap-1.5 text-[17px] font-semibold text-ink">
        <Link href={`/technicians/${x.id}`} className="truncate group-hover:underline after:absolute after:inset-0">
          {x.businessName}
        </Link>
        {x.verificationStatus === 'verified' && <VerifiedMark />}
      </h3>
      <p className="truncate text-[15px] text-ink-2">{x.specialties.slice(0, 2).map((s) => t(`specialtyShort.${s}`)).join(', ')}</p>
      <div className="mt-1 flex items-center gap-3 text-[14px] text-ink-2">
        <TechRating technician={x} />
        <span className="tabular">{fmt.distance(x.distanceKm)}</span>
      </div>
    </article>
  );
}

/** A fixed-price package: photo of the trade, who does it, what it costs. */
export function ServiceCard({ service: s, technician }: { service: ServiceListing | ServiceOffer; technician?: Technician }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const pro = 'technician' in s ? s.technician : technician;
  return (
    <article className="group relative flex h-full flex-col">
      <div className="aspect-[16/10] overflow-hidden rounded-xl bg-surface-2">
        <Photo src={specialtyPhoto(s.specialty)} className="transition-transform duration-500 group-hover:scale-[1.03]" />
      </div>
      {pro && 'technician' in s && (
        <div className="mt-3 flex items-center gap-2">
          <Avatar name={pro.businessName} photoUrl={pro.photoUrl} size="xs" />
          <span className="truncate text-[14px] font-medium text-ink">{pro.businessName}</span>
          {'distanceKm' in s && <span className="tabular ml-auto shrink-0 text-[13px] text-ink-3">{fmt.distance(s.distanceKm)}</span>}
        </div>
      )}
      <h3 className="mt-2 line-clamp-2 text-[16px] leading-snug text-ink">
        <Link href={`/services/${s.id}`} className="group-hover:underline after:absolute after:inset-0">
          {s.title}
        </Link>
      </h3>
      {pro && 'technician' in s && <TechRating technician={pro} className="mt-1" />}
      <p className="tabular mt-1.5 text-[16px] font-semibold text-ink">{t('services.from', { amount: fmt.money(startingPrice(s)) })}</p>
    </article>
  );
}

export const JOB_TONE: Record<JobPost['status'], Tone> = { open: 'ok', hired: 'blue', closed: 'neutral' };

/** Budget, timing and place of a job, in one readable line. */
export function JobFacts({ job, distanceKm, className }: { job: JobPost; distanceKm?: number; className?: string }) {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-ink-2', className)}>
      <span className="tabular font-semibold text-ink">{job.budget ? t('jobs.budgetValue', { amount: fmt.money(job.budget) }) : t('jobs.budgetOpen')}</span>
      <span>{t(`jobs.timing.${job.timing}`)}</span>
      {job.placeLabel && (
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden="true" />
          {job.placeLabel}
          {distanceKm !== undefined && <span className="tabular">({fmt.distance(distanceKm)})</span>}
        </span>
      )}
    </div>
  );
}

export function JobRow({ job }: { job: JobPost }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  return (
    <Link href={`/jobs/${job.id}`} className="group flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:gap-6">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2.5">
          <span className="text-[18px] leading-snug font-semibold text-ink group-hover:underline">{job.title}</span>
          <Pill tone={JOB_TONE[job.status]}>{t(`jobs.status.${job.status}`)}</Pill>
        </span>
        <span className="mt-1 block text-[14px] text-ink-3">
          {t(`specialtyShort.${job.specialty}`)}, {t('jobs.postedAgo', { time: fmt.ago(job.createdAt) }).toLowerCase()}
        </span>
      </span>
      {job.status === 'open' && (
        <span className={cn('tabular shrink-0 text-[15px]', job.proposalCount ? 'font-semibold text-brand' : 'text-ink-3')}>
          {job.proposalCount ? tp('jobs.proposals', job.proposalCount) : t('jobs.noProposals')}
        </span>
      )}
    </Link>
  );
}

export function CardGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-[4/3] w-full rounded-xl" />
          <Skeleton className="mt-3 h-4 w-2/3" />
          <Skeleton className="mt-2 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}
