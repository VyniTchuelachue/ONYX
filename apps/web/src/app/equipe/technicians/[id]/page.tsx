'use client';

import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Check, Circle, ExternalLink, FileText, MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import type { DocumentKind, TechnicianPrivate, VerificationStatus } from '@onyx/core';
import { formatPhone } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAction, useAdminTechnician } from '@/lib/queries';
import { Facts, PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { VERIFICATION_TONE } from '@/components/admin/tones';
import { StatTile } from '@/components/admin/charts';
import { Avatar, EmptyState, Pill, SectionTitle, StarRow } from '@/components/ui/bits';
import { Button, buttonClass } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/field';

export default function AdminTechnicianPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const fmt = useFormat();
  const detail = useAdminTechnician(id);
  const [noteFor, setNoteFor] = useState<VerificationStatus | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const setStatus = useAction((b, v: { status: VerificationStatus; note?: string | null }) => b.admin.setVerification(id, v.status, v.note), {
    success: (_) => null,
  });

  if (detail.isLoading || detail.data === undefined) return <PageSkeleton />;
  if (!detail.data) {
    return (
      <PageContainer>
        <PageHeader title="" back="/equipe/technicians" />
        <EmptyState title={t('technicians.notFound')} />
      </PageContainer>
    );
  }
  const { technician: x, documents, reviews, performance: p } = detail.data;

  const apply = (status: VerificationStatus, withNote?: string) =>
    setStatus.mutate(
      { status, note: withNote ?? null },
      {
        onSuccess: () => {
          setNoteFor(null);
          setNote('');
          toast.success(t(`admin.done.${status}`));
        },
      },
    );

  return (
    <PageContainer wide>
      <PageHeader
        back="/equipe/technicians"
        title={
          <span className="flex items-center gap-3">
            <Avatar name={x.businessName} photoUrl={x.photoUrl} />
            <span className="min-w-0">{x.businessName}</span>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Pill tone={VERIFICATION_TONE[x.verificationStatus]}>{t(`admin.verificationStatus.${x.verificationStatus}`)}</Pill>
            <span className="text-[13px] text-ink-3">
              {t('admin.columns.joined')} {fmt.date(x.createdAt)}
            </span>
          </span>
        }
      />

      {x.verificationNote && x.verificationStatus !== 'verified' && (
        <p className="mb-5 rounded-lg border border-danger/30 bg-danger/8 px-4 py-3 text-[14px] text-ink-2">{x.verificationNote}</p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Decision technician={x} documents={documents.map((d) => d.kind)}>
        <div className="flex flex-col gap-2.5">
          {x.verificationStatus !== 'verified' && (
            <Button loading={setStatus.isPending && setStatus.variables?.status === 'verified'} onClick={() => apply('verified')}>
              {x.verificationStatus === 'suspended' ? t('admin.actions.reinstate') : t('admin.actions.verify')}
            </Button>
          )}
          {x.verificationStatus === 'pending' && (
            <Button variant="danger" onClick={() => setNoteFor('rejected')}>
              {t('admin.actions.reject')}
            </Button>
          )}
          {x.verificationStatus === 'verified' && (
            <Button variant="danger" onClick={() => setNoteFor('suspended')}>
              {t('admin.actions.suspend')}
            </Button>
          )}
        </div>
      </Decision>
      <div className="space-y-5 lg:order-1">
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl bg-white p-5 sm:p-6">
          <SectionTitle>{t('admin.contact')}</SectionTitle>
          <Facts
            items={[
              { label: t('admin.owner'), value: x.ownerName },
              ...(x.phone ? [{ label: t('onboarding.phone'), value: <span className="tabular">{formatPhone(x.phone)}</span> }] : []),
              ...(x.whatsapp ? [{ label: t('onboarding.whatsapp'), value: <span className="tabular">{formatPhone(x.whatsapp)}</span> }] : []),
              { label: t('onboarding.area'), value: `${x.area}, ${x.city}` },
              ...(x.address ? [{ label: t('onboarding.address'), value: x.address }] : []),
            ]}
          />
        </section>
        <section className="rounded-2xl bg-white p-5 sm:p-6">
          <SectionTitle>{t('admin.profileSection')}</SectionTitle>
          <Facts
            items={[
              { label: t('onboarding.specialties'), value: x.specialties.map((s) => t(`specialties.${s}`)).join(', ') },
              { label: t('onboarding.vehicleTypes'), value: x.vehicleTypes.map((v) => t(`vehicleTypes.${v}`)).join(', ') },
              { label: t('onboarding.radius'), value: `${x.serviceRadiusKm} km${x.mobileService ? '' : `, ${t('technicians.garageOnly')}`}` },
              ...(x.corridors.length ? [{ label: t('onboarding.corridors'), value: x.corridors.map((c) => t(`corridors.${c}`)).join(', ') }] : []),
              ...(x.hasTowTruck ? [{ label: t('technicians.towTruck'), value: t('common.yes') }] : []),
              ...(x.yearsExperience !== null ? [{ label: t('onboarding.years'), value: String(x.yearsExperience) }] : []),
              ...(x.openingHours ? [{ label: t('onboarding.hours'), value: x.openingHours }] : []),
            ]}
          />
          {x.bio && <p className="mt-3 text-[14px] leading-relaxed text-ink-2">{x.bio}</p>}
        </section>
      </div>

      <section className="rounded-2xl bg-white p-5 sm:p-6">
        <SectionTitle>{t('admin.documents')}</SectionTitle>
        {documents.length === 0 ? (
          <p className="text-[14px] text-ink-3">{t('admin.noDocuments')}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {documents.map((d) => (
              <DocumentCard key={d.id} label={t(`onboarding.documents.${d.kind}`)} fileName={d.fileName} url={d.url} />
            ))}
          </ul>
        )}
      </section>

      {p && (
        <section className="rounded-2xl bg-white p-5 sm:p-6">
          <SectionTitle>{t('admin.performance')}</SectionTitle>
          <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <StatTile label={t('admin.columns.completed30d')} value={fmt.number(p.jobsCompleted30d)} />
            <StatTile label={t('admin.columns.completion')} value={p.completionRate !== null ? fmt.percent(p.completionRate) : '—'} />
            <StatTile label={t('admin.columns.response')} value={p.avgResponseMinutes !== null ? fmt.duration(p.avgResponseMinutes) : '—'} />
            {p.revenue30d !== null && <StatTile label={t('admin.columns.revenue')} value={fmt.money(p.revenue30d)} />}
          </dl>
        </section>
      )}

      <section className="rounded-2xl bg-white p-5 sm:p-6">
        <SectionTitle>{t('technicians.reviewsTitle')}</SectionTitle>
        {reviews.length === 0 && <p className="text-[14px] text-ink-3">{t('technicians.noReviewsYet')}</p>}
        <ul className="divide-y divide-line">
          {reviews.map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <StarRow value={r.rating} />
                <span className="text-xs text-ink-3">
                  {r.reviewerName}, {fmt.date(r.createdAt)}
                </span>
              </div>
              {r.comment && <p className="mt-1 text-[14px] text-ink-2">{r.comment}</p>}
            </li>
          ))}
        </ul>
      </section>
      </div>
      </div>

      <Sheet
        open={noteFor !== null}
        onClose={() => setNoteFor(null)}
        title={noteFor === 'suspended' ? t('admin.actions.suspend') : t('admin.actions.reject')}
        footer={
          <Button
            size="lg"
            variant="danger"
            className="w-full"
            loading={setStatus.isPending}
            onClick={() => {
              if (!note.trim()) {
                setNoteError(t('admin.actions.noteRequired'));
                return;
              }
              setNoteError(null);
              apply(noteFor!, note.trim());
            }}
          >
            {t('common.confirm')}
          </Button>
        }
      >
        <Textarea aria-label={t('admin.actions.notePlaceholder')} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('admin.actions.notePlaceholder')} maxLength={500} />
        {noteError && <p className="mt-2 text-[13px] text-danger-soft">{noteError}</p>}
      </Sheet>
    </PageContainer>
  );
}

