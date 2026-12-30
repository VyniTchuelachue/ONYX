'use client';

import { useState, type ReactNode } from 'react';
import { BadgeCheck, Check, ChevronDown, MapPin, Star } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useInView } from '@/lib/in-view';
import { cn } from '@/lib/utils';
import { Logo } from '../brand';
import { Photo } from '../market/cards';
import { Segmented } from '../ui/choice';
import { PlayToggle } from '../ui/play-toggle';

const CLIENT = ['post', 'compare', 'pay'] as const;
const PRO = ['profile', 'propose', 'earn'] as const;
type Step = (typeof CLIENT)[number] | (typeof PRO)[number];

const SCENES: Record<Step, () => ReactNode> = { post: PostScene, compare: CompareScene, pay: PayScene, profile: ProfileScene, propose: ProposeScene, earn: EarnScene };

/** Three steps, each shown as a small moving scene made with the real pieces of the app. */
export function HowItWorks({ heading = 'h2', only }: { heading?: 'h1' | 'h2'; only?: 'client' | 'pro' }) {
  const { t } = useI18n();
  const [side, setSide] = useState<'client' | 'pro'>(only ?? 'client');
  const [paused, setPaused] = useState(false);
  const [ref, inView] = useInView<HTMLElement>('20% 0px');
  const H = heading;
  const steps =
    side === 'client'
      ? CLIENT.map((k) => ({ k, title: t(`landing.clientSteps.${k}.title`), body: t(`landing.clientSteps.${k}.body`) }))
      : PRO.map((k) => ({ k, title: t(`landing.proSteps.${k}.title`), body: t(`landing.proSteps.${k}.body`) }));
  return (
    <section ref={ref} id="how" className="scroll-mt-24">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5 sm:mb-10">
        <H className="font-display text-[34px] leading-[1.05] text-ink sm:text-[48px]">{t('landing.howTitle')}</H>
        {!only && (
        <Segmented
          label={t('landing.howTitle')}
          value={side}
          onChange={setSide}
          options={[
            { value: 'client', label: t('landing.howClient') },
            { value: 'pro', label: t('landing.howPro') },
          ]}
          className="max-sm:w-full [&>button]:h-11 [&>button]:px-5"
        />
        )}
      </div>
      <ol key={side} data-paused={paused || !inView} className="scene-stage grid gap-x-7 gap-y-10 md:grid-cols-3">
        {steps.map(({ k, title, body }, i) => {
          const Scene = SCENES[k];
          return (
            <li key={k}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-3 md:aspect-[5/4]">
                <div aria-hidden="true" className="absolute inset-0">
                  <Scene />
                </div>
                {i === 0 && <PlayToggle playing={!paused} onToggle={() => setPaused((p) => !p)} className="absolute right-4 bottom-4" />}
              </div>
              <h3 className="font-display mt-5 text-[24px] leading-tight text-ink sm:text-[27px]">{title}</h3>
              <p className="mt-2 max-w-[42ch] text-[16px] leading-relaxed text-ink-2">{body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** A piece of the app floating over a photo. `at` is when it appears in the loop, in seconds. */
export function Chip({ at, className, children }: { at: number; className?: string; children: ReactNode }) {
  return (
    <div style={{ animationDelay: `${at}s` }} className={cn('scene-pop absolute rounded-xl bg-white text-ink shadow-[0_12px_32px_-8px_rgb(22_32_28/0.35)]', className)}>
      {children}
    </div>
  );
}

function PostScene() {
  const { t } = useI18n();
  return (
    <div className="scene-aurora absolute inset-0">
      <div className="absolute inset-x-[9%] top-[13%] rounded-xl bg-white p-4 shadow-[0_20px_50px_-20px_rgb(0_60_46/0.45)] sm:p-5">
        <Logo height={13} />
        <div className="mt-4 rounded-lg border border-line px-3 py-2.5">
          <span className="scene-type text-[15px] font-medium whitespace-nowrap text-ink">{t('landing.scene.job')}</span>
        </div>
        <div className="mt-2.5 flex gap-2 text-[13px] font-medium whitespace-nowrap">
          <span className="scene-pop rounded-full bg-brand-tint px-3 py-1.5 text-brand" style={{ animationDelay: '1.7s' }}>
            {t('landing.scene.budget')}
          </span>
          <span className="scene-pop rounded-full bg-surface-2 px-3 py-1.5 text-ink-2" style={{ animationDelay: '2s' }}>
            {t('landing.scene.when')}
          </span>
        </div>
        <div className="relative mt-4 h-10">
          <span className="scene-press absolute inset-0 grid place-items-center rounded-full bg-brand text-[14px] font-medium text-white">{t('landing.scene.post')}</span>
          <span className="scene-pop absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-brand-tint text-[14px] font-semibold text-brand" style={{ animationDelay: '3.3s' }}>
            <Check className="size-4" strokeWidth={3} />
            {t('landing.scene.posted')}
          </span>
        </div>
      </div>
    </div>
  );
}

const OFFERS = [
  { n: '09', name: 'Froid Auto Bali', price: 25000, rating: 4.9 },
  { n: '01', name: 'Garage Akwa Auto', price: 28000, rating: 4.8 },
  { n: '16', name: 'Clim Express', price: 32000, rating: 4.6 },
];

function CompareScene() {
  const fmt = useFormat();
  return (
    <>
      <Photo src="/photos/how-compare.webp" className="scene-drift object-left" />
      {OFFERS.map((o, i) => (
        <Chip key={o.n} at={0.5 + i * 0.7} className={cn('right-[4%] flex w-[54%] items-center gap-2.5 p-2.5', i === 0 && 'scene-chosen', ['top-[9%]', 'top-[37%]', 'top-[65%]'][i])}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/people/pro-${o.n}.webp`} alt="" loading="lazy" className="size-10 shrink-0 rounded-full object-cover" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-semibold">{o.name}</span>
            <span className="tabular mt-0.5 flex items-center gap-1 text-[13px] text-ink-2">
              <Star className="size-3 fill-star text-star max-sm:hidden" />
              <span className="max-sm:hidden">{fmt.number(o.rating, 1)}</span>
              <span className="font-semibold text-ink sm:ml-auto">{fmt.money(o.price)}</span>
            </span>
          </span>
        </Chip>
      ))}
    </>
  );
}

function PayScene() {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <>
      <Photo src="/photos/how-pay.webp" className="scene-drift origin-bottom object-top" />
      <Chip at={0.7} className="right-[4%] bottom-[4%] flex items-center gap-3 py-3 pr-5 pl-3">
        <span className="grid size-10 place-items-center rounded-full bg-brand text-white">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5 10 17.5 19 7" pathLength={1} className="scene-check" />
          </svg>
        </span>
        <span className="leading-tight">
          <span className="block text-[13px] text-ink-2">{t('landing.scene.done')}</span>
          <span className="tabular block text-[18px] font-semibold">{fmt.money(25000)}</span>
        </span>
      </Chip>
      <Chip at={1.8} className="top-[4%] left-[4%] px-3 py-1.5 text-[12px] font-medium sm:text-[13px]">
        {t('landing.scene.methods')}
      </Chip>
    </>
  );
}

function ProfileScene() {
  const { t } = useI18n();
  return (
    <>
      <Photo src="/photos/how-profile.webp" className="scene-drift object-left" />
      <Chip at={0.6} className="top-[10%] right-[5%] w-[48%] p-3.5">
        <p className="text-[14px] leading-tight font-semibold">Garage Akwa Auto</p>
        <p className="mt-1 flex items-center gap-1 text-[13px] text-ink-2">
          <MapPin className="size-3.5" />
          Akwa, Douala
        </p>
        <p className="mt-2.5 text-[13px] text-ink-2">{t('landing.scene.trades')}</p>
      </Chip>
      <Chip at={1.8} className="right-[24%] bottom-4 flex h-11 items-center gap-2 pr-4 pl-3 text-[14px] font-semibold text-brand">
        <BadgeCheck className="size-5 fill-brand text-white" />
        {t('technicians.verified')}
      </Chip>
    </>
  );
}

function ProposeScene() {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <>
      <Photo src="/photos/how-propose.webp" className="scene-drift object-left" />
      <Chip at={0.5} className="top-[8%] right-[5%] w-[54%] p-3.5">
        <p className="text-[12px] font-medium text-brand">{t('landing.scene.newJob')}</p>
        <p className="mt-1 text-[14px] leading-snug font-semibold">{t('landing.scene.job')}</p>
        <p className="mt-1 text-[13px] text-ink-2">Makepe, 2,3 km</p>
      </Chip>
      <Chip at={1.8} className="right-[5%] bottom-[8%] w-[54%] p-3.5">
        <p className="text-[13px] text-ink-2">{t('landing.scene.yourPrice')}</p>
        <p className="tabular text-[20px] font-semibold">{fmt.money(25000)}</p>
        <span className="scene-press mt-2.5 grid h-9 place-items-center rounded-full bg-brand text-[13px] font-medium text-white">{t('landing.scene.send')}</span>
      </Chip>
    </>
  );
}

function EarnScene() {
  const { t } = useI18n();
  const fmt = useFormat();
  const bars = [35, 52, 44, 68, 61, 88];
  return (
    <>
      <Photo src="/photos/how-earn.webp" className="scene-drift object-[30%_30%]" />
      <Chip at={0.6} className="top-[6%] right-[4%] w-[46%] p-3.5">
        <p className="text-[13px] text-ink-2">{t('landing.scene.youKeep')}</p>
        <p className="tabular text-[20px] font-semibold">{fmt.money(22500)}</p>
        <div className="mt-3 flex h-12 items-end gap-1.5">
          {bars.map((h, i) => (
            <span key={i} style={{ height: `${h}%`, animationDelay: `${1 + i * 0.12}s` }} className={cn('scene-bar flex-1 rounded-t-[4px]', i === bars.length - 1 ? 'bg-brand' : 'bg-brand/25')} />
          ))}
        </div>
      </Chip>
    </>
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
