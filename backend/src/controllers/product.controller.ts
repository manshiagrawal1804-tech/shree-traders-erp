
import type { RequestHandler } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  createProduct,
  deleteProduct,
  getProductById,
  listProducts,
  updateProduct,
} from "../services/product.service.js";
import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from "../validators/product.validator.js";

function getProductId(req: Parameters<RequestHandler>[0]): string {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new ApiError(400, "Invalid product ID");
  }

  return id;
}

export const createProductController: RequestHandler = asyncHandler(
  async (req, res) => {
    const product = await createProduct(
      req.body as CreateProductInput,
      req.user!.id,
    );

    return sendSuccess(res, product, "Product created successfully", 201);
  },
);

export const listProductsController: RequestHandler = asyncHandler(
  async (_req, res) => {
    const query = res.locals.query as ProductListQuery;
    const result = await listProducts(query);

    return sendSuccess(res, result, "Products fetched successfully");
  },
);

export const getProductController: RequestHandler = asyncHandler(
  async (req, res) => {
    const product = await getProductById(getProductId(req));

    return sendSuccess(res, product, "Product fetched successfully");
  },
);

export const updateProductController: RequestHandler = asyncHandler(
  async (req, res) => {
    const product = await updateProduct(
      getProductId(req),
      req.body as UpdateProductInput,
    );

    return sendSuccess(res, product, "Product updated successfully");
  },
);

export const deleteProductController: RequestHandler = asyncHandler(
  async (req, res) => {
    await deleteProduct(getProductId(req));

    return sendSuccess(res, null, "Product deleted successfully");
  },
);
