'use client';

import { useParams } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { RequireSession } from '@/components/page';
import { Messages } from '@/components/messages/inbox';

export default function ConversationPage() {
  const { t } = useI18n();
  const { id } = useParams<{ id: string }>();
  return (
    <RequireSession title={t('messages.title')} body={t('messages.signInBody')}>
      <Messages side="client" base="/messages" openId={id} />
    </RequireSession>
  );
}
