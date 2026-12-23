import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import type { ApiErrorResponse } from "../types/api.js";
import { ApiError } from "../utils/ApiError.js";

function isMongoDuplicateError(error: unknown): error is { code: number; keyValue?: Record<string, unknown> } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === 11000
  );
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  let statusCode = 500;
  let message = "Internal server error";
  let errors: unknown;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    errors = error.flatten();
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.fromEntries(
      Object.entries(error.errors).map(([field, detail]) => [field, detail.message]),
    );
  } else if (isMongoDuplicateError(error)) {
    statusCode = 409;
    message = "A record with this unique value already exists";
    errors = error.keyValue;
  } else if (error instanceof Error) {
    message = env.NODE_ENV === "production" ? "Internal server error" : error.message;
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  const body: ApiErrorResponse = {
    success: false,
    message,
    ...(errors !== undefined ? { errors } : {}),
  };

  res.status(statusCode).json(body);
};
