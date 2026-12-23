
import { z } from "zod";
import { OrderStatus } from "../types/enums.js";

const objectIdSchema = z.string().regex(
  /^[0-9a-fA-F]{24}$/,
  "Invalid MongoDB ID",
);

const orderItemSchema = z.object({
  productId: objectIdSchema,
  quantity: z.number().finite().positive().max(1000000),
}).strict();

export const createSalesOrderSchema = z.object({
  customerId: objectIdSchema,
  items: z.array(orderItemSchema).min(1, "At least one product is required").max(100),
}).strict();

export const updateDraftOrderSchema = z.object({
  customerId: objectIdSchema.optional(),
  items: z.array(orderItemSchema).min(1).max(100).optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field is required",
);

export const salesOrderListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.nativeEnum(OrderStatus).optional(),
  customerId: objectIdSchema.optional(),
});

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
export type UpdateDraftOrderInput = z.infer<typeof updateDraftOrderSchema>;
export type SalesOrderListQuery = z.infer<typeof salesOrderListQuerySchema>;
