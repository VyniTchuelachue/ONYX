import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One part of a long form: its title on the left on computers, above on phones. */
export function FormSection({ title, help, children, className }: { title: ReactNode; help?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('grid gap-5 border-t border-line py-8 first:border-t-0 first:pt-2 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12', className)}>
      <div>
        <h2 className="font-display text-[22px] leading-tight text-ink">{title}</h2>
        {help && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{help}</p>}
      </div>
      <div className="min-w-0 max-w-[640px] space-y-5">{children}</div>
    </section>
  );
}

/** Puts the first field with an error on screen. */
export function showFirstError() {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]');
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    field?.focus({ preventScroll: true });
  });
}
