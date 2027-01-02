'use client';

import type { ReactNode } from 'react';
import type { PeopleCounts, Periods } from '@onyx/core';
import { CHART, HorizontalBars, StackedColumns } from '@/components/admin/charts';
import { PageContainer, PageHeader, PageSkeleton } from '@/components/page';
import { Avatar } from '@/components/ui/bits';
import { useFormat } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useAdminMetrics } from '@/lib/queries';
import { useSearchTraffic } from '@/lib/search-traffic';
import { cn } from '@/lib/utils';

/** Who signs up, who comes back, and how many people visit ONYX and ONYX Pro. */
export default function AdminAudiencePage() {
  const { t, locale } = useI18n();
  const fmt = useFormat();
  const people = useAdminMetrics().data?.people;
  if (!people) return <PageSkeleton />;

  const { customers, technicians, traffic } = people;
  const day = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

  return (
    <PageContainer wide>
      <PageHeader title={t('admin.people.pageTitle')} subtitle={t('admin.people.pageSubtitle')} />

      <div className="grid gap-4 lg:grid-cols-2">
        {([['customersTitle', customers], ['techniciansTitle', technicians]] as const).map(([title, group]) => (
          <Card key={title} title={t(`admin.people.${title}`)}>
            <PeriodTable
              caption={t(`admin.people.${title}`)}
              rows={[
                { label: t('admin.people.created'), values: group, total: group.total },
                { label: t('admin.people.signedIn'), values: group.active },
              ]}
            />
          </Card>
        ))}
      </div>

      <h2 className="mt-10 text-[20px] font-semibold text-ink">{t('admin.people.trafficTitle')}</h2>
      <p className="mt-1 text-[14px] text-ink-3">{t('admin.people.visitsHelp')}</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {([['ONYX', traffic.driver], ['ONYX Pro', traffic.pro]] as const).map(([name, site]) => (
          <Card key={name} title={name}>
            <PeriodTable
              caption={name}
              rows={[
                { label: t('admin.people.visits'), values: site.visitors },
                { label: t('admin.people.views'), values: site.views },
              ]}
            />
          </Card>
        ))}
      </div>
      <Card title={t('admin.people.visitsChart')} className="mt-4">
        <StackedColumns
          caption={t('admin.people.visitsChart')}
          legend={[
            { label: 'ONYX', color: CHART.accent },
            { label: 'ONYX Pro', color: CHART.second },
          ]}
          tableHeaders={[t('admin.columns.date'), 'ONYX', 'ONYX Pro']}
          data={people.daily.map((d) => ({
            key: d.date,
            label: day(d.date, { day: 'numeric' }),
            title: day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }),
            segments: [
              { value: d.visits.driver, color: CHART.accent },
              { value: d.visits.pro, color: CHART.second },
            ],
            details: [
              { label: 'ONYX', value: String(d.visits.driver), color: CHART.accent },
              { label: 'ONYX Pro', value: String(d.visits.pro), color: CHART.second },
            ],
          }))}
        />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={t('admin.people.sourcesTitle')}>
          {people.sources.length === 0 ? (
            <p className="text-[15px] text-ink-3">{t('admin.people.trafficEmpty')}</p>
          ) : (
            <HorizontalBars caption={t('admin.people.sourcesTitle')} rows={people.sources.map((x) => ({ key: x.source, label: t(`admin.people.sources.${x.source}`), value: x.visitors }))} format={(n) => fmt.number(n)} />
          )}
          <p className="mt-5 text-[13px] leading-snug text-ink-3">{t('admin.people.sourcesHelp')}</p>
        </Card>
        <Card title={t('admin.people.pagesTitle')}>
          {people.pages.length === 0 ? (
            <p className="text-[15px] text-ink-3">{t('admin.people.trafficEmpty')}</p>
          ) : (
            <HorizontalBars
              caption={t('admin.people.pagesTitle')}
              rows={people.pages.map((x) => ({ key: `${x.app}:${x.page}`, label: `${t(`admin.people.pages.${x.page}`)}${x.app === 'pro' ? ' (Pro)' : ''}`, value: x.views }))}
              format={(n) => fmt.number(n)}
            />
          )}
        </Card>
      </div>

      <GoogleSearches />
      <Latest people={people.latest} />
    </PageContainer>
  );
}

