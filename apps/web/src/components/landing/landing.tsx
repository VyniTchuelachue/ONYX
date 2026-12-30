'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { InstallPromo } from '../install/install-ui';
import { Block, CategoryTiles, NearbyPros, PopularServices } from '../market/suggestions';
import { Photo } from '../market/cards';
import { HeroFilm } from './hero-film';
import { PriceGuide } from './price-guide';
import { SearchBox } from '../market/search-box';
import { ButtonLink } from '../ui/button';
import { Faq, HowItWorks } from './how-it-works';

export function Landing() {
  const { t, ta } = useI18n();
  return (
    <div className="mx-auto max-w-[1240px] space-y-20 px-4 sm:space-y-28 sm:px-6">
      <Hero />

      <Block title={t('landing.categoriesTitle')}>
        <CategoryTiles />
      </Block>

      <Block title={t('landing.prosTitle')} body={t('landing.prosBody')} href="/technicians" linkLabel={t('landing.prosAll')}>
        <NearbyPros />
      </Block>

      <HowItWorks />

      <PriceGuide />

      <Block title={t('landing.servicesTitle')} body={t('landing.servicesBody')} href="/services" linkLabel={t('landing.servicesAll')}>
        <PopularServices />
      </Block>

      <section className="relative isolate overflow-hidden rounded-2xl bg-night text-white">
        <div className="absolute inset-0 -z-10 md:left-1/3">
          <Photo src="/photos/roadside.webp" />
          <div className="absolute inset-0 bg-night/75 md:bg-transparent md:bg-linear-to-r md:from-night md:via-night/60 md:to-night/5" />
        </div>
        <div className="max-w-[560px] px-6 py-14 sm:px-12 sm:py-20">
          <h2 className="font-display text-[34px] leading-[1.05] sm:text-[48px]">{t('landing.sosTitle')}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-white/90">{t('landing.sosBody')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/request/new" size="lg">
              {t('landing.sosCta')}
            </ButtonLink>
            <ButtonLink href="/assistant" size="lg" variant="white">
              {t('landing.sosAssistant')}
            </ButtonLink>
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-display text-[30px] leading-[1.08] text-ink sm:text-[40px]">{t('landing.pricingTitle')}</h2>
        <div className="mt-7 grid gap-5 md:grid-cols-2">
          <Price title={t('landing.pricingClient')} price={t('landing.pricingClientPrice')} points={ta('landing.pricingClientPoints')} />
          <Price title={t('landing.pricingPro')} price={t('landing.pricingProPrice')} points={ta('landing.pricingProPoints')} pro />
        </div>
      </section>

      <InstallPromo />

      <Faq />

      <section className="flex flex-col items-start gap-6 border-t border-line pt-14 pb-10 md:flex-row md:items-center md:justify-between">
        <h2 className="font-display max-w-[18ch] text-[34px] leading-[1.05] text-ink sm:text-[48px]">{t('landing.ctaTitle')}</h2>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/jobs/new" size="lg">
            {t('jobs.postCta')}
          </ButtonLink>
          <ButtonLink href="/technicians" size="lg" variant="secondary">
            {t('nav.find')}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function Hero() {
  const { t, ta } = useI18n();
  const router = useRouter();
  const [side, setSide] = useState<'client' | 'pro'>('client');
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-night text-white max-sm:-mx-4 max-sm:rounded-none sm:mt-6 md:bg-transparent">
      <HeroFilm className="absolute inset-x-0 top-0 -z-20 h-[340px] md:h-full" />
      <div className="absolute inset-x-0 top-0 -z-10 h-[340px] bg-linear-to-t from-night via-night/25 to-transparent md:h-full md:bg-linear-to-r md:from-night/90 md:via-night/50 md:to-transparent" />
      <div className="flex min-h-[560px] max-w-[660px] lg:min-h-[600px] flex-col justify-end px-5 pt-60 pb-8 sm:px-12 sm:pb-14 md:justify-center md:pt-14">
        <h1 className="font-display text-[42px] leading-[1] sm:text-[58px] lg:text-[62px]">{side === 'client' ? t('landing.title') : t('landing.workTitle')}</h1>
        <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-white/90 sm:text-[19px]">{side === 'client' ? t('landing.sub') : t('landing.workSub')}</p>

        <div className="mt-7 rounded-[28px] bg-night/60 p-3 backdrop-blur-md sm:p-4">
          <div role="radiogroup" aria-label={t('landing.searchLabel')} className="grid grid-cols-[1.3fr_1fr] gap-1 rounded-full bg-white/12 p-1 sm:grid-cols-2">
            {(['client', 'pro'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={side === s}
                onClick={() => setSide(s)}
                className={cn('h-11 rounded-full text-[14px] font-medium whitespace-nowrap transition-colors sm:text-[15px]', side === s ? 'bg-white text-ink' : 'text-white hover:bg-white/10')}
              >
                {s === 'client' ? t('landing.hire') : t('landing.work')}
              </button>
            ))}
          </div>
          {side === 'client' ? (
            <>
              <SearchBox
                className="mt-3 border-white"
                label={t('landing.searchLabel')}
                placeholder={t('landing.searchPlaceholder')}
                onSearch={(q) => router.push(q ? `/technicians?q=${encodeURIComponent(q)}` : '/technicians')}
              />
              <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
                <span className="text-[14px] text-white/85">{t('landing.popular')}</span>
                {ta('landing.popularSearches').map((q) => (
                  <Link key={q} href={`/services?q=${encodeURIComponent(q)}`} className="rounded-full border border-white/50 px-3 py-1 text-[14px] text-white hover:bg-white hover:text-ink">
                    {q}
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <ButtonLink href="/auth/sign-up?intent=technician" size="lg">
                {t('landing.workCta')}
              </ButtonLink>
              <ButtonLink href="/how-it-works" size="lg" variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
                {t('landing.workHow')}
              </ButtonLink>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Price({ title, price, points, pro = false }: { title: string; price: string; points: readonly string[]; pro?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={cn('flex flex-col rounded-2xl p-7 sm:p-9', pro ? 'bg-night text-white' : 'bg-brand-tint text-ink')}>
      <p className={cn('text-[17px] font-medium', pro ? 'text-white/80' : 'text-ink-2')}>{title}</p>
      <p className="font-display mt-2 text-[34px] leading-tight sm:text-[42px]">{price}</p>
      <ul className="mt-6 mb-8 space-y-3">
        {points.map((p) => (
          <li key={p} className="flex gap-3 text-[16px] leading-snug">
            <Check className={cn('mt-0.5 size-5 shrink-0', pro ? 'text-[#5fd3b0]' : 'text-brand')} aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      <ButtonLink href={pro ? '/auth/sign-up?intent=technician' : '/auth/sign-up'} variant={pro ? 'white' : 'primary'} className="mt-auto self-start">
        {pro ? t('nav.becomePro') : t('nav.signUp')}
      </ButtonLink>
    </div>
  );
}
