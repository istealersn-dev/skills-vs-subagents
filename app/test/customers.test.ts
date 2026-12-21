import { describe, expect, it } from 'vitest';
import { setup } from './helpers.js';

describe('customers', () => {
  it('creates a customer and normalises email', async () => {
    const { app } = setup();
    const res = await app.inject({
      method: 'POST',
      url: '/customers',
      payload: { name: 'Asha', email: ' Asha@Example.com ' }
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
  });

  it('rejects invalid input with a structured error', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'POST', url: '/customers', payload: { name: '', email: 'nope' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects duplicate emails', async () => {
    const { app } = setup();
    const payload = { name: 'Asha', email: 'asha@example.com' };
    await app.inject({ method: 'POST', url: '/customers', payload });
    const res = await app.inject({ method: 'POST', url: '/customers', payload });
    expect(res.statusCode).toBe(409);
  });

  it('returns 404 for unknown customers', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'GET', url: '/customers/missing' });
    expect(res.statusCode).toBe(404);
  });
});
