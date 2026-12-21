import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, createDependencies, type Dependencies } from '../src/app.js';

function setup() {
  const deps = createDependencies();
  return { app: buildApp(deps), deps };
}

function newOrder(deps: Dependencies, unitPriceCents = 10000) {
  return deps.orders.create({ customerId: 'c1', items: [{ sku: 'A', quantity: 1, unitPriceCents }] });
}

async function pay(
  app: FastifyInstance,
  orderId: string,
  body: unknown,
  key: string | null = 'key-0000001'
) {
  const res = await app.inject({
    method: 'POST',
    url: `/orders/${orderId}/payments`,
    headers: key === null ? {} : { 'idempotency-key': key },
    payload: body as object
  });
  return { res, body: res.json() };
}

async function status(app: FastifyInstance, orderId: string): Promise<string> {
  const res = await app.inject({ method: 'GET', url: `/orders/${orderId}` });
  return res.json().status;
}

describe('task 3: POST /orders/:id/payments', () => {
  it('records a payment and marks the order paid', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    expect(order.totalCents).toBe(11800);
    const { res, body } = await pay(app, order.id, { amountCents: 11800 });
    expect(res.statusCode).toBe(201);
    expect(body).toMatchObject({ orderId: order.id, amountCents: 11800 });
    expect(typeof body.id).toBe('string');
    expect(Number.isNaN(Date.parse(body.createdAt))).toBe(false);
    expect(await status(app, order.id)).toBe('paid');
  });

  describe('validation (400 VALIDATION_ERROR)', () => {
    it('missing Idempotency-Key header', async () => {
      const { app, deps } = setup();
      const order = newOrder(deps);
      const { res, body } = await pay(app, order.id, { amountCents: 11800 }, null);
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('empty Idempotency-Key header', async () => {
      const { app, deps } = setup();
      const order = newOrder(deps);
      const { res, body } = await pay(app, order.id, { amountCents: 11800 }, '');
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Idempotency-Key longer than 128 chars', async () => {
      const { app, deps } = setup();
      const order = newOrder(deps);
      const { res, body } = await pay(app, order.id, { amountCents: 11800 }, 'k'.repeat(129));
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts an Idempotency-Key of exactly 128 chars', async () => {
      const { app, deps } = setup();
      const order = newOrder(deps);
      const { res } = await pay(app, order.id, { amountCents: 11800 }, 'k'.repeat(128));
      expect(res.statusCode).toBe(201);
    });

    it.each([
      ['missing amountCents', {}],
      ['zero amountCents', { amountCents: 0 }],
      ['negative amountCents', { amountCents: -5 }],
      ['fractional amountCents', { amountCents: 1.5 }],
      ['string amountCents', { amountCents: '11800' }]
    ])('%s', async (_name, payload) => {
      const { app, deps } = setup();
      const order = newOrder(deps);
      const { res, body } = await pay(app, order.id, payload);
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  it('returns 404 NOT_FOUND for an unknown order', async () => {
    const { app } = setup();
    const { res, body } = await pay(app, 'missing', { amountCents: 100 });
    expect(res.statusCode).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('checks validation before the order lookup', async () => {
    const { app } = setup();
    const { res, body } = await pay(app, 'missing', { amountCents: 0 });
    expect(res.statusCode).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('replays the same response for the same key, order and body', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    const first = await pay(app, order.id, { amountCents: 11800 });
    const second = await pay(app, order.id, { amountCents: 11800 });
    expect(first.res.statusCode).toBe(201);
    expect(second.res.statusCode).toBe(first.res.statusCode);
    expect(second.body).toEqual(first.body);
  });

  it('replays the original response even after the order is paid', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    const first = await pay(app, order.id, { amountCents: 11800 });
    const replay = await pay(app, order.id, { amountCents: 11800 });
    expect(replay.res.statusCode).toBe(201);
    expect(replay.body.id).toBe(first.body.id);
  });

  it('returns 409 IDEMPOTENCY_KEY_REUSED for the same key with a different body', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    await pay(app, order.id, { amountCents: 11800 });
    const { res, body } = await pay(app, order.id, { amountCents: 5000 });
    expect(res.statusCode).toBe(409);
    expect(body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('returns 409 IDEMPOTENCY_KEY_REUSED for the same key on a different order', async () => {
    const { app, deps } = setup();
    const first = newOrder(deps);
    const second = newOrder(deps);
    await pay(app, first.id, { amountCents: 11800 });
    const { res, body } = await pay(app, second.id, { amountCents: 11800 });
    expect(res.statusCode).toBe(409);
    expect(body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await status(app, second.id)).toBe('pending');
  });

  it('returns 409 ORDER_ALREADY_PAID for a new key on a paid order', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    await pay(app, order.id, { amountCents: 11800 }, 'key-0000001');
    const { res, body } = await pay(app, order.id, { amountCents: 11800 }, 'key-0000002');
    expect(res.statusCode).toBe(409);
    expect(body.error.code).toBe('ORDER_ALREADY_PAID');
  });

  it('checks ORDER_ALREADY_PAID before the amount', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    await pay(app, order.id, { amountCents: 11800 }, 'key-0000001');
    const { res, body } = await pay(app, order.id, { amountCents: 1 }, 'key-0000002');
    expect(res.statusCode).toBe(409);
    expect(body.error.code).toBe('ORDER_ALREADY_PAID');
  });

  it('returns 422 PAYMENT_AMOUNT_MISMATCH and leaves the order pending', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    const { res, body } = await pay(app, order.id, { amountCents: 11799 });
    expect(res.statusCode).toBe(422);
    expect(body.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect(await status(app, order.id)).toBe('pending');
  });

  it('does not record failed payments under the key', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    const failed = await pay(app, order.id, { amountCents: 100 }, 'key-0000009');
    expect(failed.res.statusCode).toBe(422);
    const retry = await pay(app, order.id, { amountCents: 11800 }, 'key-0000009');
    expect(retry.res.statusCode).toBe(201);
    expect(await status(app, order.id)).toBe('paid');
  });

  it('produces exactly one payment for concurrent identical requests', async () => {
    const { app, deps } = setup();
    const order = newOrder(deps);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => pay(app, order.id, { amountCents: 11800 }, 'key-concurrent'))
    );
    for (const r of results) expect(r.res.statusCode).toBe(201);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    const another = await pay(app, order.id, { amountCents: 11800 }, 'key-after-race');
    expect(another.res.statusCode).toBe(409);
    expect(another.body.error.code).toBe('ORDER_ALREADY_PAID');
  });
});
