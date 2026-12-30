'use client';
import { RequireListing } from '@/components/pro/require-listing';
import { Messages } from '@/components/messages/inbox';
export default function MessagesPage() {
  return (
    <RequireListing>
      {() => <Messages side="technician" base="/pro/messages" />}
    </RequireListing>
  );
}
