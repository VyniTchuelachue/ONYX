import type { Metadata } from 'next';
import { createTranslator } from '@onyx/core';
import { getRequestLocale } from '@/lib/locale-server';
import { Faq, HowItWorks } from '@/components/landing/how-it-works';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = createTranslator(await getRequestLocale());
  return { title: t('landing.howTitle') };
}

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-[1240px] space-y-20 px-4 pt-10 sm:px-6 sm:pt-16">
      <HowItWorks heading="h1" />
      <Faq />
    </div>
  );
}
