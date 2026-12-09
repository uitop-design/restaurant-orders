import { z } from 'zod';
import { MAX_TABLE_NUMBER, ORDER_STATUSES } from './types';

export const orderLineSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
  optionIds: z.array(z.string().min(1)).max(20).default([]),
});

export const createOrderSchema = z.object({
  tableNumber: z.number().int().min(1).max(MAX_TABLE_NUMBER),
  note: z.string().trim().max(200).optional(),
  items: z.array(orderLineSchema).min(1, 'Order needs at least one item').max(30),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const statusChangeSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

export const availabilitySchema = z.object({
  available: z.boolean(),
});

export const serviceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Not a real date');
