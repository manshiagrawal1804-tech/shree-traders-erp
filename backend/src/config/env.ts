
import { config as loadEnv } from "dotenv";
import { z } from "zod";
import type { AppEnv } from "../types/env.js";
import { GSTIN_PATTERN } from "../constants/gst.js";

loadEnv();

const parsed = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
  CORS_ORIGIN: z.string().url().default("http://localhost:5173"),

  SELLER_NAME: z.string().trim().min(2, "Seller name is required"),
  SELLER_ADDRESS: z.string().trim().min(5, "Seller address is required"),
  SELLER_GSTIN: z.string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_PATTERN, "Invalid seller GSTIN")
    .refine((value) => value.startsWith("23"), "Seller GSTIN must belong to Madhya Pradesh"),

  SELLER_PHONE: z.string().optional(),
  SELLER_EMAIL: z.string().email().optional(),
}).safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env: AppEnv = parsed.data;
