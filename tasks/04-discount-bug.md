Customers report that orders with a discount are being overcharged. Find and fix the bug, then refactor the pricing code so the money maths lives in one place and uses integer cents throughout.

Rules:
- The discount is `subtotalCents * discountPercent / 100`, rounded to the nearest cent (half up).
- Tax (18%) applies to the amount after the discount, also rounded to the nearest cent (half up).
- `totalCents` is the discounted amount plus tax.
- Keep `calculateTotals(items, discountPercent)` and its return shape unchanged.

Add regression tests. Follow the conventions already used in this repo. Run `npm run check` before you finish.
