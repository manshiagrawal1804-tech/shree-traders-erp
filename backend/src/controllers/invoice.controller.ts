
import type { RequestHandler } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  createInvoiceFromOrder,
  getInvoiceById,
  getInvoiceByOrderId,
} from "../services/invoice.service.js";

function getParamId(req: Parameters<RequestHandler>[0]): string {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new ApiError(400, "Invalid ID");
  }

  return id;
}

export const createInvoiceController: RequestHandler = asyncHandler(
  async (req, res) => {
    const invoice = await createInvoiceFromOrder(
      getParamId(req),
      req.user!.id,
    );

    return sendSuccess(
      res,
      invoice,
      "Invoice generated successfully",
      201,
    );
  },
);

export const getInvoiceController: RequestHandler = asyncHandler(
  async (req, res) => {
    const invoice = await getInvoiceById(getParamId(req));

    return sendSuccess(res, invoice, "Invoice fetched successfully");
  },
);

export const getInvoiceByOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const invoice = await getInvoiceByOrderId(getParamId(req));

    return sendSuccess(res, invoice, "Invoice fetched successfully");
  },
);