/** What to check, how to reach the person, and the decision: always in view. */
function Decision({ technician: x, documents, children }: { technician: TechnicianPrivate; documents: DocumentKind[]; children: ReactNode }) {
  const { t } = useI18n();
  const checks = [
    { label: t('admin.checks.identity'), ok: documents.includes('id_card') },
    { label: t('admin.checks.workshop'), ok: documents.includes('garage_photo') || documents.includes('business_license') },
    { label: t('admin.checks.phone'), ok: !!x.phone },
    { label: t('admin.checks.photo'), ok: !!x.photoUrl },
  ];
  return (
    <aside className="rounded-2xl bg-white p-5 sm:p-6 lg:sticky lg:top-6 lg:order-2">
      <h2 className="text-[18px] font-semibold text-ink">{t('admin.checks.title')}</h2>
      <ul className="mt-4 space-y-3">
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? 'flex items-center gap-3 text-[15px] text-ink' : 'flex items-center gap-3 text-[15px] text-ink-3'}>
            {c.ok ? (
              <span className="grid size-6 place-items-center rounded-full bg-brand text-white">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            ) : (
              <Circle className="size-6 text-line-strong" aria-hidden="true" />
            )}
            {c.label}
            {!c.ok && <span className="ml-auto text-[13px]">{t('admin.checks.missing')}</span>}
          </li>
        ))}
      </ul>
      {x.phone && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <a href={`tel:${x.phone}`} className={buttonClass('secondary', 'md', 'px-3')}>
            <Phone className="size-4" aria-hidden="true" />
            {t('technicians.call')}
          </a>
          <a href={`https://wa.me/${(x.whatsapp ?? x.phone).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md', 'px-3')}>
            <MessageCircle className="size-4" aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      )}
      <div className="mt-5 border-t border-line pt-5">{children}</div>
    </aside>
  );
}

/** Photos show at once; PDFs open in a tab. */
function DocumentCard({ label, fileName, url }: { label: string; fileName: string; url: string | null }) {
  const { t } = useI18n();
  const image = !!url && /\.(jpe?g|png|webp)$/i.test(fileName);
  const inside = (
    <>
      <span className="grid h-44 place-items-center overflow-hidden bg-surface-2">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private, signed address
          <img src={url} alt={label} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <FileText className="size-10 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="flex items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-medium text-ink">{label}</span>
          <span className="mt-0.5 block truncate text-[13px] text-ink-3">{fileName}</span>
        </span>
        {url && <ExternalLink className="size-4 shrink-0 text-brand" aria-label={t('admin.view')} />}
      </span>
    </>
  );
  return (
    <li className="overflow-hidden rounded-xl border border-line">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="group block">
          {inside}
        </a>
      ) : (
        inside
      )}
    </li>
  );
}
