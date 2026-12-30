'use client';

import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import { Bus, Car, LocateFixed, MapPin, Motorbike, Truck } from 'lucide-react';
import { placeLabelFor, type Vehicle } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useLocation } from '@/lib/location';
import { useLocationLabel } from '@/lib/use-location-label';
import { useSession } from '@/lib/session';
import { useShellActions } from './shell/shell-actions';
import { Field, Input, Textarea } from './ui/field';
import { Segmented } from './ui/choice';
import { Button } from './ui/button';
import type { MapMarker } from './map/onyx-map';

const OnyxMap = dynamic(() => import('./map/onyx-map'), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

export const VEHICLE_ICONS = { car: Car, motorcycle: Motorbike, truck: Truck, bus: Bus } as const;

/** What a professional needs to come and do the work. Shared by breakdowns, job posts and orders. */
export interface VisitDraft {
  vehicle?: Vehicle;
  landmark?: string;
  contactName?: string;
  contactPhone?: string;
}

/** Fields the person hasn't touched fall back to their profile. */
export function useVisit(draft: VisitDraft) {
  const { session } = useSession();
  const { position } = useLocation();
  const profile = session?.profile;
  return {
    vehicle: draft.vehicle ?? profile?.defaultVehicle ?? ({ type: 'car' } as Vehicle),
    landmark: draft.landmark ?? '',
    contactName: draft.contactName ?? profile?.fullName ?? '',
    contactPhone: draft.contactPhone ?? profile?.phone ?? '',
    location: position ? { lat: position.lat, lng: position.lng } : null,
    placeLabel: position ? placeLabelFor(position) : null,
  };
}

type Errors = Record<string, string | undefined>;

export function VehicleFields({ vehicle, onChange, plate = true }: { vehicle: Vehicle; onChange: (v: Vehicle) => void; plate?: boolean }) {
  const { t } = useI18n();
  const optional = t('common.optional');
  return (
    <div className="space-y-4">
      <Segmented
        label={t('requestNew.vehicleType')}
        value={vehicle.type}
        onChange={(type) => onChange({ ...vehicle, type })}
        options={(['car', 'motorcycle', 'truck', 'bus'] as const).map((v) => {
          const Icon = VEHICLE_ICONS[v];
          return { value: v, label: <span className="max-[439px]:sr-only">{t(`vehicleTypes.${v}`)}</span>, icon: <Icon className="size-4" aria-hidden="true" /> };
        })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('requestNew.make')} optional={optional}>
          {(p) => <Input {...p} value={vehicle.make ?? ''} onChange={(e) => onChange({ ...vehicle, make: e.target.value })} placeholder={t('requestNew.makePlaceholder')} maxLength={40} />}
        </Field>
        <Field label={t('requestNew.model')} optional={optional}>
          {(p) => <Input {...p} value={vehicle.model ?? ''} onChange={(e) => onChange({ ...vehicle, model: e.target.value })} placeholder={t('requestNew.modelPlaceholder')} maxLength={40} />}
        </Field>
        {plate && (
          <>
            <Field label={t('requestNew.plate')} optional={optional}>
              {(p) => (
                <Input
                  {...p}
                  value={vehicle.plate ?? ''}
                  onChange={(e) => onChange({ ...vehicle, plate: e.target.value.toUpperCase() })}
                  placeholder={t('requestNew.platePlaceholder')}
                  maxLength={16}
                  autoCapitalize="characters"
                />
              )}
            </Field>
            <Field label={t('requestNew.color')} hint={t('requestNew.colorHelp')}>
              {(p) => <Input {...p} value={vehicle.color ?? ''} onChange={(e) => onChange({ ...vehicle, color: e.target.value })} placeholder={t('requestNew.colorPlaceholder')} maxLength={30} />}
            </Field>
          </>
        )}
      </div>
    </div>
  );
}

export function PlaceFields({ landmark, onLandmark, errors }: { landmark: string; onLandmark: (v: string) => void; errors: Errors }) {
  const { t } = useI18n();
  const { position, source, status, locate } = useLocation();
  const { openLocation } = useShellActions();
  const loc = useLocationLabel();
  const markers = useMemo<MapMarker[]>(() => (position ? [{ id: 'me', point: position, kind: 'driver' }] : []), [position]);
  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-line">
        <div className="h-48 bg-surface-2">
          {position ? (
            <OnyxMap center={position} zoom={15} markers={markers} label={t('requestNew.whereAreYou')} />
          ) : (
            <div className="grid h-full place-items-center px-6 text-center text-[14px] text-ink-3">{t('requestNew.locationNeeded')}</div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">{loc.label}</p>
            {position && source && (
              <p className="text-[13px] text-ink-3">
                {t(`requestNew.positionFrom.${source}`)}
                {position.accuracy ? `, ${t('requestNew.accuracy', { meters: position.accuracy })}` : ''}
              </p>
            )}
          </div>
          <div className="-ml-2 flex flex-wrap gap-1">
            <Button type="button" size="sm" variant="ghost" icon={<LocateFixed className="size-4 text-brand" />} loading={status === 'locating'} onClick={locate}>
              {t('location.useGps')}
            </Button>
            <Button type="button" size="sm" variant="ghost" icon={<MapPin className="size-4" />} onClick={openLocation}>
              {t('location.chooseArea')}
            </Button>
          </div>
        </div>
      </div>
      {errors.location && <p className="text-[13px] text-danger-soft">{errors.location}</p>}
      <Field label={t('requestNew.landmark')} hint={t('requestNew.landmarkHelp')} error={errors.landmark}>
        {(p) => (
          <Textarea {...p} rows={2} className="min-h-0" value={landmark} onChange={(e) => onLandmark(e.target.value)} placeholder={t('requestNew.landmarkPlaceholder')} maxLength={200} />
        )}
      </Field>
    </div>
  );
}

export function ContactFields({
  name,
  phone,
  onChange,
  errors,
  phoneHint,
}: {
  name: string;
  phone: string;
  onChange: (patch: VisitDraft) => void;
  errors: Errors;
  phoneHint?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('requestNew.contactName')} error={errors.contactName}>
        {(p) => <Input {...p} autoComplete="name" value={name} onChange={(e) => onChange({ contactName: e.target.value })} maxLength={80} />}
      </Field>
      <Field label={t('requestNew.contactPhone')} hint={phoneHint ?? t('requestNew.phoneHelp')} error={errors.contactPhone}>
        {(p) => (
          <Input {...p} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => onChange({ contactPhone: e.target.value })} placeholder="6 99 12 34 56" />
        )}
      </Field>
    </div>
  );
}

export function vehicleText(t: ReturnType<typeof useI18n>['t'], v: Vehicle) {
  return [t(`vehicleTypes.${v.type}`), v.make, v.model, v.color, v.plate].filter(Boolean).join(', ');
}
