import type { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../errors.js';
import type { OrderRepository } from './order.repository.js';

export function registerOrderRoutes(app: FastifyInstance, orders: OrderRepository): void {
  app.get<{ Params: { id: string } }>('/orders/:id', async (request) => {
    const order = orders.findById(request.params.id);
    if (!order) throw new NotFoundError('Order', request.params.id);
    return order;
  });
}
