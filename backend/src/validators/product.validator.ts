
import { z } from "zod";
import { GST_RATES } from "../constants/gst.js";
import type { GstRate } from "../constants/gst.js";
import { ProductUnit } from "../types/enums.js";

const skuSchema = z
  .string()
  .trim()
  .min(2, "SKU must contain at least 2 characters")
  .max(40, "SKU cannot exceed 40 characters")
  .regex(/^[a-zA-Z0-9_-]+$/, "SKU can contain only letters, numbers, hyphens and underscores")
  .transform((value) => value.toUpperCase());

const gstRateSchema = z
  .number()
  .refine(
    (value) => (GST_RATES as readonly number[]).includes(value),
    "GST rate must be 0, 5, 12, 18 or 28",
  )
  .transform((value) => value as GstRate);

const productFields = {
  sku: skuSchema,
  name: z.string().trim().min(2).max(160),
  unit: z.nativeEnum(ProductUnit),
  sellingPrice: z.number().finite().nonnegative(),
  gstRate: gstRateSchema,
  openingStock: z.number().finite().nonnegative(),
  reorderLevel: z.number().finite().nonnegative(),
};

export const createProductSchema = z
  .object(productFields)
  .strict();

export const updateProductSchema = z
  .object(productFields)
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required for update",
  );

export const productListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().max(100).optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
