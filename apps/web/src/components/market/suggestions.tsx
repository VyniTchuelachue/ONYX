'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { DOUALA_CENTER, SPECIALTIES, availabilityRank, effectiveAvailability } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useLocation } from '@/lib/location';
import { useNearby, useServices } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { CardGridSkeleton, Photo, ProCard, ServiceCard, specialtyPhoto } from './cards';

export function Block({ title, body, href, linkLabel, children, className }: { title: ReactNode; body?: ReactNode; href?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[60ch]">
          <h2 className="font-display text-[26px] leading-[1.1] text-ink sm:text-[34px]">{title}</h2>
          {body && <p className="mt-2 text-[16px] text-ink-2">{body}</p>}
        </div>
        {href && (
          <Link href={href} className="text-[16px] font-medium text-brand underline-offset-4 hover:underline">
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Cards that scroll sideways on phones and line up on computers. */
const RAIL = 'scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:px-0 lg:grid-cols-4';
const RAIL_ITEM = 'w-[232px] shrink-0 snap-start sm:w-auto';

export function useCenter() {
  const { position } = useLocation();
  return position ? { lat: position.lat, lng: position.lng } : DOUALA_CENTER;
}

export function NearbyPros({ count = 4, exclude }: { count?: number; exclude?: string }) {
  const { t } = useI18n();
  const nearby = useNearby({ center: useCenter(), radiusKm: 30, limit: 60 });
  const now = new Date();
  const list = nearby.data
    ?.filter((x) => x.id !== exclude)
    .sort((a, b) => availabilityRank(effectiveAvailability(a, now)) - availabilityRank(effectiveAvailability(b, now)) || Number(!!b.photoUrl) - Number(!!a.photoUrl) || b.ratingAvg - a.ratingAvg)
    .slice(0, count);
  if (nearby.isError || list?.length === 0) return <p className="text-[15px] text-ink-3">{t('home.nearbyEmpty')}</p>;
  if (!list) return <CardGridSkeleton className={cn(RAIL, '[&>*]:w-[232px] [&>*]:shrink-0 sm:[&>*]:w-auto')} />;
  return (
    <ul className={RAIL}>
      {list.map((x) => (
        <li key={x.id} className={RAIL_ITEM}>
          <ProCard technician={x} />
        </li>
      ))}
    </ul>
  );
}

export function PopularServices({ count = 4 }: { count?: number }) {
  const { t } = useI18n();
  const services = useServices({ center: useCenter(), limit: 40 });
  // The most ordered of each trade first, so the row shows the variety.
  const seen = new Set<string>();
  const ranked = services.data?.slice().sort((a, b) => b.ordersCount - a.ordersCount);
  const best = ranked?.filter((s) => !seen.has(s.specialty) && !!seen.add(s.specialty));
  const list = ranked && best ? [...best, ...ranked.filter((s) => !best.includes(s))].slice(0, count) : undefined;
  if (services.isError || list?.length === 0) return <p className="text-[15px] text-ink-3">{t('services.empty')}</p>;
  if (!list) return <CardGridSkeleton className={cn(RAIL, '[&>*]:w-[232px] [&>*]:shrink-0 sm:[&>*]:w-auto')} />;
  return (
    <ul className={RAIL}>
      {list.map((s) => (
        <li key={s.id} className={RAIL_ITEM}>
          <ServiceCard service={s} />
        </li>
      ))}
    </ul>
  );
}

export function CategoryTiles() {
  const { t } = useI18n();
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {SPECIALTIES.map((s) => (
        <li key={s}>
          <Link href={`/technicians?specialty=${s}`} className="group block overflow-hidden rounded-xl border border-line bg-white hover:border-brand">
            <span className="block aspect-[4/3] overflow-hidden bg-surface-2">
              <Photo src={specialtyPhoto(s)} className="transition-transform duration-500 group-hover:scale-[1.04]" />
            </span>
            <span className="block px-3.5 py-3 text-[15px] leading-snug font-medium text-ink group-hover:text-brand sm:px-4 sm:py-4 sm:text-[17px]">{t(`specialties.${s}`)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
