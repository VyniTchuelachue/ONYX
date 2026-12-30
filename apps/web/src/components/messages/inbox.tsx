'use client';

import Link from 'next/link';
import { MessageSquareText } from 'lucide-react';
import type { Conversation } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useConversations } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { Avatar, EmptyState, Skeleton } from '../ui/bits';
import { ButtonLink } from '../ui/button';
import { Thread } from './thread';

type Side = Conversation['side'];

export const otherParty = (c: Conversation) => (c.side === 'client' ? { name: c.technicianName, photoUrl: c.technicianPhotoUrl } : { name: c.clientName, photoUrl: null });

/** The list of conversations, with the open one beside it on computers. */
export function Messages({ side, base, openId }: { side: Side; base: string; openId?: string }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto w-full max-w-[1240px] lg:grid lg:h-[calc(100dvh-73px)] lg:grid-cols-[380px_minmax(0,1fr)] lg:px-6">
      <section className={cn('flex min-h-0 flex-col lg:border-x lg:border-line', openId && 'max-lg:hidden')}>
        <h1 className="font-display px-4 pt-6 pb-4 text-[30px] leading-none text-ink sm:px-6 lg:px-5">{t('messages.title')}</h1>
        <List side={side} base={base} openId={openId} />
      </section>
      <section className={cn('min-h-0 lg:border-r lg:border-line', !openId && 'max-lg:hidden')}>
        {openId ? <Thread key={openId} id={openId} base={base} /> : <p className="grid h-full place-items-center text-[16px] text-ink-3">{t('messages.pick')}</p>}
      </section>
    </div>
  );
}

function List({ side, base, openId }: { side: Side; base: string; openId?: string }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { data } = useConversations();
  const list = data?.filter((c) => c.side === side);
  if (!list) {
    return (
      <div className="space-y-6 px-4 py-3 sm:px-6 lg:px-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex-1 space-y-2 pt-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (!list.length) {
    return (
      <EmptyState
        icon={<MessageSquareText className="size-6" aria-hidden="true" />}
        title={t('messages.empty')}
        body={side === 'client' ? t('messages.emptyClient') : t('messages.emptyPro')}
        action={side === 'client' ? <ButtonLink href="/technicians">{t('nav.find')}</ButtonLink> : undefined}
      />
    );
  }
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {list.map((c) => {
        const who = otherParty(c);
        return (
          <li key={c.id}>
            <Link
              href={`${base}/${c.id}`}
              aria-current={c.id === openId ? 'page' : undefined}
              className={cn('flex items-center gap-3.5 border-b border-line px-4 py-4 sm:px-6 lg:px-5', c.id === openId ? 'bg-surface-2' : 'hover:bg-surface-2')}
            >
              <Avatar name={who.name} photoUrl={who.photoUrl} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn('truncate text-[16px] text-ink', c.unread ? 'font-semibold' : 'font-medium')}>{who.name}</span>
                  <span className="shrink-0 text-[13px] text-ink-3">{fmt.ago(c.lastMessageAt)}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span className={cn('min-w-0 flex-1 truncate text-[15px]', c.unread ? 'font-medium text-ink' : 'text-ink-2')}>{c.lastMessage || t('messages.first')}</span>
                  {c.unread > 0 && <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-semibold text-white">{c.unread}</span>}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
