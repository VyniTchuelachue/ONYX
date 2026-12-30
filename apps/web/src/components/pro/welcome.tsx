'use client';

import { useI18n } from '@/lib/i18n';
import { InstallPromo } from '../install/install-ui';
import { Photo } from '../market/cards';
import { PageContainer } from '../page';
import { ButtonLink } from '../ui/button';

const STEPS = ['profile', 'propose', 'earn'] as const;

/** What ONYX Pro shows before signing in: what it is for, and the way in. */
export function ProWelcome() {
  const { t } = useI18n();
  return (
    <PageContainer wide className="pt-6 pb-10">
      <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-3 lg:order-2">
          <Photo src="/photos/pro-phone.webp" eager />
        </div>
        <div>
          <h1 className="font-display text-[40px] leading-[1.02] text-ink sm:text-[56px]">{t('landing.workTitle')}</h1>
          <p className="mt-4 max-w-[46ch] text-[18px] leading-relaxed text-ink-2">{t('landing.workSub')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/auth/sign-up?intent=technician" size="lg">
              {t('landing.workCta')}
            </ButtonLink>
            <ButtonLink href="/auth/sign-in?next=/pro" size="lg" variant="secondary">
              {t('nav.signIn')}
            </ButtonLink>
          </div>
        </div>
      </section>
      <ol className="mt-14 mb-16 grid gap-8 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s} className="border-t-2 border-brand pt-4">
            <p className="font-display text-[28px] text-brand">{i + 1}</p>
            <h2 className="mt-1 text-[19px] font-semibold text-ink">{t(`landing.proSteps.${s}.title`)}</h2>
            <p className="mt-1.5 text-[16px] leading-relaxed text-ink-2">{t(`landing.proSteps.${s}.body`)}</p>
          </li>
        ))}
      </ol>
      <InstallPromo />
    </PageContainer>
  );
}
