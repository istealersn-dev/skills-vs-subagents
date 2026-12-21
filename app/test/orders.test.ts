import { describe, expect, it } from 'vitest';
import { calculateTotals } from '../src/modules/orders/pricing.js';
import { setup } from './helpers.js';

describe('orders', () => {
  it('fetches an existing order', async () => {
    const { app, deps } = setup();
    const order = deps.orders.create({
      customerId: 'c1',
      items: [{ sku: 'BOOK-1', quantity: 2, unitPriceCents: 1000 }]
    });
    const res = await app.inject({ method: 'GET', url: `/orders/${order.id}` });
    expect(res.statusCode).toBe(200);
    expect(res.json().totalCents).toBe(2360);
  });

  it('calculates totals without a discount', () => {
    expect(calculateTotals([{ sku: 'A', quantity: 1, unitPriceCents: 10000 }])).toEqual({
      subtotalCents: 10000,
      taxCents: 1800,
      totalCents: 11800
    });
  });
});
