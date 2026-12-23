

import { Router } from "express";
import {
  createInvoiceController,
  getInvoiceController,
  getInvoiceByOrderController,
} from "../controllers/invoice.controller.js";
import { authenticate } from "../middleware/authenticate.js";

export const invoiceRouter = Router();

invoiceRouter.use(authenticate);

invoiceRouter.post(
  "/from-order/:id",
  createInvoiceController,
);

invoiceRouter.get(
  "/order/:id",
  getInvoiceByOrderController,
);

invoiceRouter.get(
  "/:id",
  getInvoiceController,
);
