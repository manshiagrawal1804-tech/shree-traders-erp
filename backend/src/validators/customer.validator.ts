import { z } from "zod";
import { GSTIN_PATTERN, INDIAN_STATES, isValidGstinForState } from "../constants/gst.js";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Phone must be a 10-digit Indian mobile number");

const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(GSTIN_PATTERN, "GSTIN must be 15 characters in the standard format");

const stateSchema = z.enum(INDIAN_STATES, "Select a valid Indian state");

export const createCustomerSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    phone: phoneSchema,
    email: z.string().trim().toLowerCase().email("A valid email is required"),
    billingAddress: z.string().trim().min(5).max(300),
    state: stateSchema,
    gstin: gstinSchema,
  })
  .superRefine((value, ctx) => {
    if (!isValidGstinForState(value.gstin, value.state)) {
      ctx.addIssue({
        code: "custom",
        path: ["gstin"],
        message: "The first two digits of the GSTIN must match the state code",
      });
    }
  });

export const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: phoneSchema.optional(),
    email: z.string().trim().toLowerCase().email("A valid email is required").optional(),
    billingAddress: z.string().trim().min(5).max(300).optional(),
    state: stateSchema.optional(),
    gstin: gstinSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "At least one field is required",
  })
  .superRefine((value, ctx) => {
    if (value.gstin && value.state && !isValidGstinForState(value.gstin, value.state)) {
      ctx.addIssue({
        code: "custom",
        path: ["gstin"],
        message: "The first two digits of the GSTIN must match the state code",
      });
    }
  });

export const customerListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().min(1).max(80).optional(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
