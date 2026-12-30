'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, SendHorizontal } from 'lucide-react';
import type { Message } from '@onyx/core';
import { useI18n } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useAction, useThread } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { Avatar, EmptyState } from '../ui/bits';
import { Button, ButtonLink } from '../ui/button';
import { Spinner } from '../ui/spinner';
import { otherParty } from './inbox';

export function Thread({ id, base }: { id: string; base: string }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { data } = useThread(id);
  const [text, setText] = useState('');
  const send = useAction((b, body: string) => b.messages.send(id, body));
  const markRead = useAction((b, _: void) => b.messages.markRead(id), { silentError: true });
  const end = useRef<HTMLDivElement>(null);
  const count = data?.messages.length ?? 0;
  const unread = data?.conversation.unread ?? 0;
  const { mutate: read } = markRead;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [count]);
  useEffect(() => {
    if (unread > 0) read();
  }, [unread, count, read]);

  if (data === undefined) {
    return (
      <div className="grid h-60 place-items-center text-ink-3">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!data) return <EmptyState title={t('messages.notFound')} action={<ButtonLink href={base}>{t('messages.title')}</ButtonLink>} />;

  const { conversation: c, messages } = data;
  const who = otherParty(c);
  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate(body, { onSuccess: () => setText('') });
  };

  return (
    <div className="flex h-[calc(100dvh-61px-var(--safe-top,0px))] flex-col lg:h-full">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-3 sm:px-5">
        <Link href={base} aria-label={t('common.back')} className="grid size-10 place-items-center rounded-full text-ink hover:bg-surface-2 lg:hidden">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <Avatar name={who.name} photoUrl={who.photoUrl} size="sm" />
        {c.side === 'client' ? (
          <Link href={`/technicians/${c.technicianId}`} className="truncate text-[17px] font-semibold text-ink hover:underline">
            {who.name}
          </Link>
        ) : (
          <p className="truncate text-[17px] font-semibold text-ink">{who.name}</p>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
        <p className="mx-auto mb-6 max-w-[46ch] text-center text-[14px] leading-snug text-ink-3">{messages.length ? t('messages.safety') : t('messages.first')}</p>
        <ol className="space-y-1.5">
          {messages.map((m, i) => (
            <Bubble key={m.id} message={m} mine={m.from === c.side} previous={messages[i - 1]} day={fmt.date(m.createdAt)} time={fmt.time(m.createdAt)} previousDay={messages[i - 1] ? fmt.date(messages[i - 1]!.createdAt) : null} />
          ))}
        </ol>
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex shrink-0 items-end gap-2 border-t border-line bg-white px-3 pt-3 pb-[calc(12px+var(--safe-bottom))] sm:px-5"
      >
        <textarea
          aria-label={t('messages.write')}
          value={text}
          rows={1}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on a computer; on a phone it starts a new line.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={t('messages.placeholder')}
          className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-line-strong bg-white px-4 py-2.5 text-[16px] leading-snug text-ink placeholder:text-ink-3 focus:border-brand focus:outline-none"
        />
        <Button type="submit" size="icon" loading={send.isPending} disabled={!text.trim()} aria-label={t('messages.send')} icon={<SendHorizontal className="size-5" aria-hidden="true" />} />
      </form>
    </div>
  );
}

function Bubble({ message: m, mine, previous, day, time, previousDay }: { message: Message; mine: boolean; previous?: Message; day: string; time: string; previousDay: string | null }) {
  const newDay = day !== previousDay;
  const grouped = !newDay && previous?.from === m.from;
  return (
    <>
      {newDay && (
        <li className="py-3 text-center text-[13px] text-ink-3" aria-hidden="true">
          {day}
        </li>
      )}
      <li className={cn('flex', mine ? 'justify-end' : 'justify-start', !grouped && 'pt-2')}>
        <div className={cn('max-w-[min(78%,520px)] rounded-[20px] px-4 py-2.5', mine ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-surface-2 text-ink')}>
          <p className="text-[16px] leading-snug break-words whitespace-pre-line">{m.body}</p>
          <p className={cn('tabular mt-1 text-right text-[12px]', mine ? 'text-white/80' : 'text-ink-3')}>{time}</p>
        </div>
      </li>
    </>
  );
}
