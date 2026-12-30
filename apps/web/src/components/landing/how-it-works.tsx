'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Segmented } from '../ui/choice';

const CLIENT = ['post', 'compare', 'pay'] as const;
const PRO = ['profile', 'propose', 'earn'] as const;

export function HowItWorks({ heading = 'h2' }: { heading?: 'h1' | 'h2' }) {
  const { t } = useI18n();
  const [side, setSide] = useState<'client' | 'pro'>('client');
  const H = heading;
  const steps =
    side === 'client'
      ? CLIENT.map((k) => ({ k, title: t(`landing.clientSteps.${k}.title`), body: t(`landing.clientSteps.${k}.body`) }))
      : PRO.map((k) => ({ k, title: t(`landing.proSteps.${k}.title`), body: t(`landing.proSteps.${k}.body`) }));
  return (
    <section id="how">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <H className="font-display text-[30px] leading-[1.08] text-ink sm:text-[40px]">{t('landing.howTitle')}</H>
        <Segmented
          label={t('landing.howTitle')}
          value={side}
          onChange={setSide}
          options={[
            { value: 'client', label: t('landing.howClient') },
            { value: 'pro', label: t('landing.howPro') },
          ]}
          className="[&>button]:px-4"
        />
      </div>
      <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
        {steps.map((s, i) => (
          <li key={s.k} className="border-t-2 border-brand pt-5">
            <span className="tabular font-display text-[40px] leading-none text-brand">{i + 1}</span>
            <h3 className="mt-4 text-[20px] font-semibold text-ink">{s.title}</h3>
            <p className="mt-2 max-w-[40ch] text-[16px] leading-relaxed text-ink-2">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const QUESTIONS = ['pay', 'verified', 'change', 'offline', 'zone'] as const;

export function Faq() {
  const { t } = useI18n();
  return (
    <section id="faq" className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_2fr]">
      <h2 className="font-display text-[30px] leading-[1.08] text-ink sm:text-[40px]">{t('landing.faqTitle')}</h2>
      <div className="divide-y divide-line border-y border-line">
        {QUESTIONS.map((k) => (
          <details key={k} className="group">
            <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 text-[18px] font-medium text-ink hover:text-brand">
              {t(`landing.faq.${k}.q`)}
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="max-w-[68ch] pb-6 text-[16px] leading-relaxed text-ink-2">{t(`landing.faq.${k}.a`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
