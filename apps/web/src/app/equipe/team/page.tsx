'use client';

import { useState } from 'react';
import { Check, Copy, MessageCircle, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { canChangeTeam, TEAM_LEVELS, type TeamLevel, type TeamMember } from '@onyx/core';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAction, useAdminInvites, useAdminTeam } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { errorMessage } from '@/lib/errors';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { Avatar, Pill } from '@/components/ui/bits';
import { Button, buttonClass } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const TONE = { owner: 'ok', admin: 'blue', manager: 'neutral' } as const;

/** Say what to do about the three refusals particular to the team; the rest reads as everywhere else. */
function useTeamError() {
  const { t } = useI18n();
  return (e: unknown) =>
    isBackendError(e) && (e.code === 'not_found' || e.code === 'conflict' || e.code === 'limit_reached') ? t(`team.errors.${e.code}`) : errorMessage(t, e);
}

export default function TeamPage() {
  const { t } = useI18n();
  const { session } = useSession();
  const team = useAdminTeam();
  const me = session!.profile;
  if (!team.data) return <PageSkeleton />;
  return (
    <PageContainer wide>
      <PageHeader title={t('team.title')} subtitle={<p className="max-w-[60ch]">{t('team.intro')}</p>} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-8">
        <ul className="divide-y divide-line rounded-2xl bg-white">
          {team.data.map((m) => (
            <Member key={m.userId} member={m} me={me.teamLevel} isMe={m.userId === me.id} />
          ))}
        </ul>
        <OpenInvites me={me.teamLevel} />
        </div>
        <InviteForm me={me.teamLevel} />
      </div>
    </PageContainer>
  );
}

function Member({ member: m, me, isMe }: { member: TeamMember; me: TeamLevel | null; isMe: boolean }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const explain = useTeamError();
  const [removing, setRemoving] = useState(false);
  const change = useAction((b, level: TeamLevel) => b.admin.setTeamLevel(m.email ?? '', level), { success: t('team.changed'), silentError: true });
  const remove = useAction((b, _: void) => b.admin.removeFromTeam(m.userId), { success: t('team.removed'), silentError: true });
  const name = m.fullName || m.email || '?';
  const levels = TEAM_LEVELS.filter((l) => l === m.level || canChangeTeam(me, m.level, l));
  const canRemove = !isMe && canChangeTeam(me, m.level, null);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
      <Avatar name={name} />
      <div className="min-w-0 flex-1 basis-52">
        <p className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-ink">
          <span className="min-w-0 truncate">{name}</span>
          {isMe && <span className="text-[13px] font-normal text-ink-3">{t('team.you')}</span>}
        </p>
        <p className="truncate text-[14px] text-ink-2">{m.email}</p>
        {m.addedBy && m.addedAt && <p className="text-[13px] text-ink-3">{t('team.addedBy', { name: m.addedBy, date: fmt.date(m.addedAt) })}</p>}
      </div>
      {!isMe && levels.length > 1 ? (
        <Select
          aria-label={`${t('team.change')}, ${name}`}
          className="w-auto"
          value={m.level}
          disabled={change.isPending}
          onChange={(e) => change.mutate(e.target.value as TeamLevel, { onError: (err) => toast.error(explain(err)) })}
        >
          {levels.map((l) => (
            <option key={l} value={l}>
              {t(`team.levels.${l}`)}
            </option>
          ))}
        </Select>
      ) : (
        <Pill tone={TONE[m.level]}>{t(`team.levels.${m.level}`)}</Pill>
      )}
      {canRemove && (
        <Button size="sm" variant="ghost" icon={<UserMinus className="size-4" aria-hidden="true" />} onClick={() => setRemoving(true)}>
          {t('team.remove')}
        </Button>
      )}
      <Sheet open={removing} onClose={() => setRemoving(false)} title={t('team.removeTitle', { name })} description={t('team.removeBody')}>
        <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
          <Button
            size="lg"
            variant="danger"
            loading={remove.isPending}
            onClick={() => remove.mutate(undefined, { onSettled: () => setRemoving(false), onError: (err) => toast.error(explain(err)) })}
          >
            {t('team.remove')}
          </Button>
          <Button size="lg" variant="ghost" onClick={() => setRemoving(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </li>
  );
}

function InviteForm({ me }: { me: TeamLevel | null }) {
  const { t } = useI18n();
  const explain = useTeamError();
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState<TeamLevel>('manager');
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<{ url: string; email: string } | null>(null);
  const invite = useAction((b, _: void) => b.admin.inviteToTeam(email, level), { silentError: true });
  return (
    <div className="rounded-2xl bg-white p-5 sm:p-6">
      <h2 className="font-display text-[22px] text-ink">{t('team.add')}</h2>
      {link ? (
        <InviteLink {...link} onDone={() => setLink(null)} />
      ) : (
        <form
          className="mt-4 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            invite.mutate(undefined, {
              onSuccess: (code) => {
                setLink({ url: `${window.location.origin}/invitation?code=${code}`, email: email.trim() });
                setEmail('');
              },
              onError: (err) => setError(isBackendError(err) && err.code === 'email_taken' ? t('team.errors.already') : explain(err)),
            });
          }}
        >
          <Field label={t('team.email')} hint={t('team.emailHelp')} error={error ?? undefined}>
            {(p) => <Input {...p} type="email" inputMode="email" autoComplete="off" required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <div role="radiogroup" aria-label={t('team.level')} className="space-y-2">
            <p className="text-sm font-medium text-ink-2" aria-hidden="true">
              {t('team.level')}
            </p>
            {TEAM_LEVELS.filter((l) => canChangeTeam(me, null, l))
              .reverse()
              .map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={level === l}
                  onClick={() => setLevel(l)}
                  className={cn('block w-full rounded-xl border p-3.5 text-left', level === l ? 'border-brand bg-brand-tint' : 'border-line hover:border-line-strong')}
                >
                  <span className="block text-[15px] font-semibold text-ink">{t(`team.levels.${l}`)}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{t(`team.levelHelp.${l}`)}</span>
                </button>
              ))}
          </div>
          <Button type="submit" className="w-full" loading={invite.isPending}>
            {t('team.addCta')}
          </Button>
        </form>
      )}
    </div>
  );
}

