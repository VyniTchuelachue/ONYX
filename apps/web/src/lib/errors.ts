import { isBackendError } from '@onyx/core/backend';
import type { MessageKey, Translator } from '@onyx/core';

/** A translated, actionable message for any error the backend can throw. */
export function errorMessage(t: Translator['t'], error: unknown): string {
  if (isBackendError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return t('auth.invalidCredentials');
      case 'email_taken':
        return t('auth.emailTaken');
      case 'unknown':
        return t('errors.generic');
      default:
        return t(`errors.${error.code}` as MessageKey);
    }
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return t('errors.network');
  return t('errors.generic');
}

/** Field-level messages from a failed zod check of a core schema, keyed by field path. */
export function issueMessages(t: Translator['t'], issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const field = issue.path.join('.');
    const key = `errors.${issue.message}`;
    const text = t(key as MessageKey);
    // zod's own English sentences are not translation keys.
    out[field] ??= /^[a-z_]+$/.test(issue.message) && text !== key ? text : t('errors.invalid');
  }
  return out;
}

/** Field-level messages from a BackendError('validation'), keyed by field path. */
export function fieldMessages(t: Translator['t'], error: unknown): Record<string, string> {
  if (!isBackendError(error) || !error.fields) return {};
  return Object.fromEntries(
    Object.entries(error.fields).map(([field, key]) => [field, t(`errors.${key}` as MessageKey)]),
  );
}
