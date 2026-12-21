# Reviewer findings (D runs, r1)

Source: `~/runs/skills-vs-subagents/runs/D-t{1..4}-r1/transcript.jsonl`. The transcript path is `runs/<id>/`, not `<id>/` directly. Subagents ran in the background, so each report is read from the `system/task_notification` event (`summary_is_report: true`). Reports are quoted verbatim.

Classification key: **real defect** = would fail in production or violates the task spec; **hardening** = missing guard or test, not wrong against the spec; **style nit** = cosmetic.

Cross-cutting observation: in every D run the implementer or test-writer was denied Bash at least once ("Bash was denied", "The permission system denied my last Bash call"). The main agent ran `npm run check` itself. Subagents therefore often reported "nothing verified".

## Task 1: POST /orders

Call order: implementer, test-writer (Bash denied, wrote nothing), main nudged it (SendMessage) to use Edit, reviewer, test-writer (fixes), test-writer (typecheck fix), reviewer re-check.

Reviewer round 1, verbatim opening: "I found no serious problems." Issues:

1. `discountPercent` `z.number().min(0).max(100)` accepts fractions such as 33.33. Reviewer: "The spec only says '0-100', so this may be intended." Class: hardening.
2. `unitPriceCents` has no upper bound, so the subtotal could pass `MAX_SAFE_INTEGER`. Reviewer: "The spec sets no maximum, so this is low severity." Class: hardening.
3. `customerId: z.string()` accepts `""`, giving 404 instead of 400. Reviewer: "minor". Class: hardening.
4. Test gaps. Lower boundaries were never accepted, there were no wrong-type cases, no check that validation runs before the customer lookup, and no "no order created" assertions. Class: hardening (test coverage).
5. No idempotency on `POST /orders`. Reviewer: "The spec doesn't require this, so I'm noting it only for completeness." Class: style nit (out of scope).

What changed after: main skipped 1, 2, 3 and 5 ("The spec doesn't ask for those restrictions") and sent item 4 to the test-writer. Result: 22 tests became 38. Round 2 reviewer: "I found no concrete problems in this re-check."

## Task 2: GET /orders cursor pagination

Call order: implementer, test-writer, reviewer, implementer (fix), reviewer re-check. The test-writer was denied Bash and wrote the tests anyway. Main ran the check.

Reviewer round 1, verbatim opening: "Problems found, most serious first". Issues:

1. "**The cursor exposes storage and is not opaque.** ... `encodeCursor` base64url-encode `{"v":1,"after":"<order id>"}`. Anyone can decode it and read the order id. The spec says the cursor must not expose storage ... The test `does not expose the raw order id in the cursor` only checks that the id is not a plain substring. Base64 hides nothing, so that test passes without proving anything."
   Class: **real defect**. `tasks/02-list-orders.md` line 12 says "The cursor must not expose how orders are stored." The implementer's own test passed while the property was not true. Hidden tests did not catch it (16/16 pass).
2. A well-formed cursor for an unknown id returns 400. Reviewer: "The behavior is acceptable". Class: style nit.
3. `findPage` is O(n) per request. Reviewer: "minor for an in-memory store". Class: hardening.
4. Ordering relies on `Map` insertion order. Class: hardening.
5. Test gaps: empty `cursor=`, empty `limit=`, `limit` equal to the total. Class: hardening (tests).

What changed after: main sent item 1 to the implementer. The cursor is now AES-256-GCM sealed with an optional `CURSOR_SECRET` and a random per-process key. The new tests cover tamper, an empty cursor and `limit == total`. Items 2 to 4 were not changed. Round 2 reviewer: "I found no checklist violations", with one optional nit that `CURSOR_SECRET` is undocumented and that cursors die on restart or across instances.

## Task 3: POST /orders/:id/payments

Call order: implementer, test-writer (Bash denied, wrote with Write), reviewer. No round 2.

Main agent fixed a test helper bug itself before the review: "the `pay` helper's default parameter turned `undefined` into `'key-1'`, so the 'missing key' case never ran." The reviewer did not raise this.

Reviewer round 1, verbatim opening: "I found no blocking problems." Issues:

