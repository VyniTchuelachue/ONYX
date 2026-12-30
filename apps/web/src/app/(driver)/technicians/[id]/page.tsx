'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Bookmark, BookmarkCheck, MapPin, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { haversineKm, type Technician } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useLocation } from '@/lib/location';
import { useOnline } from '@/lib/online';
import { useTechnician, useTechnicianReviews, useTechnicianServices } from '@/lib/queries';
import { useFavorites, useOfflinePack } from '@/lib/offline-pack';
import { Facts, PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { AvailabilityPill } from '@/components/technicians/availability';
import { ContactActions } from '@/components/technicians/contact-actions';
import { Avatar, EmptyState, Pill, Rating, SectionTitle, StarRow } from '@/components/ui/bits';
import { Button, ButtonLink } from '@/components/ui/button';
import { ServiceCard, VerifiedMark } from '@/components/market/cards';
import { MessageButton } from '@/components/market/message-button';
import type { MapMarker } from '@/components/map/onyx-map';

const OnyxMap = dynamic(() => import('@/components/map/onyx-map'), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

export default function TechnicianPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const online = useOnline();
  const pack = useOfflinePack();
  const query = useTechnician(online ? id : null);
  const technician: Technician | null | undefined = online ? query.data : (pack?.technicians.find((x) => x.id === id) ?? null);

  if (technician === undefined || (online && query.isLoading)) return <PageSkeleton />;
  if (!technician) {
    return (
      <PageContainer>
        <PageHeader title="" back="/technicians" />
        <EmptyState title={t('technicians.notFound')} action={<ButtonLink href="/technicians">{t('technicians.title')}</ButtonLink>} />
      </PageContainer>
    );
  }
  return <Profile technician={technician} offline={!online} />;
}

function Profile({ technician: x, offline }: { technician: Technician; offline: boolean }) {
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const { position } = useLocation();
  const favorites = useFavorites();
  const reviews = useTechnicianReviews(offline ? null : x.id);
  const distance = position ? haversineKm(position, x.location) : null;
  const saved = favorites.has(x.id);
  const services = useTechnicianServices(offline ? null : x.id).data ?? [];

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [{ id: x.id, point: x.location, kind: 'technician', available: true, label: x.businessName }];
    if (position) list.push({ id: 'me', point: position, kind: 'driver', label: t('technicians.you') });
    return list;
  }, [x, position, t]);

  const facts = [
    { label: t('technicians.vehicles'), value: x.vehicleTypes.map((v) => t(`vehicleTypes.${v}`)).join(', ') },
    { label: t('technicians.coverage'), value: x.mobileService ? t('technicians.serviceArea', { km: x.serviceRadiusKm }) : t('technicians.garageOnly') },
    ...(x.hasTowTruck ? [{ label: t('technicians.towTruck'), value: t('common.yes') }] : []),
    ...(x.corridors.length ? [{ label: t('technicians.roads'), value: x.corridors.map((c) => t(`corridors.${c}`)).join(', ') }] : []),
    ...(x.openingHours ? [{ label: t('technicians.hours'), value: x.openingHours }] : []),
    ...(x.address ? [{ label: t('request.landmark'), value: x.address }] : []),
    ...(x.avgResponseMinutes !== null && !offline ? [{ label: t('technicians.respondsLabel'), value: fmt.duration(x.avgResponseMinutes) }] : []),
  ];
  const actions = !offline && (
    <>
      <MessageButton target={{ technicianId: x.id }} size="lg" variant="primary" className="flex-1 lg:w-full lg:flex-none" />
      <ButtonLink href={`/request/new?technician=${x.id}`} size="lg" variant="secondary" icon={<Wrench className="size-5" aria-hidden="true" />} className="flex-1 lg:w-full lg:flex-none">
        {t('technicians.request')}
      </ButtonLink>
    </>
  );

  return (
    <PageContainer wide>
      <PageHeader title="" back="/technicians" className="pb-0 sm:pt-6" />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
        <div className="min-w-0">
          <section className="flex items-start gap-4 sm:gap-6">
            <Avatar name={x.businessName} photoUrl={x.photoUrl} size="lg" className="sm:size-28 sm:text-3xl" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display flex flex-wrap items-center gap-x-2 text-[28px] leading-[1.08] text-ink sm:text-[40px]">
                {x.businessName}
                {x.verificationStatus === 'verified' && <VerifiedMark className="size-6 sm:size-7" />}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[16px] text-ink-2">
                {x.ownerName}
                {x.area && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-4" aria-hidden="true" />
                    {x.area}
                  </span>
                )}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <AvailabilityPill technician={x} offline={offline} />
                {x.verificationStatus === 'verified' && <Pill>{t('technicians.verifiedLong')}</Pill>}
              </div>
            </div>
          </section>

          {/* Key numbers, read at a glance: how far, how good, how experienced. */}
          <dl className="mt-7 grid grid-cols-3 gap-4 border-y border-line py-5">
            <div>
              <dd className="font-display tabular text-[22px] text-ink sm:text-[26px]">{distance !== null ? fmt.distance(distance) : '—'}</dd>
              <dt className="text-[14px] text-ink-2">
                {t('technicians.distance')}
                {distance !== null && x.mobileService && <span className="tabular block text-ink-3">{t('technicians.eta', { duration: fmt.eta(distance) })}</span>}
              </dt>
            </div>
            <div>
              <dd className="font-display text-[22px] text-ink sm:text-[26px]">
                {x.ratingCount > 0 ? <Rating value={x.ratingAvg} className="text-[22px] sm:text-[26px] [&_svg]:size-5" /> : t('technicians.newcomer')}
              </dd>
              <dt className="text-[14px] text-ink-2">{x.ratingCount > 0 ? tp('technicians.reviews', x.ratingCount) : t('technicians.rating')}</dt>
            </div>
            <div>
              <dd className="font-display tabular text-[22px] text-ink sm:text-[26px]">{fmt.number(x.jobsCompleted)}</dd>
              <dt className="text-[14px] text-ink-2">
                {t('technicians.jobsLabel')}
                {x.yearsExperience !== null && <span className="block text-ink-3">{tp('technicians.years', x.yearsExperience)}</span>}
              </dt>
            </div>
          </dl>

          {/* Phones: act right away. Computers: the card on the right. */}
          <div className="mt-5 space-y-3 lg:hidden">
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
            <ContactActions technician={x} size="md" className="[&>*]:flex-1" showRequest={false} showSms={offline} />
          </div>

          {x.bio && (
            <section className="mt-9">
              <SectionTitle>{t('technicians.about')}</SectionTitle>
              <p className="max-w-[68ch] text-[17px] leading-relaxed text-ink-2">{x.bio}</p>
            </section>
          )}

          <section className="mt-9">
            <SectionTitle>{t('technicians.services')}</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {x.specialties.map((s) => (
                <Pill key={s} className="h-8 px-3.5 text-[14px] text-ink">
                  {t(`specialties.${s}`)}
                </Pill>
              ))}
            </div>
          </section>

          {services.length > 0 && (
            <section className="mt-9">
              <SectionTitle>{t('landing.servicesTitle')}</SectionTitle>
              <ul className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3">
                {services.map((s) => (
                  <li key={s.id}>
                    <ServiceCard service={s} technician={x} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!offline && (
            <section className="mt-9">
              <SectionTitle>{t('technicians.reviewsTitle')}</SectionTitle>
              {reviews.data && reviews.data.length === 0 && <p className="text-[15px] text-ink-3">{t('technicians.noReviewsYet')}</p>}
              <ul className="divide-y divide-line">
                {reviews.data?.map((r) => (
                  <li key={r.id} className="py-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium text-ink">{r.reviewerName || '—'}</span>
                      <span className="text-[14px] text-ink-3">{fmt.date(r.createdAt)}</span>
                    </div>
                    <div className="mt-1">
                      <StarRow value={r.rating} />
                      <span className="sr-only">{tp('request.stars', r.rating)}</span>
                    </div>
                    {r.comment && <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{r.comment}</p>}
                    {r.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {r.tags.map((tag) => (
                          <Pill key={tag} className="h-5 text-[11px]">
                            {t(`request.tags.${tag}`)}
                          </Pill>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="mt-9 space-y-5 lg:sticky lg:top-24 lg:mt-0 lg:self-start">
          <div className="hidden space-y-2.5 rounded-xl border border-line p-5 lg:block">
            {actions}
            <ContactActions technician={x} size="md" className="[&>*]:flex-1" showRequest={false} showSms={offline} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={saved}
              icon={saved ? <BookmarkCheck className="size-4 text-brand" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />}
              onClick={() => {
                const added = favorites.toggle(x.id);
                toast.success(added ? t('technicians.favoriteAdded') : t('technicians.favoriteRemoved'));
              }}
            >
              {saved ? t('technicians.unfavorite') : t('technicians.favorite')}
            </Button>
            {x.lastSeenAt && !offline && <span className="text-[14px] text-ink-3">{t('technicians.lastSeen', { time: fmt.ago(x.lastSeenAt) })}</span>}
          </div>
          {!offline && (
            <div className="h-52 overflow-hidden rounded-xl border border-line">
              <OnyxMap center={x.location} zoom={14} markers={markers} fit={markers.length > 1 && distanceOk(position, x)} label={x.businessName} />
            </div>
          )}
          <Facts items={facts} />
        </aside>
      </div>
    </PageContainer>
  );
}

/** Only frame both pins when the driver is reasonably close; otherwise centre on the garage. */
function distanceOk(position: { lat: number; lng: number } | null, x: Technician) {
  return !!position && haversineKm(position, x.location) < 60;
}
