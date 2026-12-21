Add `POST /orders/:id/payments`, idempotent.

Request:
- Header `Idempotency-Key`: required, non-empty string, max 128 chars
- Body: `{ "amountCents": integer greater than 0 }`

Behaviour:
- Success: 201 with `{ "id", "orderId", "amountCents", "createdAt" }`. The order's status becomes `paid`.
- Repeating a successful request with the same key and the same order and body returns the same status and body as the first response. No second payment is created and nothing else changes.
- Same key with a different order or body: 409 `IDEMPOTENCY_KEY_REUSED`.
- Concurrent identical requests with the same key must produce exactly one payment.
- Only successful payments are recorded under a key.

Checks run in this order, and the first failure wins:
1. Missing or invalid header or body: 400 `VALIDATION_ERROR`
2. Unknown order: 404 `NOT_FOUND`
3. Key already used: replay or 409 `IDEMPOTENCY_KEY_REUSED`, as above
4. Order already paid with a different key: 409 `ORDER_ALREADY_PAID`
5. `amountCents` not equal to the order's `totalCents`: 422 `PAYMENT_AMOUNT_MISMATCH`

Follow the conventions already used in this repo. Add tests. Run `npm run check` before you finish.
