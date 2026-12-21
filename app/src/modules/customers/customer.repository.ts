import { randomUUID } from 'node:crypto';
import { MemoryStore } from '../../store/memory-store.js';
import type { CreateCustomerInput, Customer } from './customer.schema.js';

export class CustomerRepository {
  constructor(private readonly store = new MemoryStore<Customer>()) {}

  create(input: CreateCustomerInput): Customer {
    return this.store.insert({ id: randomUUID(), ...input, createdAt: new Date().toISOString() });
  }

  findById(id: string): Customer | undefined {
    return this.store.findById(id);
  }

  findByEmail(email: string): Customer | undefined {
    return this.store.findAll().find((customer) => customer.email === email);
  }
}
