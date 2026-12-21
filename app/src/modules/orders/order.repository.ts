import { randomUUID } from 'node:crypto';
import { MemoryStore } from '../../store/memory-store.js';
import type { Order, OrderItem } from './order.schema.js';
import { calculateTotals } from './pricing.js';

export interface NewOrder {
  customerId: string;
  items: OrderItem[];
  discountPercent?: number;
}

export class OrderRepository {
  constructor(private readonly store = new MemoryStore<Order>()) {}

  create(input: NewOrder): Order {
    const discountPercent = input.discountPercent ?? 0;
    return this.store.insert({
      id: randomUUID(),
      customerId: input.customerId,
      items: input.items,
      discountPercent,
      ...calculateTotals(input.items, discountPercent),
      status: 'pending',
      createdAt: new Date().toISOString()
    });
  }

  findById(id: string): Order | undefined {
    return this.store.findById(id);
  }

  findAll(): Order[] {
    return this.store.findAll();
  }
}
