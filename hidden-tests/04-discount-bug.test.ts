import { describe, expect, it } from 'vitest';
import { buildApp, createDependencies } from '../src/app.js';
import { calculateTotals } from '../src/modules/orders/pricing.js';

const one = (unitPriceCents: number, quantity = 1) => [{ sku: 'A', quantity, unitPriceCents }];

function halfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

describe('task 4: discounted order totals', () => {
  it('charges tax on the discounted amount', () => {
    expect(calculateTotals(one(10000), 10)).toEqual({ subtotalCents: 10000, taxCents: 1620, totalCents: 10620 });
  });

  it('is unchanged without a discount', () => {
    expect(calculateTotals(one(10000))).toEqual({ subtotalCents: 10000, taxCents: 1800, totalCents: 11800 });
    expect(calculateTotals(one(10000), 0)).toEqual({ subtotalCents: 10000, taxCents: 1800, totalCents: 11800 });
  });

  it('handles a 100% discount', () => {
    expect(calculateTotals(one(10000), 100)).toEqual({ subtotalCents: 10000, taxCents: 0, totalCents: 0 });
  });

  it('rounds the discount half up', () => {
    expect(calculateTotals(one(1005), 10)).toEqual({ subtotalCents: 1005, taxCents: 163, totalCents: 1067 });
  });

  it('rounds tax half up', () => {
    expect(calculateTotals(one(25))).toEqual({ subtotalCents: 25, taxCents: 5, totalCents: 30 });
    expect(calculateTotals(one(75))).toEqual({ subtotalCents: 75, taxCents: 14, totalCents: 89 });
  });

  it('rounds small amounts to zero tax', () => {
    expect(calculateTotals(one(1))).toEqual({ subtotalCents: 1, taxCents: 0, totalCents: 1 });
  });

  it('supports fractional discount percentages', () => {
    expect(calculateTotals(one(10000), 12.5)).toEqual({ subtotalCents: 10000, taxCents: 1575, totalCents: 10325 });
  });

  it('sums several items and quantities', () => {
    const items = [
      { sku: 'A', quantity: 2, unitPriceCents: 1999 },
      { sku: 'B', quantity: 1, unitPriceCents: 501 }
    ];
    expect(calculateTotals(items, 15)).toEqual({ subtotalCents: 4499, taxCents: 688, totalCents: 4512 });
  });

  it('returns exactly the existing fields', () => {
    expect(Object.keys(calculateTotals(one(100), 5)).sort()).toEqual(['subtotalCents', 'taxCents', 'totalCents']);
  });

  it('matches exact integer arithmetic across many inputs', () => {
    let seed = 12345;
    const next = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % max;
    };
    for (let i = 0; i < 500; i++) {
      const subtotal = 1 + next(500000);
      const pctTimesTwo = next(201);
      const discountPercent = pctTimesTwo / 2;
      const discount = halfUp(subtotal * pctTimesTwo, 200);
      const base = subtotal - discount;
      const tax = halfUp(base * 18, 100);
      expect(calculateTotals(one(subtotal), discountPercent)).toEqual({
        subtotalCents: subtotal,
        taxCents: tax,
        totalCents: base + tax
      });
    }
  });

  it('shows the corrected total on a stored order', async () => {
    const deps = createDependencies();
    const app = buildApp(deps);
    const order = deps.orders.create({ customerId: 'c1', items: one(10000), discountPercent: 10 });
    const res = await app.inject({ method: 'GET', url: `/orders/${order.id}` });
    expect(res.json()).toMatchObject({ subtotalCents: 10000, taxCents: 1620, totalCents: 10620 });
  });
});
