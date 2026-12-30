'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page';

const OrderForm = dynamic(() => import('./order-form').then((m) => m.OrderForm), { ssr: false, loading: () => <PageSkeleton /> });

export default function OrderPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderForm />
    </Suspense>
  );
}
