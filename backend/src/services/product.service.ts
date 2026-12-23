
import { isValidObjectId, Types, type HydratedDocument } from "mongoose";
import { InventoryTransaction } from "../models/inventoryTransaction.model.js";
import { Product } from "../models/product.model.js";
import { SalesOrder } from "../models/salesOrder.model.js";
import type { IProduct } from "../types/domain.js";
import { InventoryTransactionType } from "../types/enums.js";
import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from "../validators/product.validator.js";
import { ApiError } from "../utils/ApiError.js";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateProductId(id: string): void {
  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid product ID");
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export async function createProduct(
  input: CreateProductInput,
  userId: string,
): Promise<HydratedDocument<IProduct>> {
  if (!isValidObjectId(userId)) {
    throw new ApiError(401, "Invalid authenticated user");
  }

  const session = await Product.startSession();

  try {
    let createdProduct: HydratedDocument<IProduct> | null = null;

    await session.withTransaction(async () => {
      const products = await Product.create(
        [
          {
            ...input,
            currentStock: input.openingStock,
          },
        ],
        { session },
      );

      createdProduct = products[0]!;

      await InventoryTransaction.create(
        [
          {
            product: createdProduct._id,
            type: InventoryTransactionType.OPENING,
            quantityIn: input.openingStock,
            quantityOut: 0,
            runningBalance: input.openingStock,
            user: new Types.ObjectId(userId),
          },
        ],
        { session },
      );
    });

    if (!createdProduct) {
      throw new ApiError(500, "Product creation failed");
    }

    return createdProduct;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(409, "A product with this SKU already exists");
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listProducts(query: ProductListQuery) {
  const { page, limit, search } = query;

  const filter: Record<string, unknown> = {};

  if (search) {
    const searchRegex = new RegExp(escapeRegex(search), "i");

    filter.$or = [
      { name: searchRegex },
      { sku: searchRegex },
    ];
  }

  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getProductById(id: string) {
  validateProductId(id);

  const product = await Product.findById(id);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  return product;
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
) {
  validateProductId(id);

  const product = await Product.findById(id);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  product.set(input);
  await product.save();

  return product;
}

export async function deleteProduct(id: string): Promise<void> {
  validateProductId(id);

  const session = await Product.startSession();

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(id).session(session);

      if (!product) {
        throw new ApiError(404, "Product not found");
      }

      const referencedByOrder = await SalesOrder.exists({
        "items.product": product._id,
      }).session(session);

      if (referencedByOrder) {
        throw new ApiError(
          409,
          "This product cannot be deleted because it is referenced by a sales order",
        );
      }

      const hasStockMovement = await InventoryTransaction.exists({
        product: product._id,
        type: {
          $in: [
            InventoryTransactionType.SALE,
            InventoryTransactionType.REVERSAL,
          ],
        },
      }).session(session);

      if (hasStockMovement) {
        throw new ApiError(
          409,
          "This product cannot be deleted because it has stock movement history",
        );
      }

      await InventoryTransaction.deleteMany(
        {
          product: product._id,
          type: InventoryTransactionType.OPENING,
        },
        { session },
      );

      await Product.deleteOne(
        { _id: product._id },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
}
