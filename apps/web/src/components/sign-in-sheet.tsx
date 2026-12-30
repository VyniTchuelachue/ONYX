'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import { useBackend } from '@/lib/backend';
import { useSession } from '@/lib/session';
import { isDemo } from '@/lib/config';
import { Button, ButtonLink } from './ui/button';
import { Sheet } from './ui/sheet';

/** Asked at the last step of a form filled in without an account. What was typed is kept. */
export function SignInSheet({ open, onClose, next, title, body }: { open: boolean; onClose: () => void; next: string; title?: ReactNode; body?: ReactNode }) {
  const { t } = useI18n();
  const backend = useBackend();
  const { status } = useSession();
  const to = encodeURIComponent(next);
  return (
    <Sheet open={open} onClose={onClose} title={title ?? t('requestNew.signInTitle')} description={body ?? t('requestNew.signInBody')}>
      <div className="flex flex-col gap-2.5">
        <ButtonLink href={`/auth/sign-in?next=${to}`} size="lg">
          {t('requestNew.signInCta')}
        </ButtonLink>
        <ButtonLink href={`/auth/sign-up?next=${to}`} size="lg" variant="secondary">
          {t('auth.signUp')}
        </ButtonLink>
        {isDemo && backend?.auth.demo && status !== 'signed-in' && (
          <Button
            size="lg"
            variant="ghost"
            onClick={async () => {
              await backend.auth.demo!.signInAs('driver');
              onClose();
            }}
          >
            {t('auth.continueAs', { role: t('auth.demoRoles.driver') })}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
