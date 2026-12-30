'use client';
import { useParams } from 'next/navigation';
import { RequireListing } from '@/components/pro/require-listing';
import { Messages } from '@/components/messages/inbox';
export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireListing>
      {() => <Messages side="technician" base="/pro/messages" openId={id} />}
    </RequireListing>
  );
}
