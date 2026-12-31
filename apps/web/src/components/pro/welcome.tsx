'use client';

import { useState, type ReactNode } from 'react';
import { BadgeCheck, Check, ChevronDown, MapPin, Star, TriangleAlert, Wrench } from 'lucide-react';
import { COMMISSION_RATE, commissionFor } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useInView } from '@/lib/in-view';
import { cn } from '@/lib/utils';
import { InstallButton, OtherAppLink, PhonePreview } from '../install/install-ui';
import { FilmBackdrop } from '../landing/hero-film';
import { Chip, HowItWorks } from '../landing/how-it-works';
import { Photo } from '../market/cards';
import { Footer } from '../shell/footer';
import { AppIcon } from '../brand';
import { ButtonLink } from '../ui/button';

const SIGN_UP = '/auth/sign-up?intent=technician';
const WRAP = 'mx-auto w-full max-w-[1240px] px-5 sm:px-6';
const H2 = 'font-display text-[34px] leading-[1.05] sm:text-[52px]';

/** The first page of ONYX Pro for someone not signed in: what it brings them, and the way in. */
export function ProWelcome() {
  return (
    <div className="-mb-12">
      <Hero />
      <div className={cn(WRAP, 'space-y-24 py-20 sm:space-y-32 sm:py-28')}>
        <Earnings />
        <HowItWorks only="pro" />
        <Benefits />
        <Questions />
      </div>
      <Install />
      <Footer />
    </div>
  );
}

