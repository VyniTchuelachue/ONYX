import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { priceRanges } from './prices';

const offer = (specialty: 'ac' | 'tires', prices: number[]) => ({
  specialty,
  tiers: prices.map((price) => ({ id: 'basic' as const, title: 'Test', price, durationHours: 1, includes: ['x'] })),
});

describe('usual prices', () => {
  it('gives the middle half of the published prices, rounded', () => {
    assert.deepEqual(priceRanges([offer('ac', [10000, 20000, 25100]), offer('ac', [30000, 90000])]), [{ specialty: 'ac', low: 20000, high: 30000, count: 5 }]);
  });
  it('says nothing about a trade with too few prices', () => {
    assert.deepEqual(priceRanges([offer('tires', [5000, 6000, 7000])]), []);
    assert.deepEqual(priceRanges([]), []);
  });
});