/** The link is shown once: ONYX only keeps its fingerprint. */
function InviteLink({ url, email, onDone }: { url: string; email: string; onDone: () => void }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const message = t('team.link.message', { url });
  return (
    <div className="mt-4">
      <p className="text-[15px] leading-relaxed text-ink-2">{t('team.link.body', { email })}</p>
      <p className="mt-4 rounded-xl bg-surface-2 p-3.5 text-[14px] break-all text-ink select-all">{url}</p>
      <div className="mt-4 space-y-2.5">
        <Button
          className="w-full"
          icon={copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true), () => toast.error(t('errors.generic')))}
        >
          {t(copied ? 'team.link.copied' : 'team.link.copy')}
        </Button>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md', 'w-full')}>
          <MessageCircle className="size-4" aria-hidden="true" />
          {t('team.link.whatsapp')}
        </a>
        <Button variant="ghost" className="w-full" onClick={onDone}>
          {t('team.link.another')}
        </Button>
      </div>
    </div>
  );
}

function OpenInvites({ me }: { me: TeamLevel | null }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const invites = useAdminInvites();
  const cancel = useAction((b, id: string) => b.admin.cancelInvite(id), { success: t('team.invites.cancelled') });
  if (!invites.data?.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-[18px] font-semibold text-ink">{t('team.invites.title')}</h2>
      <ul className="divide-y divide-line rounded-2xl bg-white px-4 sm:px-5">
        {invites.data.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <span className="min-w-0 flex-1 basis-52 leading-tight">
              <span className="block truncate text-[16px] font-medium text-ink">{i.email}</span>
              <span className="mt-1 block text-[14px] text-ink-3">{t('team.invites.until', { date: fmt.date(i.expiresAt) })}</span>
            </span>
            <Pill tone={TONE[i.level]}>{t(`team.levels.${i.level}`)}</Pill>
            {canChangeTeam(me, null, i.level) && (
              <Button size="sm" variant="ghost" loading={cancel.isPending && cancel.variables === i.id} onClick={() => cancel.mutate(i.id)}>
                {t('common.cancel')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
