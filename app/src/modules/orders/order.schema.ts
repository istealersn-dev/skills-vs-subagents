export type OrderStatus = 'pending' | 'paid' | 'cancelled';

export interface OrderItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  items: OrderItem[];
  discountPercent: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  status: OrderStatus;
  createdAt: string;
}
