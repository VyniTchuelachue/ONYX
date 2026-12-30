import type { Specialty } from '../constants';
import type { ServiceOffer } from '../types';

export interface PriceRange {
  specialty: Specialty;
  /** Where the middle half of the prices sits. */
  low: number;
  high: number;
  /** How many published prices it comes from. */
  count: number;
}

/** Below this, a range would only repeat one or two people's prices. */
export const MIN_PRICES_FOR_RANGE = 5;

const roundTo500 = (n: number) => Math.round(n / 500) * 500;

/** Usual price per trade, from the packages technicians publish. Trades with too few prices are left out. */
export function priceRanges(services: readonly Pick<ServiceOffer, 'specialty' | 'tiers'>[]): PriceRange[] {
  const bySpecialty = new Map<Specialty, number[]>();
  for (const s of services) bySpecialty.set(s.specialty, [...(bySpecialty.get(s.specialty) ?? []), ...s.tiers.map((t) => t.price)]);
  return [...bySpecialty]
    .filter(([, prices]) => prices.length >= MIN_PRICES_FOR_RANGE)
    .map(([specialty, prices]) => {
      const sorted = prices.sort((a, b) => a - b);
      const at = (q: number) => sorted[Math.round(q * (sorted.length - 1))]!;
      return { specialty, low: roundTo500(at(0.25)), high: roundTo500(at(0.75)), count: sorted.length };
    })
    .filter((r) => r.high > r.low)
    .sort((a, b) => b.count - a.count);
}
