
import type { RequestHandler } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  createSalesOrder,
  getSalesOrderById,
  listSalesOrders,
  updateDraftSalesOrder,
  confirmSalesOrder,
  cancelSalesOrder,
} from "../services/salesOrder.service.js";
import type {
  CreateSalesOrderInput,
  SalesOrderListQuery,
  UpdateDraftOrderInput,
} from "../validators/salesOrder.validator.js";

function getOrderId(req: Parameters<RequestHandler>[0]): string {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new ApiError(400, "Invalid sales order ID");
  }

  return id;
}

export const createSalesOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const order = await createSalesOrder(
      req.body as CreateSalesOrderInput,
      req.user!.id,
    );

    return sendSuccess(
      res,
      order,
      "Sales order created successfully",
      201,
    );
  },
);

export const listSalesOrdersController: RequestHandler = asyncHandler(
  async (_req, res) => {
    const query = res.locals.query as SalesOrderListQuery;
    const result = await listSalesOrders(query);

    return sendSuccess(res, result, "Sales orders fetched successfully");
  },
);

export const getSalesOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const order = await getSalesOrderById(getOrderId(req));

    return sendSuccess(res, order, "Sales order fetched successfully");
  },
);

export const updateDraftSalesOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const order = await updateDraftSalesOrder(
      getOrderId(req),
      req.body as UpdateDraftOrderInput,
    );

    return sendSuccess(
      res,
      order,
      "Draft sales order updated successfully",
    );
  },
);

export const confirmSalesOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const order = await confirmSalesOrder(
      getOrderId(req),
      req.user!.id,
    );

    return sendSuccess(
      res,
      order,
      "Sales order confirmed and stock deducted successfully",
    );
  },
);

export const cancelSalesOrderController: RequestHandler = asyncHandler(
  async (req, res) => {
    const order = await cancelSalesOrder(
      getOrderId(req),
      req.user!.id,
      req.user!.role,
    );

    return sendSuccess(
      res,
      order,
      "Sales order cancelled successfully",
    );
  },
);
