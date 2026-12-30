import type { ReactNode } from 'react';
import { technicianMeta } from '@/server/seo';

export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => technicianMeta((await params).id);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