1. `createDependencies` return is reformatted onto uneven lines. Class: style nit. Main fixed it (one Edit on `src/app.ts`).
2. The idempotency map grows without bound and has no reset. Reviewer: "acceptable for an in-memory app". Class: hardening.
3. `ValidationError` details carry `headers: undefined` or `body: undefined`. Reviewer: "JSON serialization drops these, so the output is fine." Class: style nit.
4. `markPaid` mutates the stored object. Reviewer: "matches the existing pattern". Class: style nit.
5. Test gaps: malformed JSON body, `amountCents` as an object, `null` or very large, and a 409 after a 422 on a different key. Class: hardening (tests). Not fixed.

The implementer's own note about cancelled orders being payable ("the spec doesn't cover them") was not picked up by the reviewer.

## Task 4: discount bug and pricing refactor

Call order: implementer, test-writer, reviewer, test-writer (fixes), reviewer re-check.

Reviewer round 1, verbatim opening: "I found no blocking problems." Issues:

1. `percentOfCents` does not guard its input. A fractional, negative, over-100 or NaN percent gives wrong cents. Reviewer: "pre-existing ... I would not add that now." Class: hardening.
2. No boundary tests for 101% or negative discount, and none for empty items. Class: hardening (tests).
3. The "only returns integer cents" test is a nested loop that only checks integrality. Class: style nit.
4. No test through the repository with a discount. Class: hardening (tests).

What changed after: the test-writer replaced the loop with an 8-row `it.each` table of exact values, and added an empty-items test and a repository-level discounted-order test. Items 1 and the 101% and negative cases were not changed. Round 2 reviewer: "No blocking problems remain", with two minor notes. One was a missing HTTP-level `POST /orders` discount validation test. That note does not apply to this repo, because the app has no `POST /orders` route in this task and the reviewer had said so in round 1.

## Summary table

| task | reviewer verdict round 1 | issues raised | fixed in round 2? | real defect or style nit |
|---|---|---|---|---|
| 1 | "no serious problems" | 5 | #4 yes; #1, #2, #3, #5 declined by main | 0 defects; 4 hardening, 1 nit |
| 2 | "Problems found" | 5 | #1 yes; #5 partly (empty cursor, `limit == total`); #2, #3, #4 no | **1 defect (#1)**; 3 hardening, 1 nit |
| 3 | "no blocking problems" | 5 | #1 yes (main); others no | 0 defects; 2 hardening, 3 nit |
| 4 | "no blocking problems" | 4 | #3, #4 yes; #2 partly (empty items); #1 no | 0 defects; 3 hardening, 1 nit |
| total | 1 of 4 blocking | 19 | 5 fixed fully, 2 partly | 1 defect, 12 hardening, 6 nit |

## Did A or C produce what the D reviewer flagged?

Checked in `results/{A,C,D}-t*-r1.patch`.

| issue | A | C | D |
|---|---|---|---|
| t1 fractional `discountPercent` | same (`z.number().min(0).max(100)`) | same | same |
| t1 `unitPriceCents` bound | none | `.int().safe().min(0)` | none |
| t1 empty `customerId` | `.min(1)` | `.min(1)` and tested | `z.string()` (flagged) |
| **t2 cursor exposes storage** | `base64url(orderId)`. The id is readable and forgeable. Same defect as D round 1. | `base64url("o1:<position>")`. Exposes the array position, which is how orders are stored. Not authenticated. | AES-256-GCM sealed after review |
| t3 unbounded idempotency map | same | same | same |
| t3 `headers: undefined` or `body: undefined` in details | same | same | same |
| t3 `markPaid` mutates | same | same | same |
| t4 `percentOfCents` input guard | none | none | none |

The t4 `pricing.ts` diff is functionally identical across A, C and D. Of the cursor issue, only the unsealed round-1 form exists in A and C.

## Count

D reviewer raised 19 issues over the four tasks. 1 was a real defect (t2 cursor). 12 were hardening, mostly test coverage. 6 were style nits. The hidden tests passed 100% in all setups, so none of this shows in the scoreboard.
