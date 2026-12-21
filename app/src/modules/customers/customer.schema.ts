import { z } from 'zod';

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email()
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export interface Customer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}
