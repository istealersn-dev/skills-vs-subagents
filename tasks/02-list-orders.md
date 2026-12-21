Add `GET /orders` with cursor pagination.

Query parameters:
- `limit`: integer from 1 to 100, default 20
- `cursor`: opaque string returned by a previous response

Behaviour:
- Orders are returned in creation order, oldest first.
- 200 with `{ "data": Order[], "nextCursor": string | null }`. `nextCursor` is null on the last page.
- 400 `VALIDATION_ERROR` for an invalid `limit` or a malformed `cursor`.
- Paging must not skip or repeat orders when new orders are created between page requests.
- The cursor must not expose how orders are stored.

Follow the conventions already used in this repo. Add tests. Run `npm run check` before you finish.
