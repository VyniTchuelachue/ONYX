'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bot, ClipboardPen, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useEnsureLocation } from '@/lib/location';
import { useFavorites } from '@/lib/offline-pack';
import { useMyPosts, useNearby } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { InstallPromo } from './install/install-ui';
import { LocationButton } from './location-button';
import { JobRow, ProCard } from './market/cards';
import { SearchBox } from './market/search-box';
import { Block, NearbyPros, PopularServices, useCenter } from './market/suggestions';
import { ActiveRequestBanner } from './requests/active-request-banner';

/** A client's home: search, what is in progress, and ideas for next. */
export function Dashboard() {
  useEnsureLocation();
  const { t } = useI18n();
  const router = useRouter();
  const { session } = useSession();
  const posts = useMyPosts();
  const openPosts = posts.data?.filter((p) => p.status === 'open').slice(0, 3) ?? [];
  const firstName = session?.profile.fullName.trim().split(/\s+/)[0] ?? '';

  return (
    <div className="mx-auto max-w-[1240px] space-y-14 px-4 pt-6 sm:space-y-18 sm:px-6 sm:pt-10">
      <div>
        <ActiveRequestBanner className="mb-6" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[30px] leading-[1.08] text-ink sm:text-[40px]">{t('dashboard.hello', { name: firstName }).trim()}</h1>
          <LocationButton />
        </div>
        <SearchBox
          className="mt-5"
          label={t('landing.searchLabel')}
          placeholder={t('landing.searchPlaceholder')}
          onSearch={(q) => router.push(q ? `/technicians?q=${encodeURIComponent(q)}` : '/technicians')}
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Action href="/jobs/new" icon={ClipboardPen} title={t('dashboard.postTitle')} body={t('dashboard.postBody')} tone="brand" />
          <Action href="/request/new" icon={TriangleAlert} title={t('dashboard.sosTitle')} body={t('dashboard.sosBody')} tone="danger" />
          <Action href="/assistant" icon={Bot} title={t('dashboard.assistantTitle')} body={t('dashboard.assistantBody')} tone="neutral" />
        </div>
      </div>

      {openPosts.length > 0 && (
        <Block title={t('dashboard.yourJobs')} href="/jobs" linkLabel={t('common.seeAll')}>
          <div className="divide-y divide-line border-y border-line">
            {openPosts.map((p) => (
              <JobRow key={p.id} job={p} />
            ))}
          </div>
        </Block>
      )}

      <Saved />

      <Block title={t('dashboard.prosTitle')} href="/technicians" linkLabel={t('common.seeAll')}>
        <NearbyPros />
      </Block>

      <Block title={t('landing.servicesTitle')} href="/services" linkLabel={t('common.seeAll')}>
        <PopularServices />
      </Block>

      <InstallPromo />
    </div>
  );
}

const TONES = {
  brand: 'bg-brand text-white hover:bg-brand-dark',
  danger: 'bg-danger/8 text-danger-soft hover:bg-danger/14',
  neutral: 'bg-surface-2 text-ink hover:bg-surface-3',
} as const;

function Action({ href, icon: Icon, title, body, tone }: { href: string; icon: LucideIcon; title: string; body: string; tone: keyof typeof TONES }) {
  return (
    <Link href={href} className={cn('flex items-center gap-4 rounded-xl p-4 transition-colors sm:p-5', TONES[tone])}>
      <Icon className="size-7 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[17px] leading-snug font-semibold">{title}</span>
        <span className="block text-[14px] opacity-85">{body}</span>
      </span>
    </Link>
  );
}

function Saved() {
  const { t } = useI18n();
  const { ids } = useFavorites();
  const center = useCenter();
  const nearby = useNearby(ids.length ? { center, radiusKm: 150, limit: 200 } : null);
  const saved = nearby.data?.filter((x) => ids.includes(x.id)).slice(0, 4) ?? [];
  if (!saved.length) return null;
  return (
    <Block title={t('dashboard.savedTitle')}>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {saved.map((x) => (
          <li key={x.id}>
            <ProCard technician={x} />
          </li>
        ))}
      </ul>
    </Block>
  );
}
