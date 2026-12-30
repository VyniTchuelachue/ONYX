'use client';

import dynamic from 'next/dynamic';
import { PageSkeleton } from '@/components/page';

// Restores a draft from this tab's storage, so it renders on the client only.
const JobForm = dynamic(() => import('./job-form').then((m) => m.JobForm), { ssr: false, loading: () => <PageSkeleton /> });

export default function NewJobPage() {
  return <JobForm />;
}
