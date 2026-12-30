'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { isActive } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useMyRequests } from '@/lib/queries';
import { cn } from '@/lib/utils';

/** The driver's live job, pinned above everything else on the home screen. */
export function ActiveRequestBanner({ className }: { className?: string }) {
  const { t } = useI18n();
  const { data } = useMyRequests();
  const active = data?.find((r) => isActive(r.status));
  if (!active) return null;
  return (
    <Link
      href={`/requests/${active.id}`}
      className={cn('flex items-center gap-4 rounded-xl bg-brand-tint p-4 transition-colors hover:bg-brand/15', className)}
    >
      <span className="relative grid size-3 shrink-0 place-items-center" aria-hidden="true">
        <span className="absolute size-3 rounded-full bg-brand/50 animate-pulse-ring" />
        <span className="size-2.5 rounded-full bg-brand" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-ink-3">{t('home.activeRequest')}</span>
        <span className="block truncate text-[16px] font-semibold text-ink">
          {t(`request.status.${active.status}`)}
          {active.technicianName ? `, ${active.technicianName}` : ''}
        </span>
        <span className="tabular block text-xs text-ink-3">{active.code}</span>
      </span>
      <ChevronRight className="size-5 text-brand" aria-hidden="true" />
    </Link>
  );
}
