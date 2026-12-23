export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors?: unknown;
  readonly isOperational: boolean;

  constructor(statusCode: number, message: string, errors?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    this.name = "ApiError";
    Error.captureStackTrace(this, this.constructor);
  }
}
