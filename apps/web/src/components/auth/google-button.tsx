'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/i18n';
import { useBackend } from '@/lib/backend';
import { errorMessage } from '@/lib/errors';
import { isDemo } from '@/lib/config';
import { leaveForGoogle } from '@/lib/google';
import { Spinner } from '../ui/spinner';
import { cn } from '@/lib/utils';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * "Continue with Google", in Google's dark-theme button colours. Creates the account the
 * first time, with no email to confirm. Only offered with Supabase (the demo has no Google).
 */
export function GoogleButton({ redirectPath, className }: { redirectPath?: string; className?: string }) {
  const { t } = useI18n();
  const backend = useBackend();
  const [busy, setBusy] = useState(false);
  if (isDemo) return null;

  return (
    <button
      type="button"
      disabled={!backend || busy}
      aria-busy={busy || undefined}
      onClick={async () => {
        if (!backend) return;
        setBusy(true);
        try {
          // The page now leaves for Google; it comes back to /auth/google, or to /auth/callback through Supabase.
          if (!(await leaveForGoogle(redirectPath))) await backend.auth.signInWithProvider('google', { redirectPath });
        } catch (e) {
          toast.error(errorMessage(t, e));
          setBusy(false);
        }
      }}
      className={cn(
        'flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white text-[15px] font-medium text-[#1f1f1f] transition-colors hover:bg-surface-2 disabled:opacity-60',
        className,
      )}
    >
      {busy ? <Spinner className="size-5" /> : <GoogleLogo />}
      {t('auth.continueWithGoogle')}
    </button>
  );
}

/** "or with your email", between the Google button and the email form. */
export function OrWithEmail() {
  const { t } = useI18n();
  if (isDemo) return null;
  return (
    <div className="my-5 flex items-center gap-3 text-[13px] text-ink-3" role="separator">
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
      {t('auth.orWithEmail')}
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}
