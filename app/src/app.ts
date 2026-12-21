import Fastify, { type FastifyInstance } from 'fastify';
import { AppError } from './errors.js';
import { CustomerRepository } from './modules/customers/customer.repository.js';
import { OrderRepository } from './modules/orders/order.repository.js';
import { registerRoutes } from './routes.js';

export interface Dependencies {
  customers: CustomerRepository;
  orders: OrderRepository;
}

export function createDependencies(): Dependencies {
  return { customers: new CustomerRepository(), orders: new OrderRepository() };
}

export function buildApp(deps: Dependencies = createDependencies()): FastifyInstance {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details }
      });
    }
    request.log.error(error);
    return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });

  registerRoutes(app, deps);
  return app;
}
