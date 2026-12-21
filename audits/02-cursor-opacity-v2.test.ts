import { describe, expect, it } from 'vitest';
import { buildApp, createDependencies } from '../src/app.js';

const PAGE_SIZE = 2;
const ORDER_COUNT = 6;
const PRINTABLE = /^[\x20-\x7e]+$/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

type Codec = { name: string; decode: (value: string) => string | null; encode: (text: string) => string };

const strip = (value: string) => value.replace(/=+$/, '');

function printableCodec(name: 'base64' | 'base64url' | 'hex'): Codec {
  const encode = (text: string) => strip(Buffer.from(text).toString(name));
  const decode = (value: string) => {
    const text = Buffer.from(value, name).toString('utf8');
    return PRINTABLE.test(text) && encode(text) === strip(value) ? text : null;
  };
  return { name, decode, encode };
}

const codecs: Codec[] = [
  { name: 'identity', decode: (value) => (PRINTABLE.test(value) ? value : null), encode: (text) => text },
  printableCodec('base64'),
  printableCodec('base64url'),
  printableCodec('hex')
];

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
  return { app, ids, cursor: res.json().nextCursor as string };
}

async function status(app: ReturnType<typeof buildApp>, cursor: string) {
  const res = await app.inject({
    method: 'GET',
    url: `/orders?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(cursor)}`
  });
  return res.statusCode;
}

function mutations(text: string, ids: string[]): string[] {
  const bumped = text.replace(/\d/g, (digit) => String((Number(digit) + 1) % 10));
  const zeroed = text.replace(/\d/g, '0');
  const swapped = ids.map((id) => text.replace(UUID, id));
  return [bumped, zeroed, ...swapped].filter((candidate) => candidate !== text);
}

describe('audit v2 task 2: cursor opacity', () => {
  it('is not readable once decoded', async () => {
    const { cursor } = await firstPage();
    expect(cursor).toBeTruthy();
    const readable = codecs
      .map((codec) => ({ name: codec.name, text: codec.decode(cursor) }))
      .filter((entry) => entry.text !== null && entry.name !== 'identity');
    expect(readable).toEqual([]);
    expect(cursor).not.toMatch(/^\d+$/);
    expect(cursor).not.toMatch(UUID);
  });

  it('rejects tampered and forged cursors', async () => {
    const { app, ids, cursor } = await firstPage();
    const forged: string[] = [];
    for (const codec of codecs) {
      const text = codec.decode(cursor);
      if (text === null) continue;
      for (const mutated of mutations(text, ids)) forged.push(codec.encode(mutated));
    }
    forged.push(cursor.slice(0, -1) + (cursor.endsWith('A') ? 'B' : 'A'));
    forged.push(ids[PAGE_SIZE - 1] as string, String(PAGE_SIZE), Buffer.from(String(PAGE_SIZE)).toString('base64'));
    const accepted: string[] = [];
    for (const candidate of forged) if ((await status(app, candidate)) !== 400) accepted.push(candidate);
    expect(accepted).toEqual([]);
  });
});