function GoogleSearches() {
  const { t } = useI18n();
  const fmt = useFormat();
  const { data, isError } = useSearchTraffic();
  return (
    <section className="mt-10" aria-labelledby="google">
      <h2 id="google" className="text-[20px] font-semibold text-ink">
        {t('admin.people.searchTitle')}
      </h2>
      <p className="mt-1 text-[14px] text-ink-3">{t('admin.people.searchHelp')}</p>
      {!data?.connected ? (
        <p role="status" className="mt-4 rounded-2xl bg-white p-5 text-[15px] text-ink-2">
          {isError ? t('admin.people.searchFailed') : data ? t('admin.people.searchOff') : t('common.loading')}
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-4">
            {([['ONYX', data.driver], ['ONYX Pro', data.pro]] as const).map(([name, site]) => (
              <Card key={name} title={name}>
                <dl className="grid grid-cols-2 gap-4">
                  <Amount label={t('admin.people.clicks')} value={fmt.number(site.clicks)} />
                  <Amount label={t('admin.people.impressions')} value={fmt.number(site.impressions)} />
                </dl>
              </Card>
            ))}
          </div>
          <Card title={t('admin.people.queries')}>
            {data.queries.length === 0 ? (
              <p className="text-[15px] text-ink-3">{t('admin.people.queriesEmpty')}</p>
            ) : (
              <>
                <p className="-mt-3 mb-4 text-[13px] text-ink-3">{t('admin.people.impressions')}</p>
                <HorizontalBars caption={t('admin.people.queries')} rows={data.queries.map((q) => ({ key: q.text, label: q.text, value: q.impressions }))} format={(n) => fmt.number(n)} />
              </>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}

function Latest({ people }: { people: PeopleCounts['latest'] }) {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <Card title={t('admin.people.latest')} className="mt-10">
      {people.length === 0 ? (
        <p className="text-[15px] text-ink-3">{t('admin.people.latestEmpty')}</p>
      ) : (
        <ul className="-my-2 divide-y divide-line">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <Avatar name={p.name || '?'} size="sm" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[16px] font-medium text-ink">{p.name || t('admin.people.noName')}</span>
                <span className="mt-0.5 block text-[14px] text-ink-3">{t(p.app === 'driver' ? 'admin.people.customer' : p.unfinished ? 'admin.people.toFinish' : 'admin.people.technician')}</span>
              </span>
              <span className="shrink-0 text-[14px] text-ink-3">{fmt.ago(p.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Today, 7 days, 30 days, and the total where there is one. */
function PeriodTable({ caption, rows }: { caption: string; rows: { label: string; values: Periods; total?: number }[] }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const withTotal = rows.some((r) => r.total !== undefined);
  const head = 'pb-2 pl-3 text-right text-[13px] font-normal whitespace-nowrap text-ink-3 sm:w-24';
  return (
    <table className="tabular w-full">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col" className={head}>{t('admin.people.today')}</th>
          <th scope="col" className={head}>{t('admin.people.days7')}</th>
          <th scope="col" className={head}>{t('admin.people.days30')}</th>
          {withTotal && <th scope="col" className={head}>{t('admin.people.total')}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-t border-line">
            <th scope="row" className="py-3.5 pr-2 text-left text-[15px] leading-tight font-normal text-ink-2">
              {r.label}
            </th>
            {[r.values.today, r.values.last7d, r.values.last30d].map((n, i) => (
              <td key={i} className="py-3.5 pl-3 text-right text-[20px] leading-none font-semibold text-ink">
                {fmt.number(n)}
              </td>
            ))}
            {withTotal && <td className="py-3.5 pl-3 text-right text-[20px] leading-none font-semibold text-brand">{r.total === undefined ? '' : fmt.number(r.total)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[14px] text-ink-2">{label}</dt>
      <dd className="tabular font-display mt-1.5 text-[28px] leading-none text-ink">{value}</dd>
    </div>
  );
}

function Card({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-white p-5 sm:p-6', className)}>
      <h3 className="mb-4 text-[18px] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}
