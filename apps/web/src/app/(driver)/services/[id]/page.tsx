'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Check } from 'lucide-react';
import type { ServiceListing, ServiceTierId } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useService } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { Photo, TechRating, VerifiedMark, specialtyPhoto } from '@/components/market/cards';
import { MessageButton } from '@/components/market/message-button';
import { useCenter } from '@/components/market/suggestions';
import { AvailabilityPill } from '@/components/technicians/availability';
import { Avatar, EmptyState } from '@/components/ui/bits';
import { ButtonLink } from '@/components/ui/button';

export default function ServicePage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { data } = useService(id, useCenter());
  if (data === undefined) return <PageSkeleton />;
  if (!data) {
    return (
      <PageContainer>
        <EmptyState title={t('services.notFound')} action={<ButtonLink href="/services">{t('services.title')}</ButtonLink>} />
      </PageContainer>
    );
  }
  return <Service service={data} />;
}

function Service({ service: s }: { service: ServiceListing }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const x = s.technician;
  // The middle option is the one most people compare against.
  const [chosen, setChosen] = useState<ServiceTierId>((s.tiers[1] ?? s.tiers[0]!).id);
  const tier = s.tiers.find((v) => v.id === chosen) ?? s.tiers[0]!;

  return (
    <PageContainer wide>
      <PageHeader title="" back="/services" className="pb-0 sm:pt-6" />
      <div className="gap-14 lg:grid lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <h1 className="font-display text-[30px] leading-[1.08] text-ink sm:text-[42px]">{s.title}</h1>
          <Link href={`/technicians/${x.id}`} className="group mt-4 flex items-center gap-3">
            <Avatar name={x.businessName} photoUrl={x.photoUrl} size="sm" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-[16px] font-semibold text-ink group-hover:underline">
                <span className="truncate">{x.businessName}</span>
                {x.verificationStatus === 'verified' && <VerifiedMark />}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 text-[14px] text-ink-2">
                <TechRating technician={x} />
                {s.ordersCount > 0 && <span className="tabular">{tp('services.orders', s.ordersCount)}</span>}
                <span className="tabular">{fmt.distance(s.distanceKm)}</span>
              </span>
            </span>
          </Link>
          <div className="mt-6 aspect-[16/9] overflow-hidden rounded-xl bg-surface-2">
            <Photo src={specialtyPhoto(s.specialty)} eager />
          </div>
        </div>

        <aside className="mt-6 lg:row-span-2 lg:mt-0">
          <div className="overflow-hidden rounded-xl border border-line lg:sticky lg:top-24">
            {s.tiers.length > 1 && (
              <div role="radiogroup" aria-label={t('services.compare')} className="flex border-b border-line">
                {s.tiers.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={v.id === tier.id}
                    onClick={() => setChosen(v.id)}
                    className={cn('flex-1 border-b-2 py-4 text-[15px] font-semibold', v.id === tier.id ? 'border-brand bg-white text-brand' : 'border-transparent bg-surface-2 text-ink-2 hover:text-ink')}
                  >
                    {t(`services.tiers.${v.id}`)}
                  </button>
                ))}
              </div>
            )}
            <div className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[17px] font-semibold text-ink">{tier.title}</p>
                <p className="font-display tabular shrink-0 text-[26px] text-ink">{fmt.money(tier.price)}</p>
              </div>
              <p className="mt-1 text-[15px] text-ink-2">{tp('services.hours', tier.durationHours)}</p>
              <ul className="mt-5 space-y-2.5">
                {tier.includes.map((line) => (
                  <li key={line} className="flex gap-2.5 text-[15px] leading-snug text-ink">
                    <Check className="mt-0.5 size-[18px] shrink-0 text-brand" aria-hidden="true" />
                    {line}
                  </li>
                ))}
              </ul>
              <ButtonLink href={`/services/${s.id}/order?tier=${tier.id}`} size="lg" className="mt-6 w-full">
                {t('services.order', { amount: fmt.money(tier.price) })}
              </ButtonLink>
              <MessageButton target={{ technicianId: x.id }} label={t('services.ask')} variant="ghost" className="mt-2 w-full" />
              <p className="mt-3 text-[14px] leading-snug text-ink-3">{t('services.orderHelp')}</p>
            </div>
          </div>
        </aside>

        <div className="mt-10 min-w-0 lg:mt-0">
          <h2 className="font-display text-[26px] text-ink">{t('services.about')}</h2>
          <p className="mt-3 max-w-[68ch] text-[17px] leading-relaxed whitespace-pre-line text-ink-2">{s.description}</p>

          <h2 className="font-display mt-10 text-[26px] text-ink">{t('services.aboutPro')}</h2>
          <div className="mt-4 flex items-start gap-5">
            <Avatar name={x.businessName} photoUrl={x.photoUrl} size="lg" />
            <div className="min-w-0">
              <Link href={`/technicians/${x.id}`} className="text-[18px] font-semibold text-ink hover:underline">
                {x.businessName}
              </Link>
              <p className="text-[15px] text-ink-2">
                {x.ownerName}
                {x.area ? `, ${x.area}` : ''}
              </p>
              <AvailabilityPill technician={x} className="mt-2" />
              {x.bio && <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">{x.bio}</p>}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
