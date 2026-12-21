import type { FastifyInstance } from 'fastify';
import type { Dependencies } from './app.js';
import { registerCustomerRoutes } from './modules/customers/customer.routes.js';
import { registerOrderRoutes } from './modules/orders/order.routes.js';

export function registerRoutes(app: FastifyInstance, deps: Dependencies): void {
  app.get('/health', async () => ({ status: 'ok' }));
  registerCustomerRoutes(app, deps.customers);
  registerOrderRoutes(app, deps.orders);
}
