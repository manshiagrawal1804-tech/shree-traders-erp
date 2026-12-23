
import { Router } from "express";
import {
  createProductController,
  deleteProductController,
  getProductController,
  listProductsController,
  updateProductController,
} from "../controllers/product.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/authorize.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from "../validators/product.validator.js";

export const productRouter = Router();

productRouter.use(authenticate);

productRouter.post(
  "/",
  validateBody(createProductSchema),
  createProductController,
);

productRouter.get(
  "/",
  validateQuery(productListQuerySchema),
  listProductsController,
);

productRouter.get("/:id", getProductController);

productRouter.put(
  "/:id",
  validateBody(updateProductSchema),
  updateProductController,
);

productRouter.delete(
  "/:id",
  requireAdmin,
  deleteProductController,
);
