'use client';

import { ChevronDown, MapPin } from 'lucide-react';
import { useLocationLabel } from '@/lib/use-location-label';
import { cn } from '@/lib/utils';
import { useShellActions } from './shell/shell-actions';

/** Where results are measured from, and the way to change it. */
export function LocationButton({ className }: { className?: string }) {
  const { openLocation } = useShellActions();
  const loc = useLocationLabel();
  return (
    <button
      type="button"
      onClick={openLocation}
      className={cn('inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 text-sm font-medium text-ink hover:border-ink-3', className)}
    >
      <MapPin className="size-4 shrink-0 text-brand" aria-hidden="true" />
      <span className="truncate">{loc.label}</span>
      <ChevronDown className="size-3.5 shrink-0 text-ink-3" aria-hidden="true" />
    </button>
  );
}
