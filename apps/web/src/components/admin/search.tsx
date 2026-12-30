'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Phone, Search } from 'lucide-react';
import { formatPhone } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useBackend } from '@/lib/backend';
import { useFormat } from '@/lib/format';
import { CategoryIcon } from '../requests/category-icon';
import { StatusPill } from '../requests/request-row';
import { Avatar, Pill } from '../ui/bits';
import { Sheet } from '../ui/sheet';
import { VERIFICATION_TONE } from './tones';

/** Find any customer, technician or request. Opens with Ctrl+K too. */
export function AdminSearch({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const backend = useBackend();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(id);
  }, [text]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpen]);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 50);
  }, [open]);

  const results = useQuery({ queryKey: ['me', 'admin-search', q], queryFn: () => backend!.admin.search(q), enabled: open && !!backend && q.length >= 2, placeholderData: keepPreviousData });
  const r = q.length >= 2 ? results.data : undefined;
  const empty = r && !r.people.length && !r.technicians.length && !r.requests.length;

  return (
    <Sheet open={open} onClose={onClose} title={t('admin.search.title')}>
      <label className="relative block">
        <span className="sr-only">{t('admin.search.title')}</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('admin.search.placeholder')}
          className="h-13 w-full rounded-full border border-line-strong bg-white pr-4 pl-12 text-[17px] text-ink placeholder:text-ink-3 focus:border-brand focus:outline-none"
        />
      </label>
      <div className="mt-5 min-h-[260px] space-y-6" aria-live="polite">
        {!r && <p className="text-[15px] text-ink-3">{t('admin.search.help')}</p>}
        {empty && <p className="text-[15px] text-ink-2">{t('admin.search.none', { text: q })}</p>}
        {!!r?.technicians.length && (
          <Group title={t('nav.adminTechnicians')}>
            {r.technicians.map((x) => (
              <li key={x.id}>
                <Link href={`/equipe/technicians/${x.id}`} onClick={onClose} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface-2">
                  <Avatar name={x.businessName} photoUrl={x.photoUrl} size="sm" />
                  <Two top={x.businessName} bottom={`${x.ownerName}, ${x.area}`} />
                  <Pill tone={VERIFICATION_TONE[x.verificationStatus]}>{t(`admin.verificationStatus.${x.verificationStatus}`)}</Pill>
                </Link>
              </li>
            ))}
          </Group>
        )}
        {!!r?.requests.length && (
          <Group title={t('nav.adminRequests')}>
            {r.requests.map((x) => (
              <li key={x.id}>
                <Link href={`/equipe/requests?open=${x.id}`} onClick={onClose} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface-2">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-brand">
                    <CategoryIcon category={x.category} className="size-[18px]" />
                  </span>
                  <Two top={x.title ?? t(`categories.${x.category}`)} bottom={`${x.contactName}, ${x.code}`} />
                  <StatusPill status={x.status} />
                </Link>
              </li>
            ))}
          </Group>
        )}
        {!!r?.people.length && (
          <Group title={t('admin.search.people')}>
            {r.people.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={x.fullName || x.email || '?'} size="sm" />
                <Two top={x.fullName || (x.email ?? '')} bottom={x.email ?? t('admin.search.since', { date: fmt.date(x.createdAt) })} />
                {x.phone && (
                  <a href={`tel:${x.phone}`} aria-label={`${t('technicians.call')} ${x.fullName}, ${formatPhone(x.phone)}`} className="grid size-10 place-items-center rounded-full bg-brand-tint text-brand hover:bg-brand hover:text-white">
                    <Phone className="size-[18px]" aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </Group>
        )}
      </div>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-[14px] font-medium text-ink-3">{title}</h3>
      <ul className="mt-1">{children}</ul>
    </section>
  );
}

function Two({ top, bottom }: { top: string; bottom: string }) {
  return (
    <span className="min-w-0 flex-1 leading-tight">
      <span className="block truncate text-[15px] font-medium text-ink">{top}</span>
      <span className="mt-0.5 block truncate text-[13px] text-ink-3">{bottom}</span>
    </span>
  );
}
