'use client';

import { notFound } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { isBackendError } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { useBackend } from '@/lib/backend';
import { useSession } from '@/lib/session';
import { errorMessage, fieldMessages } from '@/lib/errors';
import { openTeamSpace } from '@/lib/team';
import { MinimalShell } from '../shell/minimal-shell';
import { Button } from '../ui/button';
import { Field, Input, PasswordInput } from '../ui/field';
import { Spinner } from '../ui/spinner';
import { ConfirmCode } from './confirm-code';
import { GoogleButton, OrWithEmail } from './google-button';

/**
 * Joining the team from a private link: create the account or sign in with the invited
 * address, and the administration opens straight away.
 */
export function Invitation({ code }: { code: string }) {
  const { t, locale } = useI18n();
  const backend = useBackend();
  const { status, session, refresh } = useSession();
  const invite = useQuery({ queryKey: ['invitation', code], queryFn: () => backend!.auth.teamInvitation(code), enabled: !!backend, staleTime: Infinity });
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const joining = useRef(false);

  const email = invite.data?.email;
  const mine = !!email && session?.email?.toLowerCase() === email;
  const inTeam = session?.profile.role === 'admin';

  // Signed in with the invited address, from here or back from Google: join without asking again.
  useEffect(() => {
    if (!backend || !mine || joining.current) return;
    joining.current = true;
    void (async () => {
      try {
        await backend.auth.acceptTeamInvitation(code);
        await refresh();
        const home = await openTeamSpace(backend);
        window.location.replace(home ?? '/');
      } catch (e) {
        setError(isBackendError(e) && e.code === 'conflict' ? t('team.errors.conflict') : errorMessage(t, e));
      }
    })();
  }, [backend, mine, code, refresh, t]);

  // A used or expired link: someone already in the team goes to the administration, anyone else sees nothing.
  const [stranger, setStranger] = useState(false);
  const closed = invite.data === null;
  useEffect(() => {
    if (!backend || !closed || status === 'loading' || joining.current) return;
    void (session ? openTeamSpace(backend) : Promise.resolve(null)).then((home) => (home ? window.location.replace(home) : setStranger(true)));
  }, [backend, closed, status, session]);

  if (stranger) notFound();
  if (invite.isError) return <Notice text={errorMessage(t, invite.error)} />;
  if (!invite.data || status === 'loading' || (mine && !error)) {
    return (
      <MinimalShell>
        <div role="status" className="grid place-items-center pt-24 text-center">
          <Spinner className="size-7 text-brand" />
          {mine && <p className="mt-4 text-[16px] text-ink-2">{t('invitation.opening')}</p>}
        </div>
      </MinimalShell>
    );
  }
  if (confirming) {
    return (
      <MinimalShell>
        <ConfirmCode email={invite.data.email} onConfirmed={() => void refresh()} />
      </MinimalShell>
    );
  }

  const submit = async () => {
    if (!backend) return;
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      if (mode === 'existing') await backend.auth.signIn({ email: invite.data!.email, password });
      else {
        const res = await backend.auth.signUp(
          { email: invite.data!.email, password, fullName, phone: null, intent: 'driver', locale },
          { redirectPath: `/invitation?code=${code}` },
        );
        if (res.needsEmailConfirmation) setConfirming(true);
      }
    } catch (e) {
      if (isBackendError(e) && e.code === 'email_taken') setMode('existing');
      setErrors(fieldMessages(t, e));
      setError(isBackendError(e) && e.code === 'email_taken' ? t('invitation.hasAccount') : errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <MinimalShell>
      <span className="grid size-14 place-items-center rounded-2xl bg-night text-white">
        <ShieldCheck className="size-7" aria-hidden="true" />
      </span>
      <h1 className="font-display mt-5 text-[32px] leading-[1.08] text-ink">{t('invitation.title')}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-2">
        {invite.data.invitedBy ? t('invitation.by', { name: invite.data.invitedBy, level: t(`team.levels.${invite.data.level}`) }) : t('invitation.as', { level: t(`team.levels.${invite.data.level}`) })}
      </p>
      <p className="mt-5 rounded-xl bg-surface-2 px-4 py-3 text-[15px] break-all text-ink">
        <span className="block text-[13px] text-ink-3">{t('invitation.address')}</span>
        {invite.data.email}
      </p>

      {session && !mine ? (
        <div className="mt-6">
          {/* Whoever sent the link often opens it to check it: show them the way back before the way out. */}
          <p className="text-[16px] text-ink-2">{t(inTeam ? 'invitation.notYours' : 'invitation.otherAccount', { email: session.email ?? '' })}</p>
          {inTeam && (
            <Button size="lg" className="mt-5 w-full" onClick={() => void openTeamSpace(backend!).then((home) => window.location.assign(home ?? '/'))}>
              {t('invitation.backToTeam')}
            </Button>
          )}
          <Button
            size="lg"
            variant={inTeam ? 'ghost' : 'primary'}
            className={inTeam ? 'mt-2 w-full' : 'mt-5 w-full'}
            onClick={() => void backend?.auth.signOut({ thisDeviceOnly: true })}
          >
            {t('invitation.switch')}
          </Button>
        </div>
      ) : (
        <>
          <GoogleButton className="mt-6" redirectPath={`/invitation?code=${code}`} />
          <OrWithEmail />
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {mode === 'new' && (
              <Field label={t('auth.fullName')} error={errors.fullName}>
                {(p) => <Input {...p} autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />}
              </Field>
            )}
            <Field label={mode === 'new' ? t('invitation.choosePassword') : t('auth.password')} hint={mode === 'new' ? t('auth.passwordHelp') : undefined} error={errors.password}>
              {(p) => <PasswordInput {...p} autoComplete={mode === 'new' ? 'new-password' : 'current-password'} required minLength={mode === 'new' ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            {error && (
              <p role="alert" className="rounded-md border border-danger/30 bg-danger/8 px-3.5 py-2.5 text-[14px] text-danger-soft">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {t(mode === 'new' ? 'invitation.create' : 'invitation.signIn')}
            </Button>
          </form>
          <button type="button" onClick={() => setMode(mode === 'new' ? 'existing' : 'new')} className="mt-5 w-full text-center text-[15px] font-medium text-brand hover:underline">
            {t(mode === 'new' ? 'invitation.toExisting' : 'invitation.toNew')}
          </button>
        </>
      )}
    </MinimalShell>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <MinimalShell>
      <p role="alert" className="pt-16 text-center text-[16px] text-ink-2">
        {text}
      </p>
    </MinimalShell>
  );
}
