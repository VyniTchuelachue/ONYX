import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Invitation } from '@/components/auth/invitation';

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Where a private link to join the ONYX team leads. Without a code, the page does not exist. */
export default async function InvitationPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  if (!code || !/^[0-9a-f]{32,64}$/.test(code)) notFound();
  return <Invitation code={code} />;
}
