
import type { Request, Response, NextFunction } from "express";
import { getDashboardSummary } from "../services/dashboard.service.js";

export async function getDashboard(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getDashboardSummary();

    res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
}
