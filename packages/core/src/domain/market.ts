import type { ServiceOffer } from '../types';

/** "Arielle Ekambi" → "Arielle E.": what people see before they work together. */
export function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]}.` : (parts[0] ?? '');
}

export const startingPrice = (service: Pick<ServiceOffer, 'tiers'>): number => Math.min(...service.tiers.map((t) => t.price));

/** Lower case without accents, for searches typed on a phone. */
export const foldText = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Every word of the query appears somewhere in the text. */
export function matchesText(query: string | null | undefined, ...texts: (string | null | undefined)[]): boolean {
  const words = foldText(query ?? '').split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = foldText(texts.filter(Boolean).join(' '));
  return words.every((w) => haystack.includes(w));
}
