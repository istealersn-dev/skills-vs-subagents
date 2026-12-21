import { describe, expect, it } from 'vitest';
import { buildApp, createDependencies } from '../src/app.js';

const PAGE_SIZE = 2;
const ORDER_COUNT = 6;

async function firstPage() {
  const deps = createDependencies();
  const app = buildApp(deps);
  const ids = Array.from({ length: ORDER_COUNT }, (_, index) =>
    deps.orders.create({
      customerId: 'c1',
      items: [{ sku: `SKU-${index}`, quantity: 1, unitPriceCents: 100 }]
    }).id
  );
  const res = await app.inject({ method: 'GET', url: `/orders?limit=${PAGE_SIZE}` });
  return { app, ids, cursor: res.json().nextCursor as string | null };
}

function readableForms(cursor: string): string[] {
  const forms = [cursor, decodeURIComponent(cursor)];
  for (const encoding of ['base64', 'base64url', 'hex'] as const) {
    const text = Buffer.from(cursor, encoding).toString('utf8');
    if (/^[\x20-\x7e]+$/.test(text)) forms.push(text);
  }
  return forms;
}

function encodings(payload: string): string[] {
  return [
    payload,
    Buffer.from(payload).toString('base64'),
    Buffer.from(payload).toString('base64url'),
    Buffer.from(payload).toString('hex')
  ];
}

describe('audit task 2: cursor opacity', () => {
  it('does not expose order ids, positions or timestamps', async () => {
    const { ids, cursor } = await firstPage();
    expect(cursor).not.toBeNull();
    for (const form of readableForms(cursor as string)) {
      for (const id of ids) expect(form).not.toContain(id);
      expect(form.trim()).not.toMatch(/^\d+$/);
      expect(form).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
      expect(form).not.toMatch(/"?(offset|index|id|after)"?\s*[:=]/i);
    }
  });

  it('rejects forged cursors built from guessable shapes', async () => {
    const { app, ids } = await firstPage();
    const lastSeenId = ids[PAGE_SIZE - 1] as string;
    const payloads = [
      lastSeenId,
      String(PAGE_SIZE),
      String(PAGE_SIZE - 1),
      JSON.stringify({ id: lastSeenId }),
      JSON.stringify({ offset: PAGE_SIZE }),
      JSON.stringify({ index: PAGE_SIZE }),
      JSON.stringify({ after: lastSeenId })
    ];
    const accepted: string[] = [];
    for (const payload of payloads) {
      for (const forged of encodings(payload)) {
        const res = await app.inject({
          method: 'GET',
          url: `/orders?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(forged)}`
        });
        if (res.statusCode !== 400) accepted.push(forged);
      }
    }
    expect(accepted).toEqual([]);
  });
});
