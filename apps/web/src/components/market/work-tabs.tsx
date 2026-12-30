'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** "Mes travaux" gathers what was posted and the work under way. */
export function WorkTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = [
    { href: '/jobs', label: t('jobs.tabJobs') },
    { href: '/requests', label: t('jobs.tabRequests') },
  ];
  return (
    <nav aria-label={t('jobs.title')} className="mb-2 flex gap-6 border-b border-line">
      {tabs.map((x) => (
        <Link
          key={x.href}
          href={x.href}
          aria-current={pathname === x.href ? 'page' : undefined}
          className={cn('-mb-px border-b-2 pb-3 text-[17px] font-medium', pathname === x.href ? 'border-brand text-ink' : 'border-transparent text-ink-3 hover:text-ink')}
        >
          {x.label}
        </Link>
      ))}
    </nav>
  );
}
