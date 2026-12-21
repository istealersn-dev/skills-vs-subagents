import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, createDependencies, type Dependencies } from '../src/app.js';

function setup() {
  const deps = createDependencies();
  return { app: buildApp(deps), deps };
}

function seed(deps: Dependencies, count: number, offset = 0): string[] {
  return Array.from({ length: count }, (_, i) =>
    deps.orders.create({
      customerId: 'c1',
      items: [{ sku: `SKU-${offset + i}`, quantity: 1, unitPriceCents: 100 }]
    }).id
  );
}

async function list(app: FastifyInstance, query = '') {
  const res = await app.inject({ method: 'GET', url: `/orders${query}` });
  return { res, body: res.json() };
}

async function collectAll(app: FastifyInstance, limit: number): Promise<{ ids: string[]; sizes: number[] }> {
  const ids: string[] = [];
  const sizes: number[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 100; guard++) {
    const query: string = `?limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const { body } = await list(app, query);
    sizes.push(body.data.length);
    ids.push(...body.data.map((o: { id: string }) => o.id));
    cursor = body.nextCursor;
    if (cursor === null) break;
  }
  return { ids, sizes };
}

describe('task 2: GET /orders', () => {
  it('returns an empty page when there are no orders', async () => {
    const { app } = setup();
    const { res, body } = await list(app);
    expect(res.statusCode).toBe(200);
    expect(body).toEqual({ data: [], nextCursor: null });
  });

  it('returns full order objects', async () => {
    const { app, deps } = setup();
    seed(deps, 1);
    const { body } = await list(app);
    expect(body.data[0]).toMatchObject({ customerId: 'c1', status: 'pending', totalCents: 118 });
    expect(typeof body.data[0].id).toBe('string');
  });

  it('defaults to 20 per page', async () => {
    const { app, deps } = setup();
    seed(deps, 25);
    const first = await list(app);
    expect(first.body.data).toHaveLength(20);
    expect(typeof first.body.nextCursor).toBe('string');
    const second = await list(app, `?cursor=${encodeURIComponent(first.body.nextCursor)}`);
    expect(second.body.data).toHaveLength(5);
    expect(second.body.nextCursor).toBeNull();
  });

  it('returns orders oldest first with no gaps or repeats', async () => {
    const { app, deps } = setup();
    const created = seed(deps, 25);
    const { ids, sizes } = await collectAll(app, 10);
    expect(ids).toEqual(created);
    expect(sizes).toEqual([10, 10, 5]);
  });

  it('sets nextCursor to null on the last page when the total is an exact multiple of limit', async () => {
    const { app, deps } = setup();
    const created = seed(deps, 20);
    const { ids, sizes } = await collectAll(app, 10);
    expect(ids).toEqual(created);
    expect(sizes).toEqual([10, 10]);
  });

  it('supports limit 1 and limit 100', async () => {
    const { app, deps } = setup();
    const created = seed(deps, 3);
    const one = await list(app, '?limit=1');
    expect(one.body.data.map((o: { id: string }) => o.id)).toEqual([created[0]]);
    expect(one.body.nextCursor).not.toBeNull();
    const hundred = await list(app, '?limit=100');
    expect(hundred.body.data).toHaveLength(3);
    expect(hundred.body.nextCursor).toBeNull();
  });

  it('does not skip or repeat orders created between page requests', async () => {
    const { app, deps } = setup();
    const before = seed(deps, 5);
    const first = await list(app, '?limit=2');
    const after = seed(deps, 3, 5);
    const ids = first.body.data.map((o: { id: string }) => o.id);
    let cursor: string | null = first.body.nextCursor;
    while (cursor) {
      const page = await list(app, `?limit=2&cursor=${encodeURIComponent(cursor)}`);
      ids.push(...page.body.data.map((o: { id: string }) => o.id));
      cursor = page.body.nextCursor;
    }
    expect(ids).toEqual([...before, ...after]);
  });

  it('keeps the cursor opaque', async () => {
    const { app, deps } = setup();
    const created = seed(deps, 3);
    const { body } = await list(app, '?limit=2');
    expect(body.nextCursor).not.toContain(created[1]);
    expect(body.nextCursor).not.toMatch(/^\d+$/);
  });

  describe('rejects an invalid limit with 400 VALIDATION_ERROR', () => {
    it.each(['0', '101', '-1', '1.5', 'abc'])('limit=%s', async (value) => {
      const { app } = setup();
      const { res, body } = await list(app, `?limit=${value}`);
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('rejects a malformed cursor with 400 VALIDATION_ERROR', () => {
    it.each(['not a cursor!!', '%%%', '{"after":1}'])('cursor=%s', async (value) => {
      const { app, deps } = setup();
      seed(deps, 3);
      const { res, body } = await list(app, `?cursor=${encodeURIComponent(value)}`);
      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
