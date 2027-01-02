'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@onyx/core/backend';
import { useBackend } from '@/lib/backend';
import { takeGoogleReturn } from '@/lib/google';
import { useI18n } from '@/lib/i18n';
import { safeNext, useEnter } from '@/lib/redirects';
import { SignInFailed, SigningIn, signInHref } from '@/components/auth/sign-in-return';

/** A token only works once: every render of this page shares the same exchange. */
let exchange: Promise<Session> | null = null;

/** Where Google brings people back after "Continue with Google" (lib/google.ts). */
export default function GoogleReturnPage() {
  const { t } = useI18n();
  const router = useRouter();
  const backend = useBackend();
  const enter = useEnter();
  const [failure, setFailure] = useState<{ detail: string; next: string | null } | null>(null);

  useEffect(() => {
    if (!backend) return;
    let alive = true;
    const back = takeGoogleReturn();
    const fail = (detail: string, next: string | null) => {
      console.error('[auth] Google sign-in failed:', detail);
      if (alive) setFailure({ detail, next });
    };
    void (async () => {
      if (back.kind === 'failed') return fail(back.detail, null);
      const next = safeNext(back.next);
      if (back.kind === 'cancelled') return router.replace(signInHref(next));
      try {
        exchange ??= backend.auth.signInWithGoogleToken(back.token, back.nonce);
        const session = await exchange;
        if (alive) await enter(session.profile.role, next);
      } catch (e) {
        fail(e instanceof Error ? e.message : String(e), next);
      }
    })();
    return () => {
      alive = false;
    };
  }, [backend, enter, router]);

  if (failure) {
    return (
      <SignInFailed next={failure.next} detail={failure.detail}>
        {t('auth.signInFailed')}
      </SignInFailed>
    );
  }
  return <SigningIn />;
}
