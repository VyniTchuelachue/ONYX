'use client';

import { useState } from 'react';
import { Plus, Tag } from 'lucide-react';
import { MAX_SERVICES_PER_TECHNICIAN, startingPrice, type ServiceOffer, type TechnicianPrivate } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAction, useMyServices } from '@/lib/queries';
import { PageContainer, PageHeader } from '@/components/page';
import { Photo, specialtyPhoto } from '@/components/market/cards';
import { RequireListing } from '@/components/pro/require-listing';
import { ServiceForm } from '@/components/pro/service-form';
import { Switch } from '@/components/ui/choice';
import { EmptyState, Skeleton } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';

export default function MyServicesPage() {
  return <RequireListing>{(listing) => <Services listing={listing} />}</RequireListing>;
}

function Services({ listing }: { listing: TechnicianPrivate }) {
  const { t } = useI18n();
  const { data } = useMyServices();
  // 'new', a package being edited, or nothing open.
  const [open, setOpen] = useState<ServiceOffer | 'new' | null>(null);

  if (open) {
    return (
      <PageContainer wide>
        <PageHeader title={open === 'new' ? t('services.create') : t('services.edit')} />
        <ServiceForm service={open === 'new' ? null : open} specialties={listing.specialties} onDone={() => setOpen(null)} />
      </PageContainer>
    );
  }
  const full = (data?.length ?? 0) >= MAX_SERVICES_PER_TECHNICIAN;
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader
        title={t('services.mine')}
        subtitle={full ? t('services.max', { count: MAX_SERVICES_PER_TECHNICIAN }) : null}
        action={
          !!data?.length &&
          !full && (
            <Button icon={<Plus className="size-5" aria-hidden="true" />} onClick={() => setOpen('new')}>
              {t('services.create')}
            </Button>
          )
        }
      />
      {!data ? (
        <Skeleton className="h-28 w-full rounded-xl" />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<Tag className="size-6" aria-hidden="true" />}
          title={t('services.mineEmpty')}
          body={t('services.mineEmptyBody')}
          action={<Button onClick={() => setOpen('new')}>{t('services.create')}</Button>}
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((s) => (
            <li key={s.id}>
              <Row service={s} onEdit={() => setOpen(s)} />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}

function Row({ service: s, onEdit }: { service: ServiceOffer; onEdit: () => void }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const setActive = useAction((b, active: boolean) => b.services.setActive(s.id, active));
  const active = setActive.isPending ? setActive.variables : s.active;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 py-5">
      <span className="aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-surface-2">
        <Photo src={specialtyPhoto(s.specialty)} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[17px] leading-snug font-semibold text-ink">{s.title}</p>
        <p className="tabular mt-0.5 text-[15px] text-ink-2">
          {t('services.from', { amount: fmt.money(startingPrice(s)) })}
          {s.ordersCount > 0 && `, ${tp('services.orders', s.ordersCount)}`}
        </p>
      </div>
      <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
        <div className="w-36">
          <Switch checked={active} onChange={(v) => setActive.mutate(v)} label={active ? t('services.online') : t('services.paused')} disabled={setActive.isPending} />
        </div>
        <Button size="sm" variant="secondary" onClick={onEdit}>
          {t('common.edit')}
        </Button>
      </div>
    </div>
  );
}
