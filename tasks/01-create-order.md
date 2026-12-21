Add `POST /orders` to this API.

Request body:
- `customerId`: string
- `items`: array of 1 to 50 objects, each with `sku` (non-empty string, max 64 chars), `quantity` (integer, 1 to 1000) and `unitPriceCents` (integer, 0 or more)
- `discountPercent`: optional number from 0 to 100, default 0

Behaviour:
- 201 with the created order, using the existing order shape.
- 400 `VALIDATION_ERROR` for an invalid body.
- 404 `NOT_FOUND` if the customer does not exist.
- Reuse the existing pricing and repository code.

Follow the conventions already used in this repo. Add tests. Run `npm run check` before you finish.
