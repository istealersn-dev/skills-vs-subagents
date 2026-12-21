import type { FastifyInstance } from 'fastify';
import { AppError, NotFoundError, ValidationError } from '../../errors.js';
import { createCustomerSchema } from './customer.schema.js';
import type { CustomerRepository } from './customer.repository.js';

export function registerCustomerRoutes(app: FastifyInstance, customers: CustomerRepository): void {
  app.post('/customers', async (request, reply) => {
    const parsed = createCustomerSchema.safeParse(request.body);
    if (!parsed.success) throw new ValidationError(parsed.error.flatten());

    if (customers.findByEmail(parsed.data.email)) {
      throw new AppError(409, 'CONFLICT', 'Customer with this email already exists');
    }

    const customer = customers.create(parsed.data);
    return reply.status(201).send(customer);
  });

  app.get<{ Params: { id: string } }>('/customers/:id', async (request) => {
    const customer = customers.findById(request.params.id);
    if (!customer) throw new NotFoundError('Customer', request.params.id);
    return customer;
  });
}
