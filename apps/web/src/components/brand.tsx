import { cn } from '@/lib/utils';

/*
 * The ONYX logo: a solid disc, the "o", opened by a road running to the horizon.
 * scripts/generate-icons.mjs draws the app icons from the same two paths.
 */
export const MARK_PATH = 'M27.7 94.8A50 50 0 1 1 72.3 94.8L56 26H44Z';
const LETTERS_PATH =
  'M118 100V0H141V13C148 4 158 -1.5 171 -1.5C193 -1.5 206 13 206 38V100H182V43C182 28 175 20 163 20C150 20 142 29 142 44V100ZM214 0H240L265 69L289 0H314L262 139H237L250.9 101.9ZM349 48L316 0H344L364 30L384 0H411L378 48L414 100H386L363 66L340 100H313Z';

/** The disc on its own. */
export function Mark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cn('shrink-0', className)} aria-hidden="true">
      <path d={MARK_PATH} fill="currentColor" />
    </svg>
  );
}

/** The full "onyx" wordmark, whose "o" is the mark. `height` is the height of the letters. */
export function Logo({ height = 20, inverted = false, className }: { height?: number; inverted?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 -2 414 141"
      width={(414 * height) / 100}
      height={(141 * height) / 100}
      role="img"
      aria-label="ONYX"
      className={cn('shrink-0', inverted ? 'text-white' : 'text-ink', className)}
      // The y dips below the baseline: pull the box up so the letters look centred.
      style={{ marginBottom: -0.39 * height }}
    >
      <path d={MARK_PATH} className={inverted ? 'fill-white' : 'fill-brand'} />
      <path d={LETTERS_PATH} fill="currentColor" />
    </svg>
  );
}

/** Beside the logo on everything that belongs to ONYX Pro. */
export function ProTag() {
  return <span className="rounded-full bg-night px-2 py-0.5 text-xs font-semibold text-white">Pro</span>;
}

/** The app icon as it appears on a home screen: green for ONYX, black for ONYX Pro. */
export function AppIcon({ size = 48, pro = false, className }: { size?: number; pro?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center text-white', pro && 'ring-1 ring-white/20', className)}
      style={{ width: size, height: size, borderRadius: size * 0.23, background: `radial-gradient(115% 115% at 50% 0%, ${pro ? '#33433c, #16201c 50%, #0a100e' : '#12a07d, #007a5e 50%, #005e49'})` }}
    >
      <Mark size={size * 0.66} />
    </span>
  );
}
