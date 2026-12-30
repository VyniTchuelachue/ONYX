'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { JOB_TIMINGS, SPECIALTIES, jobInputSchema, type JobInput, type JobTiming, type Specialty } from '@onyx/core';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { errorMessage, issueMessages } from '@/lib/errors';
import { nudgeInstall } from '@/lib/install';
import { useEnsureLocation } from '@/lib/location';
import { useAction } from '@/lib/queries';
import { specialtiesFor } from '@/lib/search';
import { useSession } from '@/lib/session';
import { useSessionDraft } from '@/lib/session-draft';
import { PageContainer, PageHeader } from '@/components/page';
import { FormSection, showFirstError } from '@/components/market/form-section';
import { SignInSheet } from '@/components/sign-in-sheet';
import { ContactFields, PlaceFields, VehicleFields, useVisit, type VisitDraft } from '@/components/visit-fields';
import { Chip, Segmented } from '@/components/ui/choice';
import { Field, Input, MoneyInput, Textarea } from '@/components/ui/field';
import { Button } from '@/components/ui/button';

interface JobDraft extends VisitDraft {
  title: string;
  description: string;
  specialty: Specialty | null;
  budget: number | null;
  timing: JobTiming;
}

export function JobForm() {
  useEnsureLocation();
  const { t } = useI18n();
  const router = useRouter();
  const { session } = useSession();
  const [draft, update, clear] = useSessionDraft<JobDraft>('onyx.job-draft', { title: '', description: '', specialty: null, budget: null, timing: 'this_week' });
  const visit = useVisit(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [signInOpen, setSignInOpen] = useState(false);
  const create = useAction((b, input: JobInput & { placeLabel: string | null }) => b.jobs.create(input), { silentError: true });
  // The title usually says which trade is needed; the client can still pick another one.
  const specialty = draft.specialty ?? specialtiesFor(draft.title)[0] ?? null;

  const submit = async () => {
    const { placeLabel, ...place } = visit;
    const parsed = jobInputSchema.safeParse({ ...place, title: draft.title, description: draft.description, specialty, budget: draft.budget, timing: draft.timing });
    if (!parsed.success) {
      const found = issueMessages(t, parsed.error.issues);
      if (!specialty) found.specialty = t('errors.pick_one');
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
      const job = await create.mutateAsync({ ...parsed.data, placeLabel });
      clear();
      toast.success(t('jobs.posted'));
      router.replace(`/jobs/${job.id}`);
      nudgeInstall();
    } catch (e) {
      if (isBackendError(e) && e.code === 'unauthenticated') setSignInOpen(true);
      else toast.error(errorMessage(t, e));
    }
  };

  return (
    <PageContainer wide className="pb-8">
      <PageHeader title={t('jobs.newTitle')} subtitle={t('jobs.newSub')} back="/jobs" />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <FormSection title={t('request.problem')}>
          <Field label={t('jobs.titleLabel')} hint={t('jobs.titleHelp')} error={errors.title}>
            {(p) => <Input {...p} value={draft.title} onChange={(e) => update({ title: e.target.value })} placeholder={t('jobs.titlePlaceholder')} maxLength={90} />}
          </Field>
          <fieldset data-error={errors.specialty ? '' : undefined} tabIndex={-1}>
            <legend className="mb-2 text-[15px] font-medium text-ink">{t('jobs.specialtyLabel')}</legend>
            <div className="flex flex-wrap gap-2">
              {SPECIALTIES.map((s) => (
                <Chip key={s} pressed={specialty === s} onClick={() => update({ specialty: s })}>
                  {t(`specialtyShort.${s}`)}
                </Chip>
              ))}
            </div>
            {errors.specialty && <p className="mt-2 text-[13px] text-danger-soft">{errors.specialty}</p>}
          </fieldset>
          <Field label={t('jobs.descriptionLabel')} hint={t('jobs.descriptionHelp')} error={errors.description}>
            {(p) => <Textarea {...p} rows={5} value={draft.description} onChange={(e) => update({ description: e.target.value })} placeholder={t('jobs.descriptionPlaceholder')} maxLength={1000} />}
          </Field>
        </FormSection>

        <FormSection title={t('jobs.timingLabel')}>
          <Segmented label={t('jobs.timingLabel')} value={draft.timing} onChange={(timing) => update({ timing })} options={JOB_TIMINGS.map((v) => ({ value: v, label: t(`jobs.timing.${v}`) }))} className="max-sm:flex-col max-sm:rounded-3xl max-sm:[&>button]:flex-none" />
          <Field label={t('jobs.budgetLabel')} optional={t('common.optional')} hint={t('jobs.budgetHelp')} error={errors.budget} className="max-w-[280px]">
            {(p) => <MoneyInput {...p} value={draft.budget} onChange={(budget) => update({ budget })} placeholder="25 000" />}
          </Field>
        </FormSection>

        <FormSection title={t('request.vehicle')}>
          <VehicleFields vehicle={visit.vehicle} onChange={(vehicle) => update({ vehicle })} />
        </FormSection>

        <FormSection title={t('jobs.whereTitle')}>
          <PlaceFields landmark={visit.landmark} onLandmark={(landmark) => update({ landmark })} errors={errors} />
        </FormSection>

        <FormSection title={t('jobs.contactTitle')} help={t('jobs.contactHelp')}>
          <ContactFields name={visit.contactName} phone={visit.contactPhone} onChange={update} errors={errors} />
          <Button type="submit" size="lg" className="w-full sm:w-auto" loading={create.isPending}>
            {t('jobs.submit')}
          </Button>
        </FormSection>
      </form>
      <SignInSheet open={signInOpen} onClose={() => setSignInOpen(false)} next="/jobs/new" />
    </PageContainer>
  );
}
