'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { serviceOrderSchema, type ServiceListing, type ServiceOrderInput } from '@onyx/core';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { errorMessage, issueMessages } from '@/lib/errors';
import { nudgeInstall } from '@/lib/install';
import { useEnsureLocation } from '@/lib/location';
import { useAction, useService } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { useSessionDraft } from '@/lib/session-draft';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { FormSection, showFirstError } from '@/components/market/form-section';
import { Photo, specialtyPhoto } from '@/components/market/cards';
import { useCenter } from '@/components/market/suggestions';
import { SignInSheet } from '@/components/sign-in-sheet';
import { ContactFields, PlaceFields, VehicleFields, useVisit, type VisitDraft } from '@/components/visit-fields';
import { Field, Textarea } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/bits';
import { Button, ButtonLink } from '@/components/ui/button';

export function OrderForm() {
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
  return <Order service={data} />;
}

function Order({ service: s }: { service: ServiceListing }) {
  useEnsureLocation();
  const { t, tp } = useI18n();
  const fmt = useFormat();
  const router = useRouter();
  const { session } = useSession();
  const wanted = useSearchParams().get('tier');
  const tier = s.tiers.find((v) => v.id === wanted) ?? s.tiers[0]!;
  const [draft, update, clear] = useSessionDraft<VisitDraft & { note: string }>('onyx.order-draft', { note: '' });
  const visit = useVisit(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [signInOpen, setSignInOpen] = useState(false);
  const order = useAction((b, input: ServiceOrderInput & { placeLabel: string | null }) => b.services.order(s.id, input), { silentError: true });

  const submit = async () => {
    const { placeLabel, ...place } = visit;
    const parsed = serviceOrderSchema.safeParse({ ...place, tier: tier.id, note: draft.note });
    if (!parsed.success) {
      const found = issueMessages(t, parsed.error.issues);
      if (!visit.location) found.location = t('requestNew.locationNeeded');
      setErrors(found);
      showFirstError();
      return;
    }
    setErrors({});
    if (!session) {
      setSignInOpen(true);
      return;
    }
    try {
      const request = await order.mutateAsync({ ...parsed.data, placeLabel });
      clear();
      toast.success(t('services.ordered'));
      router.replace(`/requests/${request.id}`);
      nudgeInstall();
    } catch (e) {
      if (isBackendError(e) && e.code === 'unauthenticated') setSignInOpen(true);
      else toast.error(errorMessage(t, e));
    }
  };

  return (
    <PageContainer wide className="pb-8">
      <PageHeader title={t('services.orderTitle')} subtitle={t('services.orderHelp')} back={`/services/${s.id}`} />
      <div className="mb-8 flex items-center gap-4 rounded-xl bg-surface-2 p-4">
        <span className="aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg sm:w-32">
          <Photo src={specialtyPhoto(s.specialty)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] leading-snug font-semibold text-ink">{s.title}</p>
          <p className="text-[15px] text-ink-2">
            {s.technician.businessName}, {tier.title}, {tp('services.hours', tier.durationHours)}
          </p>
          <p className="tabular mt-1 text-[18px] font-semibold text-ink">{fmt.money(tier.price)}</p>
        </div>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <FormSection title={t('request.vehicle')}>
          <VehicleFields vehicle={visit.vehicle} onChange={(vehicle) => update({ vehicle })} />
        </FormSection>
        <FormSection title={t('jobs.whereTitle')}>
          <PlaceFields landmark={visit.landmark} onLandmark={(landmark) => update({ landmark })} errors={errors} />
        </FormSection>
        <FormSection title={t('jobs.contactTitle')}>
          <ContactFields name={visit.contactName} phone={visit.contactPhone} onChange={update} errors={errors} />
          <Field label={t('services.note')} optional={t('common.optional')} error={errors.note}>
            {(p) => <Textarea {...p} rows={2} className="min-h-0" value={draft.note} onChange={(e) => update({ note: e.target.value })} placeholder={t('services.notePlaceholder')} maxLength={500} />}
          </Field>
          <Button type="submit" size="lg" className="w-full sm:w-auto" loading={order.isPending}>
            {t('services.orderSubmit')}
          </Button>
        </FormSection>
      </form>
      <SignInSheet open={signInOpen} onClose={() => setSignInOpen(false)} next={`/services/${s.id}/order?tier=${tier.id}`} />
    </PageContainer>
  );
}
