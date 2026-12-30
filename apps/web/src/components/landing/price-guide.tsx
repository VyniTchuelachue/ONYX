'use client';

import { useEffect, useState } from 'react';
import { priceRanges, type Specialty } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useInView } from '@/lib/in-view';
import { useServices } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { useCenter } from '../market/suggestions';
import { ButtonLink } from '../ui/button';

/** Counts towards a new value, so a change of trade reads as the same scale moving. */
function useCount(target: number, active: boolean) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    const from = target * 0.55;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setValue(Math.round((from + (target - from) * (1 - (1 - p) ** 3)) / 500) * 500);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, active]);
  return value;
}

// The curve: low on the sides, highest in the middle. LOW and HIGH are where the usual prices start and end.
const CURVE = 'M0 172 C70 172 96 118 160 82 C200 58 240 50 280 50 C320 50 360 58 400 82 C464 118 490 172 560 172';
const MIDDLE = 'M160 82 C200 58 240 50 280 50 C320 50 360 58 400 82 V230 H160 Z';

/**
 * What repairs usually cost, worked out from the packages technicians publish. Until a trade
 * has enough of them, the same picture shows a worked example, and says so.
 */
export function PriceGuide() {
  const { t } = useI18n();
  const fmt = useFormat();
  const services = useServices({ center: useCenter(), limit: 60 });
  const [ref, inView] = useInView<HTMLElement>('0px 0px -20% 0px');
  const [seen, setSeen] = useState(false);
  if (inView && !seen) setSeen(true);
  const [picked, setPicked] = useState<Specialty | null>(null);
  const ranges = priceRanges(services.data ?? []);
  const range = ranges.find((r) => r.specialty === picked) ?? ranges[0];
  const low = useCount(range?.low ?? 25000, seen);
  const high = useCount(range?.high ?? 32000, seen);

  return (
    <section ref={ref} className="overflow-hidden rounded-2xl bg-night text-white">
      <div className="grid lg:grid-cols-2">
        <div className="price-lines px-6 py-12 sm:px-12 sm:py-16">
          <h2 className="font-display max-w-[14ch] text-[34px] leading-[1.05] sm:text-[52px]">{t(range ? 'landing.prices.title' : 'landing.prices.exampleTitle')}</h2>
          <p className="mt-5 max-w-[44ch] text-[17px] leading-relaxed text-white/85">{t(range ? 'landing.prices.body' : 'landing.prices.exampleBody')}</p>
          {range && (
            <div role="radiogroup" aria-label={t('landing.prices.pick')} className="mt-7 flex flex-wrap gap-2">
              {ranges.map((r) => (
                <button
                  key={r.specialty}
                  type="button"
                  role="radio"
                  aria-checked={r === range}
                  onClick={() => setPicked(r.specialty)}
                  className={cn('h-11 rounded-full border px-4 text-[15px] font-medium transition-colors', r === range ? 'border-white bg-white text-ink' : 'border-white/35 text-white hover:border-white')}
                >
                  {t(`specialties.${r.specialty}`)}
                </button>
              ))}
            </div>
          )}
          <ButtonLink href="/jobs/new" size="lg" className="mt-8">
            {t('landing.prices.cta')}
          </ButtonLink>
        </div>

        <div className="price-glow grid place-items-center px-5 py-12 sm:px-10">
          <figure className="w-full max-w-[560px] rounded-2xl border border-white/12 bg-[#101815] pt-7 text-center">
            <figcaption className="px-4 text-[19px] font-medium sm:text-[22px]">{range ? t(`specialties.${range.specialty}`) : t('landing.prices.example')}</figcaption>
            <div className="relative mt-3">
              <svg key={range?.specialty ?? 'example'} viewBox="0 0 560 230" className={cn('block w-full', seen ? 'price-draw' : 'opacity-0')} aria-hidden="true">
                <defs>
                  <linearGradient id="price-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#2fbf93" stopOpacity="0.75" />
                    <stop offset="1" stopColor="#2fbf93" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={MIDDLE} fill="url(#price-fill)" className="price-area" />
                <path d={CURVE} pathLength={1} fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2" className="price-line" />
                <path d="M160 82 C200 58 240 50 280 50 C320 50 360 58 400 82" pathLength={1} fill="none" stroke="#5fe0b7" strokeWidth="4" strokeLinecap="round" className="price-line" />
              </svg>
              {(['28.6%', '71.4%'] as const).map((left, i) => (
                <span key={left} style={{ left }} className="tabular absolute top-[35.6%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#5fe0b7] bg-night px-2.5 py-1 text-[14px] font-semibold whitespace-nowrap sm:px-4 sm:py-1.5 sm:text-[18px]">
                  {fmt.money(i === 0 ? low : high)}
                </span>
              ))}
              <span className="absolute top-[56%] left-1/2 -translate-x-1/2 text-[16px] font-medium sm:text-[18px]">{t('landing.prices.usual')}</span>
              <span className="absolute bottom-[7%] left-[5%] text-[13px] text-white/70 sm:text-[15px]">{t('landing.prices.cheaper')}</span>
              <span className="absolute right-[5%] bottom-[7%] text-[13px] text-white/70 sm:text-[15px]">{t('landing.prices.dearer')}</span>
            </div>
            <p className="border-t border-white/12 px-4 py-3.5 text-[14px] text-white/75">{range ? t('landing.prices.source', { count: range.count }) : t('landing.prices.exampleNote')}</p>
          </figure>
        </div>
      </div>
    </section>
  );
}
