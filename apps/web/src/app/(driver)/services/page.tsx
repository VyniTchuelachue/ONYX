'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useState } from 'react';
import { PackageSearch, Search } from 'lucide-react';
import { SPECIALTIES, type Specialty } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useServices } from '@/lib/queries';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { LocationButton } from '@/components/location-button';
import { CardGridSkeleton, ServiceCard } from '@/components/market/cards';
import { useCenter } from '@/components/market/suggestions';
import { Chip } from '@/components/ui/choice';
import { EmptyState } from '@/components/ui/bits';
import { ButtonLink } from '@/components/ui/button';

export default function ServicesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Services />
    </Suspense>
  );
}

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4';

function Services() {
  const { t, tp } = useI18n();
  const params = useSearchParams();
  const wanted = params.get('specialty') as Specialty;
  const [specialty, setSpecialty] = useState<Specialty | null>(SPECIALTIES.includes(wanted) ? wanted : null);
  // Arriving again from the header search replaces what was typed here.
  const fromUrl = params.get('q') ?? '';
  const [typed, setTyped] = useState({ text: fromUrl, from: fromUrl });
  const text = typed.from === fromUrl ? typed.text : fromUrl;
  const { data } = useServices({ center: useCenter(), specialty, text: useDeferredValue(text.trim()) || null, limit: 60 });

  return (
    <PageContainer wide>
      <PageHeader title={t('services.title')} subtitle={t('landing.servicesBody')} action={<LocationButton className="hidden sm:inline-flex" />} className="pb-5" />
      <label className="relative block">
        <span className="sr-only">{t('landing.search')}</span>
        <Search className="pointer-events-none absolute top-1/2 left-4.5 size-[18px] -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          type="search"
          value={text}
          onChange={(e) => setTyped({ text: e.target.value, from: fromUrl })}
          placeholder={t('services.searchPlaceholder')}
          className="h-12 w-full rounded-full border border-line-strong bg-white pr-4 pl-11 text-[16px] text-ink placeholder:text-ink-3 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
        />
      </label>
      <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip pressed={specialty === null} onClick={() => setSpecialty(null)}>
          {t('work.all')}
        </Chip>
        {SPECIALTIES.map((s) => (
          <Chip key={s} pressed={specialty === s} onClick={() => setSpecialty(specialty === s ? null : s)}>
            {t(`specialtyShort.${s}`)}
          </Chip>
        ))}
      </div>
      <p className="tabular mt-6 mb-5 text-[15px] text-ink-2" aria-live="polite">
        {data && tp('services.results', data.length)}
      </p>
      {!data ? (
        <CardGridSkeleton count={8} className={GRID} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="size-6" aria-hidden="true" />}
          title={t('services.empty')}
          body={t('services.emptyBody')}
          action={<ButtonLink href="/jobs/new">{t('jobs.postCta')}</ButtonLink>}
        />
      ) : (
        <ul className={GRID}>
          {data.map((s) => (
            <li key={s.id}>
              <ServiceCard service={s} />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
