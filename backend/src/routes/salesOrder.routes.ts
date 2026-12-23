
import { Router } from "express";
import {
  createSalesOrderController,
  getSalesOrderController,
  listSalesOrdersController,
  updateDraftSalesOrderController,
  confirmSalesOrderController,
  cancelSalesOrderController,
} from "../controllers/salesOrder.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createSalesOrderSchema,
  salesOrderListQuerySchema,
  updateDraftOrderSchema,
} from "../validators/salesOrder.validator.js";

export const salesOrderRouter = Router();

salesOrderRouter.use(authenticate);

salesOrderRouter.post(
  "/",
  validateBody(createSalesOrderSchema),
  createSalesOrderController,
);

salesOrderRouter.get(
  "/",
  validateQuery(salesOrderListQuerySchema),
  listSalesOrdersController,
);

salesOrderRouter.get(
  "/:id",
  getSalesOrderController,
);

salesOrderRouter.put(
  "/:id",
  validateBody(updateDraftOrderSchema),
  updateDraftSalesOrderController,
);

salesOrderRouter.post(
  "/:id/confirm",
  confirmSalesOrderController,
);

salesOrderRouter.post(
  "/:id/cancel",
  cancelSalesOrderController,
);
