'use client';

import { useEffect } from 'react';
import { Dashboard } from '@/components/dashboard';
import { Landing } from '@/components/landing/landing';
import { PageSkeleton } from '@/components/page';
import { createPersistentStore } from '@/lib/external-store';
import { useSession } from '@/lib/session';

/** Remembers that this device was signed in, so returning clients don't see the landing page flash. */
const wasSignedIn = createPersistentStore<boolean>('onyx.signed-in', false);

export default function HomePage() {
  const { status } = useSession();
  const hint = wasSignedIn.useValue();
  useEffect(() => {
    if (status !== 'loading') wasSignedIn.set(status === 'signed-in');
  }, [status]);
  if (status === 'signed-in') return <Dashboard />;
  if (status === 'loading' && hint) return <PageSkeleton />;
  return <Landing />;
}
