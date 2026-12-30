'use client';

import Link from 'next/link';
import { MapPin, Truck } from 'lucide-react';
import type { TechnicianWithDistance } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { cn } from '@/lib/utils';
import { TechRating, VerifiedMark } from '../market/cards';
import { Avatar, Pill } from '../ui/bits';
import { AvailabilityPill } from './availability';
import { ContactActions } from './contact-actions';

/**
 * One professional in a list. Distance sits on the right like a kilometre marker:
 * it's what a stranded driver scans for first.
 */
export function TechnicianRow({
  technician,
  offline = false,
  compact = false,
  highlight = false,
  onFocus,
}: {
  technician: TechnicianWithDistance;
  offline?: boolean;
  compact?: boolean;
  highlight?: boolean;
  onFocus?: () => void;
}) {
  const { t, tp } = useI18n();
  const fmt = useFormat();

  return (
    <article className={cn('group relative py-6 transition-colors sm:px-4', highlight && 'bg-surface-2/60 sm:rounded-xl')} onMouseEnter={onFocus} aria-label={technician.businessName}>
      <div className="flex gap-4">
        <Avatar name={technician.businessName} photoUrl={technician.photoUrl} size="md" className="sm:size-[72px] sm:text-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-1.5 text-[18px] leading-snug font-semibold text-ink">
                <Link href={`/technicians/${technician.id}`} className="truncate group-hover:underline after:absolute after:inset-0">
                  {technician.businessName}
                </Link>
                {technician.verificationStatus === 'verified' && <VerifiedMark />}
              </h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[14px] text-ink-2">
                <TechRating technician={technician} />
                {technician.jobsCompleted > 0 && <span className="tabular">{tp('technicians.jobs', technician.jobsCompleted)}</span>}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-display tabular text-[20px] leading-none text-ink">{fmt.distance(technician.distanceKm)}</p>
              {technician.mobileService && !offline && <p className="tabular mt-1 text-[13px] text-ink-3">{t('technicians.eta', { duration: fmt.eta(technician.distanceKm) })}</p>}
            </div>
          </div>

          {!compact && technician.bio && <p className="mt-2 line-clamp-2 max-w-[62ch] text-[15px] leading-relaxed text-ink-2">{technician.bio}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AvailabilityPill technician={technician} offline={offline} />
            {technician.specialties.slice(0, 3).map((s) => (
              <Pill key={s}>{t(`specialtyShort.${s}`)}</Pill>
            ))}
            {technician.area && (
              <span className="inline-flex items-center gap-1 text-[14px] text-ink-3">
                <MapPin className="size-3.5" aria-hidden="true" />
                {technician.area}
              </span>
            )}
            {technician.hasTowTruck && (
              <span className="inline-flex items-center gap-1 text-[14px] text-ink-3">
                <Truck className="size-3.5" aria-hidden="true" />
                {t('technicians.towTruck')}
              </span>
            )}
          </div>

          {!compact && <ContactActions technician={technician} className="relative z-10 mt-4" showRequest={!offline} showSms={offline} />}
        </div>
      </div>
    </article>
  );
}
