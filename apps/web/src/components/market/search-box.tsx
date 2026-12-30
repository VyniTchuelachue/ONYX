'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** The big search field of the landing page and the dashboard. */
export function SearchBox({ onSearch, label, placeholder, className }: { onSearch: (text: string) => void; label: string; placeholder: string; className?: string }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
      className={cn('flex h-14 items-center rounded-full border border-line-strong bg-white p-1.5 pl-5 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/20', className)}
    >
      <input
        type="search"
        aria-label={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-ink-3 focus:outline-none"
      />
      <button type="submit" className="flex h-full shrink-0 items-center gap-2 rounded-full bg-brand px-3.5 text-[15px] font-medium text-white hover:bg-brand-dark sm:px-6" aria-label={t('landing.search')}>
        <Search className="size-[18px]" aria-hidden="true" />
        <span className="hidden sm:inline">{t('landing.search')}</span>
      </button>
    </form>
  );
}
