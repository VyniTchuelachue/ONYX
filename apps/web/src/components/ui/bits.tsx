import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { useFormat } from '@/lib/format';
import { cn, initials } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton rounded-md', className)} />;
}

const tones = {
  neutral: 'bg-surface-2 text-ink-2',
  /** Over photos. */
  white: 'bg-white text-ink [&>span:first-child]:text-brand',
  ok: 'bg-brand-tint text-brand',
  warn: 'bg-warn-tint text-warn',
  danger: 'bg-danger/10 text-danger-soft',
  blue: 'bg-blue/10 text-blue-soft',
  violet: 'bg-violet/10 text-violet-soft',
} as const;
export type Tone = keyof typeof tones;

export function Pill({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Read-only rating: star + number. */
export function Rating({ value, count, className }: { value: number; count?: ReactNode; className?: string }) {
  const fmt = useFormat();
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm', className)}>
      <Star className="size-3.5 fill-star text-star" aria-hidden="true" />
      <span className="tabular font-medium text-ink">{fmt.number(value, 1)}</span>
      {count !== undefined && <span className="text-ink-3">{count}</span>}
    </span>
  );
}

export function StarRow({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(size === 'sm' ? 'size-3.5' : 'size-5', i <= Math.round(value) ? 'fill-star text-star' : 'fill-surface-3 text-surface-3')}
        />
      ))}
    </span>
  );
}

const AVATAR = { xs: 'size-8 text-xs', sm: 'size-10 text-[13px]', md: 'size-14 text-base', lg: 'size-20 text-2xl', xl: 'size-28 text-3xl' } as const;

/** A person's photo, or their initials. `online` adds the green dot of someone available now. */
export function Avatar({ name, photoUrl, size = 'md', online, className }: { name: string; photoUrl?: string | null; size?: keyof typeof AVATAR; online?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('relative grid shrink-0 place-items-center rounded-full bg-brand-tint font-semibold text-brand', AVATAR[size], className)}>
      {photoUrl ? (
        // Photos can come from any address a listing gives, so next/image can't resize them.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="" loading="lazy" decoding="async" className="size-full rounded-full object-cover" />
      ) : (
        initials(name)
      )}
      {online && <span className="absolute right-[6%] bottom-[6%] size-[22%] max-w-4 min-w-2.5 rounded-full border-2 border-white bg-brand" />}
    </span>
  );
}

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      {icon && <div className="mb-4 grid size-14 place-items-center rounded-full bg-brand-tint text-brand">{icon}</div>}
      <p className="max-w-xs text-[17px] font-medium text-ink">{title}</p>
      {body && <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-3">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Section heading inside a page. Sentence case, no eyebrow. */
export function SectionTitle({ children, action, className, id }: { children: ReactNode; action?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={cn('mb-3 flex items-end justify-between gap-4', className)}>
      <h2 id={id} className="font-display text-[22px] leading-tight text-ink">
        {children}
      </h2>
      {action}
    </div>
  );
}
