'use client';

import { useI18n } from '@/lib/i18n';
import { RequireSession } from '@/components/page';
import { Messages } from '@/components/messages/inbox';

export default function MessagesPage() {
  const { t } = useI18n();
  return (
    <RequireSession title={t('messages.title')} body={t('messages.signInBody')}>
      <Messages side="client" base="/messages" />
    </RequireSession>
  );
}
