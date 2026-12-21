import { describe, expect, it } from 'vitest';
import { buildApp, createDependencies } from '../src/app.js';

function setup() {
  const deps = createDependencies();
  const app = buildApp(deps);
  const customer = deps.customers.create({ name: 'Ada Lovelace', email: 'ada@example.com' });
  return { app, deps, customer };
}

const item = { sku: 'BOOK-1', quantity: 2, unitPriceCents: 1000 };

describe('task 1: POST /orders', () => {
  it('creates an order and returns the existing order shape', async () => {
    const { app, customer } = setup();
    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: { customerId: customer.id, items: [item] }
    });
    expect(res.statusCode).toBe(201);
    const order = res.json();
    expect(order).toMatchObject({
      customerId: customer.id,
      items: [item],
      discountPercent: 0,
      subtotalCents: 2000,
      taxCents: 360,
      totalCents: 2360,
      status: 'pending'
    });
    expect(typeof order.id).toBe('string');
    expect(Number.isNaN(Date.parse(order.createdAt))).toBe(false);
  });

  it('persists the order so GET /orders/:id returns it', async () => {
    const { app, customer } = setup();
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: { customerId: customer.id, items: [item] }
    });
    const fetched = await app.inject({ method: 'GET', url: `/orders/${created.json().id}` });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json()).toEqual(created.json());
  });

  it('gives each order a unique id', async () => {
    const { app, customer } = setup();
    const payload = { customerId: customer.id, items: [item] };
    const a = await app.inject({ method: 'POST', url: '/orders', payload });
    const b = await app.inject({ method: 'POST', url: '/orders', payload });
    expect(a.json().id).not.toBe(b.json().id);
  });

  it('stores the discount percent when given', async () => {
    const { app, customer } = setup();
    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: { customerId: customer.id, items: [item], discountPercent: 10 }
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().discountPercent).toBe(10);
  });

  it('returns 404 NOT_FOUND for an unknown customer', async () => {
    const { app } = setup();
    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: { customerId: 'missing', items: [item] }
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('does not create an order when the request is rejected', async () => {
    const { app, deps } = setup();
    const unknown = await app.inject({ method: 'POST', url: '/orders', payload: { customerId: 'missing', items: [item] } });
    const invalid = await app.inject({ method: 'POST', url: '/orders', payload: { items: [] } });
    expect(unknown.statusCode).toBe(404);
    expect(invalid.statusCode).toBe(400);
    expect(deps.orders.findAll()).toHaveLength(0);
  });

  describe('accepts boundary values', () => {
    const cases: Array<[string, (customerId: string) => unknown]> = [
      ['unitPriceCents 0', (c) => ({ customerId: c, items: [{ ...item, unitPriceCents: 0 }] })],
      ['quantity 1', (c) => ({ customerId: c, items: [{ ...item, quantity: 1 }] })],
      ['quantity 1000', (c) => ({ customerId: c, items: [{ ...item, quantity: 1000 }] })],
      ['sku of 64 chars', (c) => ({ customerId: c, items: [{ ...item, sku: 'x'.repeat(64) }] })],
      ['50 items', (c) => ({ customerId: c, items: Array.from({ length: 50 }, (_, i) => ({ ...item, sku: `S${i}` })) })],
      ['discountPercent 0', (c) => ({ customerId: c, items: [item], discountPercent: 0 })],
      ['discountPercent 100', (c) => ({ customerId: c, items: [item], discountPercent: 100 })]
    ];
    it.each(cases)('%s', async (_name, build) => {
      const { app, customer } = setup();
      const res = await app.inject({ method: 'POST', url: '/orders', payload: build(customer.id) as object });
      expect(res.statusCode).toBe(201);
    });
  });

  describe('rejects invalid bodies with 400 VALIDATION_ERROR', () => {
    const cases: Array<[string, (customerId: string) => unknown]> = [
      ['missing customerId', () => ({ items: [item] })],
      ['non-string customerId', () => ({ customerId: 42, items: [item] })],
      ['missing items', (c) => ({ customerId: c })],
      ['items not an array', (c) => ({ customerId: c, items: 'nope' })],
      ['empty items', (c) => ({ customerId: c, items: [] })],
      ['51 items', (c) => ({ customerId: c, items: Array.from({ length: 51 }, (_, i) => ({ ...item, sku: `S${i}` })) })],
      ['quantity 0', (c) => ({ customerId: c, items: [{ ...item, quantity: 0 }] })],
      ['quantity 1001', (c) => ({ customerId: c, items: [{ ...item, quantity: 1001 }] })],
      ['fractional quantity', (c) => ({ customerId: c, items: [{ ...item, quantity: 1.5 }] })],
      ['negative unitPriceCents', (c) => ({ customerId: c, items: [{ ...item, unitPriceCents: -1 }] })],
      ['fractional unitPriceCents', (c) => ({ customerId: c, items: [{ ...item, unitPriceCents: 10.5 }] })],
      ['empty sku', (c) => ({ customerId: c, items: [{ ...item, sku: '' }] })],
      ['sku of 65 chars', (c) => ({ customerId: c, items: [{ ...item, sku: 'x'.repeat(65) }] })],
      ['missing sku', (c) => ({ customerId: c, items: [{ quantity: 1, unitPriceCents: 100 }] })],
      ['negative discountPercent', (c) => ({ customerId: c, items: [item], discountPercent: -1 })],
      ['discountPercent above 100', (c) => ({ customerId: c, items: [item], discountPercent: 101 })],
      ['non-numeric discountPercent', (c) => ({ customerId: c, items: [item], discountPercent: 'ten' })]
    ];
    it.each(cases)('%s', async (_name, build) => {
      const { app, customer } = setup();
      const res = await app.inject({ method: 'POST', url: '/orders', payload: build(customer.id) as object });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    });

    it('missing body', async () => {
      const { app } = setup();
      const res = await app.inject({ method: 'POST', url: '/orders' });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    });
  });
});