function Hero() {
  const { t, ta } = useI18n();
  return (
    <section className="relative isolate overflow-hidden bg-night text-white">
      <FilmBackdrop
        name="technician"
        poster="/photos/technician-film-hd.webp"
        className="absolute inset-x-0 top-0 -z-20 h-[400px] md:h-full"
        position="object-[72%_30%] md:object-[50%_35%]"
        toggleClassName="absolute top-4 right-4 z-10 md:top-auto md:right-6 md:bottom-6"
      />
      <div className="absolute inset-x-0 top-0 -z-10 h-[400px] bg-linear-to-t from-night via-night/20 to-night/10 md:h-full md:bg-linear-to-r md:from-night md:via-night/70 md:to-night/10" />
      <div className={cn(WRAP, 'grid items-center gap-10 pt-64 pb-12 md:min-h-[680px] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:py-20')}>
        <div>
          <h1 className="font-display text-[46px] leading-[0.98] sm:text-[68px] lg:text-[80px]">{t('proHome.title')}</h1>
          <p className="mt-6 max-w-[44ch] text-[18px] leading-relaxed text-white/90 sm:text-[21px]">{t('proHome.sub')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={SIGN_UP} size="lg" className="max-sm:w-full">
              {t('landing.workCta')}
            </ButtonLink>
            <InstallButton app="pro" size="lg" variant="white" className="max-sm:w-full" />
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-2.5 text-[16px] text-white/90">
            {ta('proHome.facts').map((f) => (
              <li key={f} className="flex items-center gap-2">
                <Check className="size-5 text-[#5fe0b7]" strokeWidth={2.5} aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <Alerts />
      </div>
    </section>
  );
}

/** Jobs coming in, as the app shows them. */
function Alerts() {
  const { t, ta } = useI18n();
  const fmt = useFormat();
  const jobs = ta('installPro.sampleJobs');
  const rows = [
    { place: 'Akwa', km: 1.2, price: 30000 },
    { place: 'Bonapriso', km: 2.6, price: 18000 },
    { place: 'Makepe', km: 4.1, price: 45000 },
  ];
  return (
    <div aria-hidden="true" className="relative hidden h-[88px] w-[360px] self-end justify-self-end md:mr-20 md:block">
      {rows.map((r, i) => (
        <div
          key={r.place}
          style={{ animationDelay: `${0.8 + i * 3}s` }}
          className={cn('scene-turn absolute inset-0 rounded-2xl bg-white p-4 text-ink shadow-[0_20px_50px_-12px_rgb(0_0_0/0.6)]', i > 0 && 'motion-reduce:hidden')}
        >
          <div className="flex items-center gap-3">
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', i === 1 ? 'bg-danger/10 text-danger-soft' : 'bg-brand-tint text-brand')}>
              {i === 1 ? <TriangleAlert className="size-5" /> : <Wrench className="size-5" />}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className={cn('block text-[12px] font-medium', i === 1 ? 'text-danger-soft' : 'text-brand')}>{i === 1 ? t('proHome.urgent') : t('landing.scene.newJob')}</span>
              <span className="mt-0.5 block truncate text-[16px] font-semibold">{jobs[i]}</span>
              <span className="tabular mt-0.5 flex text-[14px] text-ink-2">
                {r.place}, {fmt.distance(r.km)}
                <span className="ml-auto font-semibold text-ink">{fmt.money(r.price)}</span>
              </span>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

const WEEKS = 4;

/** Their own numbers, minus the real commission. */
function Earnings() {
  const { t } = useI18n();
  const fmt = useFormat();
  const [jobs, setJobs] = useState(6);
  const [price, setPrice] = useState(20000);
  const total = jobs * price * WEEKS;
  const fee = commissionFor(price) * jobs * WEEKS;
  return (
    <section className="grid gap-8 lg:grid-cols-2 lg:gap-16">
      <div className="self-center">
        <h2 className={cn(H2, 'text-ink')}>{t('proHome.earn.title')}</h2>
        <p className="mt-4 max-w-[46ch] text-[17px] leading-relaxed text-ink-2">{t('proHome.earn.body')}</p>
        <div className="mt-9 space-y-8">
          <Slider label={t('proHome.earn.jobs')} value={jobs} text={String(jobs)} min={1} max={20} step={1} onChange={setJobs} />
          <Slider label={t('proHome.earn.price')} value={price} text={fmt.money(price)} min={5000} max={100000} step={1000} onChange={setPrice} />
        </div>
      </div>
      <div className="price-glow overflow-hidden rounded-2xl bg-night p-5 text-white sm:p-10">
        <div className="rounded-2xl border border-white/12 bg-[#101815] p-6 sm:p-8">
          <p className="text-[17px] text-white/80">{t('proHome.earn.keep')}</p>
          <output className="tabular font-display mt-1 block text-[34px] leading-none whitespace-nowrap sm:text-[60px]">{fmt.money(total - fee)}</output>
          <p className="mt-2 text-[15px] text-white/70">{t('proHome.earn.period')}</p>
          <div className="mt-8 flex h-4 gap-1 overflow-hidden rounded-full" aria-hidden="true">
            <span className="rounded-l-full bg-[#2fbf93]" style={{ width: `${(1 - COMMISSION_RATE) * 100}%` }} />
            <span className="flex-1 rounded-r-full bg-white/30" />
          </div>
          <dl className="tabular mt-5 space-y-3 text-[16px]">
            <Line label={t('proHome.earn.total')} value={fmt.money(total)} />
            <Line label={t('proHome.earn.fee')} value={`−\u00a0${fmt.money(fee)}`} />
            <Line label={t('proHome.earn.subscription')} value={fmt.money(0)} />
          </dl>
          <p className="mt-6 border-t border-white/12 pt-4 text-[14px] text-white/70">{t('proHome.earn.note')}</p>
        </div>
      </div>
    </section>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-white/80">{label}</dt>
      <dd className="font-semibold whitespace-nowrap">{value}</dd>
    </div>
  );
}

function Slider({ label, value, text, onChange, ...range }: { label: string; value: number; text: string; min: number; max: number; step: number; onChange: (n: number) => void }) {
  const filled = ((value - range.min) / (range.max - range.min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-[17px] font-medium text-ink">{label}</span>
        <span className="tabular font-display text-[24px] text-brand">{text}</span>
      </span>
      <input type="range" {...range} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} style={{ '--filled': `${filled}%` } as React.CSSProperties} className="onyx-range mt-3" />
    </label>
  );
}

function Benefits() {
  const { t } = useI18n();
  const fmt = useFormat();
  const [ref, inView] = useInView<HTMLElement>('10% 0px');
  return (
    <section ref={ref}>
      <h2 className={cn(H2, 'max-w-[16ch] text-ink')}>{t('proHome.benefits.title')}</h2>
      <div data-paused={!inView} className="scene-stage mt-9 grid gap-5 lg:grid-cols-6">
        <Tile className="min-h-[400px] bg-night text-white lg:col-span-4" title={t('proHome.benefits.sos.title')} body={t('proHome.benefits.sos.body')} dark>
          <Photo src="/photos/pro-night.webp" className="absolute inset-0 -z-10 object-[70%_50%]" />
          <span className="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/30 to-transparent" />
          <Chip at={0.6} className="top-6 right-6 flex items-center gap-3 py-3 pr-4 pl-3">
            <span className="relative grid size-10 place-items-center rounded-full bg-danger text-white">
              <span className="absolute inset-0 animate-pulse-ring rounded-full bg-danger/40" />
              <TriangleAlert className="relative size-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold">{t('proHome.benefits.sos.alert')}</span>
              <span className="mt-0.5 flex items-center gap-1 text-[13px] text-ink-2">
                <MapPin className="size-3.5" />
                Bonapriso, {fmt.distance(2.6)}
              </span>
            </span>
          </Chip>
        </Tile>

        <Tile className="min-h-[400px] bg-brand-tint text-ink lg:col-span-2" title={t('proHome.benefits.packages.title')} body={t('proHome.benefits.packages.body')}>
          <div aria-hidden="true" className="absolute inset-x-6 top-6 overflow-hidden rounded-xl bg-white shadow-[0_18px_40px_-20px_rgb(0_60_46/0.5)]">
            <Photo src="/photos/pro-tools.webp" className="h-[110px]" />
            <div className="p-4">
              <p className="text-[15px] font-semibold">{t('proHome.benefits.packages.sample')}</p>
              <p className="tabular mt-1 flex items-center text-[15px] text-ink-2">
                {fmt.duration(60)}
                <span className="ml-auto text-[18px] font-semibold text-brand">{fmt.money(25000)}</span>
              </p>
            </div>
          </div>
        </Tile>

        <Tile className="min-h-[420px] bg-surface-2 sm:min-h-[360px] text-ink lg:col-span-3" title={t('proHome.benefits.messages.title')} body={t('proHome.benefits.messages.body')}>
          <div aria-hidden="true" className="absolute inset-x-6 top-6 space-y-2.5 text-[15px]">
            <Bubble at={0.4}>{t('proHome.benefits.messages.client')}</Bubble>
            <Bubble at={1.6} mine>
              {t('proHome.benefits.messages.you')}
            </Bubble>
            <Bubble at={2.8}>{t('proHome.benefits.messages.thanks')}</Bubble>
          </div>
        </Tile>

        <Tile className="min-h-[360px] bg-[#fdf2dc] text-ink lg:col-span-3" title={t('proHome.benefits.reviews.title')} body={t('proHome.benefits.reviews.body')}>
          <div aria-hidden="true" className="absolute inset-x-6 top-6 rounded-xl bg-white p-5 shadow-[0_18px_40px_-22px_rgb(138_83_0/0.5)]">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/people/pro-01.webp" alt="" loading="lazy" className="size-12 rounded-full object-cover" />
              <p className="min-w-0 flex-1 truncate text-[16px] font-semibold">Garage Akwa Auto</p>
              <BadgeCheck className="size-6 shrink-0 fill-brand text-white" />
            </div>
            <div className="mt-4 flex gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="scene-pop" style={{ animationDelay: `${0.5 + i * 0.18}s` }}>
                  <Star className="size-7 fill-star text-star" />
                </span>
              ))}
            </div>
          </div>
        </Tile>
      </div>
    </section>
  );
}

/** A picture of the feature on top, its words at the bottom. */
function Tile({ title, body, dark = false, className, children }: { title: string; body: string; dark?: boolean; className?: string; children: ReactNode }) {
  return (
    <article className={cn('relative isolate flex flex-col justify-end overflow-hidden rounded-2xl p-6 sm:p-8', className)}>
      {children}
      <h3 className="font-display text-[26px] leading-tight sm:text-[30px]">{title}</h3>
      <p className={cn('mt-2 max-w-[44ch] text-[16px] leading-relaxed', dark ? 'text-white/85' : 'text-ink-2')}>{body}</p>
    </article>
  );
}

function Bubble({ at, mine = false, children }: { at: number; mine?: boolean; children: ReactNode }) {
  return (
    <p style={{ animationDelay: `${at}s` }} className={cn('scene-pop w-fit max-w-[80%] rounded-2xl px-4 py-2.5', mine ? 'ml-auto rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-white text-ink')}>
      {children}
    </p>
  );
}

const QUESTIONS = ['cost', 'verify', 'paid', 'area', 'client'] as const;

function Questions() {
  const { t } = useI18n();
  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_2fr]">
      <h2 className={cn(H2, 'text-ink')}>{t('proHome.faq.title')}</h2>
      <div className="divide-y divide-line border-y border-line">
        {QUESTIONS.map((k) => (
          <details key={k} className="group">
            <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 text-[18px] font-medium text-ink hover:text-brand">
              {t(`proHome.faq.${k}.q`)}
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="max-w-[68ch] pb-6 text-[16px] leading-relaxed text-ink-2">{t(`proHome.faq.${k}.a`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Install() {
  const { t } = useI18n();
  return (
    <section className="overflow-hidden bg-brand text-white">
      <div className={cn(WRAP, 'grid items-end gap-10 pt-16 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:pt-20')}>
        <div className="self-center md:pb-20">
          <AppIcon size={76} pro className="shadow-[0_16px_40px_-12px_rgb(0_0_0/0.5)]" />
          <h2 className="font-display mt-7 text-[40px] leading-[1.02] sm:text-[64px]">{t('proHome.install.title')}</h2>
          <p className="mt-4 max-w-[44ch] text-[18px] leading-relaxed text-white/90">{t('proHome.install.body')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <InstallButton app="pro" size="lg" variant="white" />
            <ButtonLink href={SIGN_UP} size="lg" className="border border-white/60 bg-transparent hover:bg-white/10">
              {t('landing.workCta')}
            </ButtonLink>
          </div>
          <OtherAppLink app="driver" className="mt-8 text-white" />
        </div>
        <PhonePreview app="pro" className="mx-auto -mb-24 origin-bottom md:mr-10 md:scale-110" />
      </div>
    </section>
  );
}
