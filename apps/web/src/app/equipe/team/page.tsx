'use client';

import { useState } from 'react';
import { UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { canChangeTeam, TEAM_LEVELS, type TeamLevel, type TeamMember } from '@onyx/core';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAction, useAdminTeam } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { errorMessage } from '@/lib/errors';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { Avatar, Pill } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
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
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ul className="divide-y divide-line rounded-xl border border-line">
          {team.data.map((m) => (
            <Member key={m.userId} member={m} me={me.teamLevel} isMe={m.userId === me.id} />
          ))}
        </ul>
        <AddMember me={me.teamLevel} />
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

function AddMember({ me }: { me: TeamLevel | null }) {
  const { t } = useI18n();
  const explain = useTeamError();
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState<TeamLevel>('manager');
  const [error, setError] = useState<string | null>(null);
  const add = useAction((b, _: void) => b.admin.setTeamLevel(email, level), { success: t('team.added'), silentError: true });
  return (
    <form
      className="rounded-xl border border-line p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        add.mutate(undefined, { onSuccess: () => setEmail(''), onError: (err) => setError(explain(err)) });
      }}
    >
      <h2 className="font-display text-[22px] text-ink">{t('team.add')}</h2>
      <div className="mt-4 space-y-5">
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
        <Button type="submit" className="w-full" loading={add.isPending}>
          {t('team.addCta')}
        </Button>
      </div>
    </form>
  );
}
