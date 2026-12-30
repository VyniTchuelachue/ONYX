'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { SERVICE_TIERS, SPECIALTIES, serviceInputSchema, type ServiceInput, type ServiceOffer, type ServiceTierId, type Specialty } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { issueMessages } from '@/lib/errors';
import { useAction } from '@/lib/queries';
import { FormSection, showFirstError } from '../market/form-section';
import { Button } from '../ui/button';
import { Field, Input, MoneyInput, Select, Textarea } from '../ui/field';

interface TierDraft {
  id: ServiceTierId;
  title: string;
  price: number | null;
  hours: string;
  includes: string;
}

const emptyTier = (id: ServiceTierId): TierDraft => ({ id, title: '', price: null, hours: '1', includes: '' });

export function ServiceForm({ service, specialties, onDone }: { service: ServiceOffer | null; specialties: Specialty[]; onDone: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState(service?.title ?? '');
  const [description, setDescription] = useState(service?.description ?? '');
  const [specialty, setSpecialty] = useState<Specialty>(service?.specialty ?? specialties[0] ?? 'mechanic');
  const [tiers, setTiers] = useState<TierDraft[]>(
    service?.tiers.map((x) => ({ id: x.id, title: x.title, price: x.price, hours: String(x.durationHours), includes: x.includes.join('\n') })) ?? [emptyTier('basic')],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction((b, input: ServiceInput) => b.services.save(input, service?.id), { success: t('services.saved') });
  const patch = (id: ServiceTierId, change: Partial<TierDraft>) => setTiers((list) => list.map((x) => (x.id === id ? { ...x, ...change } : x)));
  const nextTier = SERVICE_TIERS[tiers.length];

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = serviceInputSchema.safeParse({
          title,
          description,
          specialty,
          tiers: tiers.map((x) => ({
            id: x.id,
            title: x.title,
            price: x.price ?? 0,
            durationHours: Number(x.hours),
            includes: x.includes
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
          })),
        });
        if (!parsed.success) {
          setErrors(issueMessages(t, parsed.error.issues));
          showFirstError();
          return;
        }
        setErrors({});
        save.mutate(parsed.data, { onSuccess: onDone });
      }}
    >
      <FormSection title={t('services.about')}>
        <Field label={t('services.titleLabel')} error={errors.title}>
          {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('services.titlePlaceholder')} maxLength={80} />}
        </Field>
        <Field label={t('jobs.specialtyLabel')}>
          {(p) => (
            <Select {...p} value={specialty} onChange={(e) => setSpecialty(e.target.value as Specialty)}>
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {t(`specialties.${s}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('services.descriptionLabel')} error={errors.description}>
          {(p) => <Textarea {...p} rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('services.descriptionPlaceholder')} maxLength={1200} />}
        </Field>
      </FormSection>

      <FormSection title={t('services.tiersTitle')} help={t('services.tiersHelp')}>
        {tiers.map((x, i) => (
          <fieldset key={x.id} className="space-y-4 rounded-xl border border-line p-5">
            <legend className="-ml-2 px-2 text-[17px] font-semibold text-ink">{t(`services.tiers.${x.id}`)}</legend>
            <Field label={t('services.tierTitle')} error={errors[`tiers.${i}.title`]}>
              {(p) => <Input {...p} value={x.title} onChange={(e) => patch(x.id, { title: e.target.value })} placeholder={t('services.tierTitlePlaceholder')} maxLength={60} />}
            </Field>
            <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3">
              <Field label={t('services.tierPrice')} error={errors[`tiers.${i}.price`]}>
                {(p) => <MoneyInput {...p} value={x.price} onChange={(price) => patch(x.id, { price })} />}
              </Field>
              <Field label={t('services.tierHours')} error={errors[`tiers.${i}.durationHours`]}>
                {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={200} value={x.hours} onChange={(e) => patch(x.id, { hours: e.target.value })} />}
              </Field>
            </div>
            <Field
              label={t('services.tierIncludes')}
              error={errors[`tiers.${i}.includes`] ?? Object.entries(errors).find(([k]) => k.startsWith(`tiers.${i}.includes.`))?.[1]}
            >
              {(p) => <Textarea {...p} rows={4} value={x.includes} onChange={(e) => patch(x.id, { includes: e.target.value })} placeholder={t('services.tierIncludesPlaceholder')} />}
            </Field>
            {i > 0 && i === tiers.length - 1 && (
              <Button size="sm" variant="ghost" onClick={() => setTiers((list) => list.slice(0, -1))}>
                {t('services.removeTier')}
              </Button>
            )}
          </fieldset>
        ))}
        {nextTier && (
          <Button variant="secondary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setTiers((list) => [...list, emptyTier(nextTier)])}>
            {t('services.addTier', { tier: t(`services.tiers.${nextTier}`) })}
          </Button>
        )}
        <div className="flex flex-wrap gap-2 border-t border-line pt-6">
          <Button type="submit" size="lg" loading={save.isPending}>
            {t('common.save')}
          </Button>
          <Button size="lg" variant="ghost" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        </div>
      </FormSection>
    </form>
  );
}
