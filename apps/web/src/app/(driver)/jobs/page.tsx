'use client';

import { ClipboardPen, Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useMyPosts } from '@/lib/queries';
import { PageContainer, PageHeader, RequireSession } from '@/components/page';
import { JobRow } from '@/components/market/cards';
import { WorkTabs } from '@/components/market/work-tabs';
import { EmptyState, Skeleton } from '@/components/ui/bits';
import { ButtonLink } from '@/components/ui/button';

export default function JobsPage() {
  const { t } = useI18n();
  return (
    <RequireSession title={t('jobs.title')} body={t('jobs.signInBody')}>
      <Jobs />
    </RequireSession>
  );
}

function Jobs() {
  const { t } = useI18n();
  const { data } = useMyPosts();
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader
        title={t('jobs.title')}
        action={
          <ButtonLink href="/jobs/new" icon={<Plus className="size-5" aria-hidden="true" />}>
            <span className="max-sm:sr-only">{t('jobs.postCta')}</span>
          </ButtonLink>
        }
      />
      <WorkTabs />
      {data === undefined ? (
        <div className="space-y-8 pt-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={<ClipboardPen className="size-6" aria-hidden="true" />}
          title={t('jobs.empty')}
          body={t('jobs.emptyBody')}
          action={<ButtonLink href="/jobs/new">{t('jobs.postCta')}</ButtonLink>}
        />
      ) : (
        <div className="divide-y divide-line">
          {data.map((j) => (
            <JobRow key={j.id} job={j} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
