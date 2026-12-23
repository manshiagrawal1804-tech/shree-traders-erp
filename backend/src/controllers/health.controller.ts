import type { Request, Response } from "express";
import { getDatabaseState } from "../config/db.js";
import { env } from "../config/env.js";
import type { HealthCheckData } from "../types/api.js";
import { sendSuccess } from "../utils/apiResponse.js";

export function getHealth(_req: Request, res: Response): void {
  const data: HealthCheckData = {
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    database: getDatabaseState(),
  };

  sendSuccess(res, data, "API is healthy");
}
