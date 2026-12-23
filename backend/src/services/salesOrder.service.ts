
import { isValidObjectId, Types } from "mongoose";
import { Customer } from "../models/customer.model.js";
import { Product } from "../models/product.model.js";
import { SalesOrder } from "../models/salesOrder.model.js";
import { Counter } from "../models/counter.model.js";
import { InventoryTransaction } from "../models/inventoryTransaction.model.js";
import type { OrderLineItem } from "../types/domain.js";
import {
  OrderStatus,
  InventoryTransactionType,
  UserRole,
} from "../types/enums.js";
import { SELLER_STATE } from "../constants/gst.js";
import type {
  CreateSalesOrderInput,
  UpdateDraftOrderInput,
  SalesOrderListQuery,
} from "../validators/salesOrder.validator.js";
import { ApiError } from "../utils/ApiError.js";
import { assertCanCancelOrder } from "../middleware/authorize.js";

function validateId(id: string, label: string): void {
  if (!isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${label} ID`);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// All monetary calculations are performed in paise.
function calculateOrderItems(
  items: Array<{
    product: Types.ObjectId;
    sku: string;
    name: string;
    unit: OrderLineItem["unit"];
    price: number;
    gstRate: number;
    quantity: number;
  }>,
  customerState: string,
) {
  const intraState = customerState === SELLER_STATE;

  let subtotalPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  const calculatedItems: OrderLineItem[] = items.map((item) => {
    const pricePaise = Math.round(item.price * 100);
    const taxablePaise = Math.round(pricePaise * item.quantity);
    const totalGstPaise = Math.round(
      (taxablePaise * item.gstRate) / 100,
    );

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (intraState) {
      cgst = Math.floor(totalGstPaise / 2);
      sgst = totalGstPaise - cgst;
    } else {
      igst = totalGstPaise;
    }

    const lineTotalPaise =
      taxablePaise + cgst + sgst + igst;

    subtotalPaise += taxablePaise;
    cgstPaise += cgst;
    sgstPaise += sgst;
    igstPaise += igst;

    return {
      product: item.product,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      price: pricePaise / 100,
      gstRate: item.gstRate as OrderLineItem["gstRate"],
      quantity: item.quantity,
      rate: pricePaise / 100,
      taxableAmount: taxablePaise / 100,
      cgst: cgst / 100,
      sgst: sgst / 100,
      igst: igst / 100,
      lineTotal: lineTotalPaise / 100,
    };
  });

  return {
    items: calculatedItems,
    subtotal: subtotalPaise / 100,
    cgst: cgstPaise / 100,
    sgst: sgstPaise / 100,
    igst: igstPaise / 100,
    grandTotal:
      (subtotalPaise + cgstPaise + sgstPaise + igstPaise) / 100,
  };
}

async function buildItemsFromProducts(
  inputItems: CreateSalesOrderInput["items"],
  session: import("mongoose").ClientSession,
): Promise<OrderLineItem[]> {
  const productIds = inputItems.map((item) => item.productId);

  if (new Set(productIds).size !== productIds.length) {
    throw new ApiError(400, "Duplicate products are not allowed in an order");
  }

  const products = await Product.find({
    _id: { $in: productIds },
  }).session(session);

  if (products.length !== productIds.length) {
    throw new ApiError(404, "One or more products were not found");
  }

  const productMap = new Map(
    products.map((product) => [product._id.toString(), product]),
  );

  return inputItems.map((item) => {
    const product = productMap.get(item.productId);

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    return {
      product: product._id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      price: product.sellingPrice,
      gstRate: product.gstRate,
      quantity: item.quantity,
      rate: product.sellingPrice,
      taxableAmount: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      lineTotal: 0,
    };
  });
}

async function generateOrderNumber(
  session: import("mongoose").ClientSession,
): Promise<string> {
  const year = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    { _id: `sales-order-${year}` },
    { $inc: { sequence: 1 } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
      session,
    },
  );

  if (!counter || counter.sequence > 999999) {
    throw new ApiError(500, "Sales order number limit exceeded");
  }

  return `SO-${year}-${String(counter.sequence).padStart(4, "0")}`;
}

function validateSalesOrderId(id: string): void {
  validateId(id, "sales order");
}

export async function createSalesOrder(
  input: CreateSalesOrderInput,
  userId: string,
) {
  validateId(userId, "user");

  const session = await SalesOrder.startSession();

  try {
    let createdOrder: unknown = null;

    await session.withTransaction(async () => {
      const customer = await Customer.findById(input.customerId).session(session);

      if (!customer) {
        throw new ApiError(404, "Customer not found");
      }

      const sourceItems = await buildItemsFromProducts(input.items, session);
      const totals = calculateOrderItems(sourceItems, customer.state);
      const orderNumber = await generateOrderNumber(session);

      const orders = await SalesOrder.create(
        [{
          orderNumber,
          customer: customer._id,
          customerState: customer.state,
          sellerState: SELLER_STATE,
          ...totals,
          status: OrderStatus.DRAFT,
          createdBy: new Types.ObjectId(userId),
        }],
        { session },
      );

      createdOrder = orders[0]!;
    });

    if (!createdOrder) {
      throw new ApiError(500, "Sales order creation failed");
    }

    return createdOrder;
  } finally {
    await session.endSession();
  }
}

export async function updateDraftSalesOrder(
  id: string,
  input: UpdateDraftOrderInput,
) {
  validateSalesOrderId(id);

  const session = await SalesOrder.startSession();

  try {
    let updatedOrder: unknown = null;

    await session.withTransaction(async () => {
      const order = await SalesOrder.findById(id).session(session);

      if (!order) {
        throw new ApiError(404, "Sales order not found");
      }

      if (order.status !== OrderStatus.DRAFT) {
        throw new ApiError(400, "Only draft orders can be updated");
      }

      let customerState = order.customerState;
      let customerId = order.customer;

      if (input.customerId) {
        const customer = await Customer.findById(input.customerId).session(session);

        if (!customer) {
          throw new ApiError(404, "Customer not found");
        }

        customerId = customer._id;
        customerState = customer.state;
      }

      let sourceItems: OrderLineItem[];

      if (input.items) {
        sourceItems = await buildItemsFromProducts(input.items, session);
      } else {
        sourceItems = order.items.map((item) => ({
          product: item.product,
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          price: item.price,
          gstRate: item.gstRate,
          quantity: item.quantity,
          rate: item.rate,
          taxableAmount: item.taxableAmount,
          cgst: item.cgst,
          sgst: item.sgst,
          igst: item.igst,
          lineTotal: item.lineTotal,
        }));
      }

      const totals = calculateOrderItems(sourceItems, customerState);

      order.set({
        customer: customerId,
        customerState,
        sellerState: SELLER_STATE,
        ...totals,
      });

      await order.save({ session });
      updatedOrder = order;
    });

    if (!updatedOrder) {
      throw new ApiError(500, "Sales order update failed");
    }

    return updatedOrder;
  } finally {
    await session.endSession();
  }
}

export async function listSalesOrders(query: SalesOrderListQuery) {
  const { page, limit, search, status, customerId } = query;

  const filter: Record<string, unknown> = {};

  if (search) {
    filter.orderNumber = new RegExp(escapeRegex(search), "i");
  }

  if (status) {
    filter.status = status;
  }

  if (customerId) {
    filter.customer = customerId;
  }

  const skip = (page - 1) * limit;

  const [orders, total] = await Promise.all([
    SalesOrder.find(filter)
      .populate("customer", "name phone email state")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    SalesOrder.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getSalesOrderById(id: string) {
  validateSalesOrderId(id);

  const order = await SalesOrder.findById(id)
    .populate("customer", "name phone email billingAddress state gstin");

  if (!order) {
    throw new ApiError(404, "Sales order not found");
  }

  return order;
}

// Confirm a draft order and deduct stock.
export async function confirmSalesOrder(
  id: string,
  userId: string,
) {
  validateSalesOrderId(id);
  validateId(userId, "user");

  const session = await SalesOrder.startSession();

  try {
    let confirmedOrder: unknown = null;

    await session.withTransaction(async () => {
      const order = await SalesOrder.findById(id).session(session);

      if (!order) {
        throw new ApiError(404, "Sales order not found");
      }

      if (order.status !== OrderStatus.DRAFT) {
        throw new ApiError(400, "Only draft orders can be confirmed");
      }

      for (const item of order.items) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product,
            currentStock: { $gte: item.quantity },
          },
          {
            $inc: { currentStock: -item.quantity },
          },
          {
            new: true,
            session,
            allowStockAdjustment: true,
          } as never,
        );

        if (!updatedProduct) {
          throw new ApiError(
            409,
            `Insufficient stock for product: ${item.name} (${item.sku})`,
          );
        }

        await InventoryTransaction.create(
          [{
            product: item.product,
            type: InventoryTransactionType.SALE,
            quantityIn: 0,
            quantityOut: item.quantity,
            runningBalance: updatedProduct.currentStock,
            referenceOrderNumber: order.orderNumber,
            user: new Types.ObjectId(userId),
            occurredAt: new Date(),
          }],
          { session },
        );
      }

      order.status = OrderStatus.CONFIRMED;
      await order.save({ session });

      confirmedOrder = order;
    });

    if (!confirmedOrder) {
      throw new ApiError(500, "Sales order confirmation failed");
    }

    return confirmedOrder;
  } finally {
    await session.endSession();
  }
}

// Cancel a draft or confirmed order and restore stock when required.
export async function cancelSalesOrder(
  id: string,
  userId: string,
  role: UserRole,
) {
  validateSalesOrderId(id);
  validateId(userId, "user");

  const session = await SalesOrder.startSession();

  try {
    let cancelledOrder: unknown = null;

    await session.withTransaction(async () => {
      const order = await SalesOrder.findById(id).session(session);

      if (!order) {
        throw new ApiError(404, "Sales order not found");
      }

      if (order.status === OrderStatus.CANCELLED) {
        throw new ApiError(400, "Sales order is already cancelled");
      }

      assertCanCancelOrder(role, order.status);

      if (order.status === OrderStatus.DRAFT) {
        order.status = OrderStatus.CANCELLED;
        await order.save({ session });

        cancelledOrder = order;
        return;
      }

      if (order.status === OrderStatus.CONFIRMED) {
        for (const item of order.items) {
          const updatedProduct = await Product.findOneAndUpdate(
            { _id: item.product },
            {
              $inc: { currentStock: item.quantity },
            },
            {
              new: true,
              session,
              allowStockAdjustment: true,
            } as never,
          );

          if (!updatedProduct) {
            throw new ApiError(
              404,
              `Product not found while restoring stock: ${item.name}`,
            );
          }

          await InventoryTransaction.create(
            [{
              product: item.product,
              type: InventoryTransactionType.REVERSAL,
              quantityIn: item.quantity,
              quantityOut: 0,
              runningBalance: updatedProduct.currentStock,
              referenceOrderNumber: order.orderNumber,
              user: new Types.ObjectId(userId),
              occurredAt: new Date(),
            }],
            { session },
          );
        }
      }

      order.status = OrderStatus.CANCELLED;
      await order.save({ session });

      cancelledOrder = order;
    });

    if (!cancelledOrder) {
      throw new ApiError(500, "Sales order cancellation failed");
    }

    return cancelledOrder;
  } finally {
    await session.endSession();
  }
}
