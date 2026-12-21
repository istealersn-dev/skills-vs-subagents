import type { OrderItem } from './order.schema.js';

export const TAX_RATE = 0.18;

export interface OrderTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export function calculateTotals(items: OrderItem[], discountPercent = 0): OrderTotals {
  const subtotalCents = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  const discountCents = Math.round(subtotalCents * (discountPercent / 100));
  const totalCents = subtotalCents - discountCents + taxCents;
  return { subtotalCents, taxCents, totalCents };
}
