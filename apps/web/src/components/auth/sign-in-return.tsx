'use client';

import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { ButtonLink } from '../ui/button';
import { Spinner } from '../ui/spinner';

/** The sign-in page, keeping where the person was going. */
export const signInHref = (next: string | null) => `/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`;

/** Coming back from Google or an email link: it worked, the person is on their way. */
export function SigningIn() {
  const { t } = useI18n();
  return (
    <div role="status" className="flex flex-col items-center pt-20 text-center">
      <Spinner className="size-7 text-brand" />
      <p className="mt-4 text-[16px] text-ink-2">{t('auth.signingYouIn')}</p>
    </div>
  );
}

/** Coming back from Google or an email link: it didn't work, and what to do about it. */
export function SignInFailed({ next, detail, children }: { next: string | null; detail?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="pt-6 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-line bg-surface-1 text-danger-soft">
        <CircleAlert className="size-6" aria-hidden="true" />
      </span>
      <p role="alert" className="mx-auto mt-5 max-w-sm text-[16px] leading-relaxed text-ink-2">
        {children}
      </p>
      {detail && <p className="mx-auto mt-3 max-w-sm break-words text-[13px] text-ink-3">{t('auth.errorDetail', { detail })}</p>}
      <ButtonLink href={signInHref(next)} size="lg" className="mt-6">
        {t('auth.backToSignIn')}
      </ButtonLink>
    </div>
  );
}
