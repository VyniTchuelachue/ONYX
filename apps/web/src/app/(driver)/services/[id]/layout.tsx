import type { ReactNode } from 'react';
import { packageMeta } from '@/server/seo';

export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => packageMeta((await params).id);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
