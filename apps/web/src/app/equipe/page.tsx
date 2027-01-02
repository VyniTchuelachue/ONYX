'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Banknote, CircleCheck, Star, TriangleAlert, type LucideIcon } from 'lucide-react';
import { isActive } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAdminMetrics, useAdminRequests, useAdminReviews, useAdminTechnicians } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { PageContainer, PageSkeleton } from '@/components/page';
import { CHART, HorizontalBars, StackedColumns } from '@/components/admin/charts';
import { RequestRow } from '@/components/requests/request-row';
import { Avatar } from '@/components/ui/bits';
import { cn } from '@/lib/utils';

const RECENT = 30 * 86_400_000;

export default function AdminOverviewPage() {
  const { t, tp, locale } = useI18n();
  const fmt = useFormat();
  const { session } = useSession();
  const metrics = useAdminMetrics();
  const pending = useAdminTechnicians('pending');
  const requests = useAdminRequests(null);
  const reviews = useAdminReviews();
  const m = metrics.data;
  if (!m) return <PageSkeleton />;

  const { people } = m;
  const lang = locale === 'fr' ? 'fr-FR' : 'en-GB';
  const day = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const today = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(m.generatedAt));
  const firstName = session?.profile.fullName.trim().split(/\s+/)[0] ?? '';

  const waiting = requests.data?.filter((r) => r.status === 'pending') ?? [];
  const oldest = waiting.at(-1);
  const live = requests.data?.filter((r) => isActive(r.status)) ?? [];
  const since = new Date(m.generatedAt).getTime() - RECENT;
  const unhappy = reviews.data?.filter((r) => r.rating <= 2 && new Date(r.createdAt).getTime() > since).length ?? 0;
  const todo = [
    waiting.length > 0 && { href: '/equipe/requests?status=pending', icon: TriangleAlert, tone: 'danger' as const, n: fmt.number(waiting.length), title: tp('admin.todo.waiting', waiting.length), body: t('admin.todo.oldest', { time: fmt.ago(oldest!.createdAt) }) },
    m.technicians.pending > 0 && { href: '/equipe/technicians?status=pending', icon: BadgeCheck, tone: 'brand' as const, n: fmt.number(m.technicians.pending), title: tp('admin.todo.verify', m.technicians.pending), body: pending.data?.[0] ? t('admin.todo.latest', { name: pending.data[0].businessName }) : '' },
    m.revenue && m.revenue.commissionUnsettled > 0 && { href: '/equipe/payments', icon: Banknote, tone: 'brand' as const, n: fmt.money(m.revenue.commissionUnsettled), title: t('admin.todo.collect'), body: t('admin.todo.collectBody') },
    unhappy > 0 && { href: '/equipe/quality', icon: Star, tone: 'warn' as const, n: fmt.number(unhappy), title: tp('admin.todo.reviews', unhappy), body: t('admin.period30') },
  ].filter((x) => !!x);

  return (
    <PageContainer wide className="pt-7 sm:pt-10">
      <header>
        <h1 className="font-display text-[32px] leading-[1.05] text-ink sm:text-[42px]">{t('dashboard.hello', { name: firstName }).trim()}</h1>
        <p className="mt-1.5 text-[16px] text-ink-2 first-letter:uppercase">{today}</p>
      </header>

      <section className="mt-7" aria-labelledby="people">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="people" className="text-[18px] font-semibold text-ink">
            {t('admin.people.title')}
          </h2>
          <Link href="/equipe/audience" className="shrink-0 text-[15px] font-medium text-brand hover:underline">
            {t('admin.people.details')}
          </Link>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-4 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:grid-rows-2">
          <Figure label={t('admin.people.customers')} value={fmt.number(people.customers.total)} context={tp('admin.people.new30', people.customers.last30d)} />
          <Figure
            label={t('admin.people.technicians')}
            value={fmt.number(people.technicians.total)}
            context={people.technicians.unfinished > 0 ? tp('admin.people.unfinished', people.technicians.unfinished) : tp('admin.people.new30', people.technicians.last30d)}
          />
          <Figure label={t('admin.people.customersActive')} value={fmt.number(people.customers.active.today)} context={t('admin.last7', { count: people.customers.active.last7d })} />
          <Figure label={t('admin.people.techniciansActive')} value={fmt.number(people.technicians.active.today)} context={t('admin.last7', { count: people.technicians.active.last7d })} />
          <Figure
            label={t('admin.people.visitsToday')}
            value={fmt.number(people.traffic.driver.visitors.today + people.traffic.pro.visitors.today)}
            context={t('admin.people.installsByApp', { driver: people.traffic.driver.visitors.today, pro: people.traffic.pro.visitors.today })}
          />
          <Figure
            label={t('admin.people.installs')}
            value={fmt.number(people.installs.driver + people.installs.pro)}
            context={t('admin.people.installsByApp', { driver: people.installs.driver, pro: people.installs.pro })}
          />
        </dl>
      </section>

      <section className="mt-7" aria-labelledby="todo">
        <h2 id="todo" className="text-[18px] font-semibold text-ink">
          {t('admin.todo.title')}
        </h2>
        {todo.length === 0 ? (
          <p className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-5 text-[16px] text-ink-2">
            <CircleCheck className="size-6 text-brand" aria-hidden="true" />
            {t('admin.todo.nothing')}
          </p>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {todo.map((x) => (
              <Todo key={x.href} {...x} />
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-12">
        {m.revenue ? (
          <section className="price-glow flex flex-col justify-between rounded-2xl p-6 text-white xl:col-span-4">
            <div>
              <p className="text-[15px] text-white/85">{t('admin.kpis.gmv')}</p>
              <p className="tabular font-display mt-1 text-[36px] leading-none whitespace-nowrap sm:text-[40px] xl:text-[32px] 2xl:text-[40px]">{fmt.money(m.revenue.gmv30d)}</p>
              <p className="mt-2 text-[14px] text-white/80">{t('admin.period30')}</p>
            </div>
            <dl className="tabular mt-10 space-y-3 border-t border-white/20 pt-4 text-[15px]">
              <Line label={t('admin.kpis.commission')} value={fmt.money(m.revenue.commission30d)} />
              <Line label={t('admin.kpis.unsettled')} value={fmt.money(m.revenue.commissionUnsettled)} />
            </dl>
          </section>
        ) : null}
        <Card title={t('admin.chartRequests')} className={m.revenue ? 'xl:col-span-8' : 'xl:col-span-12'}>
          <StackedColumns
            caption={t('admin.chartRequests')}
            legend={[
              { label: t('admin.series.completed'), color: CHART.accent },
              { label: t('admin.series.other'), color: CHART.muted },
            ]}
            tableHeaders={[t('admin.columns.date'), t('admin.series.created'), t('admin.series.completed'), t('admin.series.cancelled')]}
            data={m.daily.map((d) => ({
              key: d.date,
              label: day(d.date, { day: 'numeric' }),
              title: day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }),
              segments: [
                { value: d.completed, color: CHART.accent },
                { value: Math.max(0, d.created - d.completed), color: CHART.muted },
              ],
              details: [
                { label: t('admin.series.created'), value: fmt.number(d.created) },
                { label: t('admin.series.completed'), value: fmt.number(d.completed), color: CHART.accent },
                { label: t('admin.series.cancelled'), value: fmt.number(d.cancelled), color: CHART.muted },
              ],
            }))}
          />
        </Card>
      </div>

      <Card title={t('admin.people.chart')} className="mt-4">
        <StackedColumns
          caption={t('admin.people.chart')}
          legend={[
            { label: t('admin.people.onOnyx'), color: CHART.accent },
            { label: t('admin.people.onPro'), color: CHART.second },
          ]}
          tableHeaders={[t('admin.columns.date'), t('admin.people.onOnyx'), t('admin.people.onPro')]}
          data={people.daily.map((d) => ({
            key: d.date,
            label: day(d.date, { day: 'numeric' }),
            title: day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }),
            segments: [
              { value: d.customers, color: CHART.accent },
              { value: d.technicians, color: CHART.second },
            ],
            details: [
              { label: t('admin.people.onOnyx'), value: fmt.number(d.customers), color: CHART.accent },
              { label: t('admin.people.onPro'), value: fmt.number(d.technicians), color: CHART.second },
            ],
          }))}
        />
      </Card>

      <dl className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Figure label={t('admin.kpis.requestsToday')} value={fmt.number(m.requests.today)} context={t('admin.last7', { count: m.requests.last7d })} />
        <Figure label={t('admin.kpis.completionRate')} value={m.requests.completionRate !== null ? fmt.percent(m.requests.completionRate) : '—'} context={t('admin.period30')} />
        <Figure
          label={t('admin.kpis.responseTime')}
          value={m.avgResponseMinutes !== null ? fmt.duration(m.avgResponseMinutes) : '—'}
          context={m.avgArrivalMinutes !== null ? `${t('admin.kpis.arrivalTime')} ${fmt.duration(m.avgArrivalMinutes)}` : t('admin.period30')}
        />
        <Figure label={t('admin.kpis.rating')} value={m.rating.avg !== null ? fmt.number(m.rating.avg, 1) : '—'} context={m.rating.csat !== null ? `${t('admin.kpis.csat')} ${fmt.percent(m.rating.csat)}` : t('admin.noData')} />
      </dl>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title={t('admin.liveTitle')} href="/equipe/requests" linkLabel={t('common.seeAll')}>
          {live.length === 0 ? (
            <p className="text-[15px] text-ink-3">{t('admin.liveEmpty')}</p>
          ) : (
            <div className="-my-2 divide-y divide-line">
              {live.slice(0, 5).map((r) => (
                <RequestRow key={r.id} request={r} href={`/equipe/requests?open=${r.id}`} />
              ))}
            </div>
          )}
        </Card>
        <div className="space-y-4">
          <Card title={t('admin.verificationQueue')} href="/equipe/technicians?status=pending" linkLabel={t('common.seeAll')}>
            {pending.data?.length ? (
              <ul className="-mx-3 -my-2">
                {pending.data.slice(0, 4).map((x) => (
                  <li key={x.id}>
                    <Link href={`/equipe/technicians/${x.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface-2">
                      <Avatar name={x.businessName} photoUrl={x.photoUrl} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[16px] font-medium text-ink">{x.businessName}</span>
                        <span className="mt-0.5 block text-[14px] text-ink-3">
                          {x.area}, {fmt.ago(x.createdAt)}
                        </span>
                      </span>
                      <span className="rounded-full bg-brand-tint px-3.5 py-1.5 text-[14px] font-medium text-brand">{t('admin.review')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] text-ink-3">{t('admin.queueEmpty')}</p>
            )}
          </Card>
          <Card title={t('admin.chartCategories')}>
            {m.byCategory.length === 0 ? (
              <p className="text-[15px] text-ink-3">{t('admin.noData')}</p>
            ) : (
              <HorizontalBars caption={t('admin.chartCategories')} rows={m.byCategory.slice(0, 6).map((c) => ({ key: c.category, label: t(`categories.${c.category}`), value: c.count }))} format={(n) => fmt.number(n)} />
            )}
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}

const TONES = { danger: 'bg-danger/10 text-danger-soft', brand: 'bg-brand-tint text-brand', warn: 'bg-warn-tint text-warn' } as const;

function Todo({ href, icon: Icon, tone, n, title, body }: { href: string; icon: LucideIcon; tone: keyof typeof TONES; n: string; title: string; body: string }) {
  return (
    <li>
      <Link href={href} className="group flex h-full flex-col rounded-2xl bg-white p-5 transition-shadow hover:shadow-[0_14px_36px_-16px_rgb(22_32_28/0.3)]">
        <span className="flex items-center justify-between">
          <span className={cn('grid size-11 place-items-center rounded-full', TONES[tone])}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <ArrowRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-brand" aria-hidden="true" />
        </span>
        <span className="tabular font-display mt-5 text-[30px] leading-none whitespace-nowrap text-ink">{n}</span>
        <span className="mt-2 text-[15px] leading-snug font-medium text-ink">{title}</span>
        {body && <span className="mt-0.5 truncate text-[14px] text-ink-3">{body}</span>}
      </Link>
    </li>
  );
}

function Card({ title, href, linkLabel, className, children }: { title: string; href?: string; linkLabel?: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-white p-5 sm:p-6', className)}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 text-[15px] font-medium text-brand hover:underline">
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Figure({ label, value, context }: { label: string; value: string; context: string }) {
  return (
    <div className="rounded-2xl bg-white p-5">
      <dt className="text-[14px] text-ink-2">{label}</dt>
      <dd className="tabular font-display mt-2 text-[30px] leading-none text-ink">{value}</dd>
      <dd className="mt-2 text-[13px] text-ink-3">{context}</dd>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-white/85">{label}</dt>
      <dd className="font-semibold whitespace-nowrap">{value}</dd>
    </div>
  );
}
