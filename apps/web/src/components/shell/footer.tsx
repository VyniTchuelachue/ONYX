'use client';

import Link from 'next/link';
import type { MessageKey } from '@onyx/core';
import { useAppHref } from '@/lib/apps';
import { useI18n } from '@/lib/i18n';
import { inSearch, withLocale } from '@/lib/locale-path';
import { usePathname } from '@/lib/pathname';
import { cn } from '@/lib/utils';
import { Logo } from '../brand';
import { InstallButton } from '../install/install-ui';

const COLUMNS: { title: MessageKey; links: { href: string; key: MessageKey }[] }[] = [
  {
    title: 'footer.clients',
    links: [
      { href: '/technicians', key: 'nav.find' },
      { href: '/services', key: 'nav.services' },
      { href: '/jobs/new', key: 'jobs.postCta' },
      { href: '/request/new', key: 'landing.sosCta' },
    ],
  },
  {
    title: 'footer.pros',
    links: [
      { href: '/pro', key: 'footer.become' },
      { href: '/pro/app', key: 'installPro.cta' },
    ],
  },
  {
    title: 'footer.help',
    links: [
      { href: '/how-it-works', key: 'footer.how' },
      { href: '/how-it-works#faq', key: 'footer.faq' },
      { href: '/assistant', key: 'nav.assistant' },
      { href: '/offline', key: 'offline.title' },
      { href: '/privacy', key: 'account.privacy' },
    ],
  },
];

export function Footer({ className }: { className?: string }) {
  const { t, locale, setLocale } = useI18n();
  const pathname = usePathname();
  const appHref = useAppHref();
  const href = (path: string) => {
    const url = appHref(path.startsWith('/pro') ? 'pro' : 'driver', path);
    // Within this address, public pages keep the language of the page.
    return url === path && inSearch(path) ? withLocale(path, locale) : url;
  };
  return (
    <footer className={cn('bg-night text-white', className)}>
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.3fr)_2fr]">
        <div>
          <Logo height={26} inverted />
          <p className="mt-8 max-w-[30ch] text-[15px] leading-relaxed text-white/75">{t('footer.tagline')}</p>
          <InstallButton variant="white" className="mt-6" />
          {inSearch(pathname) && (
            // Real links, so that search engines find each language from the other.
            <p className="mt-6 flex gap-5 text-[15px]">
              {(['fr', 'en'] as const).map((l) => (
                <a
                  key={l}
                  href={withLocale(pathname, l)}
                  hrefLang={l}
                  lang={l}
                  aria-current={locale === l ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setLocale(l);
                  }}
                  className={cn('py-1 hover:text-white hover:underline', locale === l ? 'font-semibold text-white' : 'text-white/75')}
                >
                  {l === 'fr' ? 'Français' : 'English'}
                </a>
              ))}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={t(c.title)}>
              <p className="text-[15px] font-semibold">{t(c.title)}</p>
              <ul className="mt-3">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={href(l.href)} className="inline-block py-1.5 text-[15px] text-white/75 hover:text-white hover:underline">
                      {t(l.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
