'use client';

import { Pause, Play } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Pauses whatever is moving: people must be able to stop anything that plays by itself. */
export function PlayToggle({ playing, onToggle, className }: { playing: boolean; onToggle: () => void; className?: string }) {
  const { t } = useI18n();
  const Icon = playing ? Pause : Play;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={t(playing ? 'landing.pause' : 'landing.play')}
      className={cn('grid size-11 place-items-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgb(22_32_28/0.18)] transition-transform hover:scale-105', className)}
    >
      <Icon className="size-[18px]" fill="currentColor" strokeWidth={0} aria-hidden="true" />
    </button>
  );
}
