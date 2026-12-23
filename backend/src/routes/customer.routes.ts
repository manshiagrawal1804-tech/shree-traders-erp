import { Router } from "express";
import {
  createCustomerController,
  deleteCustomerController,
  getCustomerController,
  listCustomersController,
  updateCustomerController,
} from "../controllers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/authorize.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createCustomerSchema,
  customerListQuerySchema,
  updateCustomerSchema,
} from "../validators/customer.validator.js";

export const customerRouter = Router();

customerRouter.use(authenticate);

customerRouter.post("/", validateBody(createCustomerSchema), createCustomerController);
customerRouter.get("/", validateQuery(customerListQuerySchema), listCustomersController);
customerRouter.get("/:id", getCustomerController);
customerRouter.put("/:id", validateBody(updateCustomerSchema), updateCustomerController);
customerRouter.delete("/:id", requireAdmin, deleteCustomerController);
