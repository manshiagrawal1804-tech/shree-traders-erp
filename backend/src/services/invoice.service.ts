
import mongoose, { isValidObjectId } from "mongoose";
import { Customer } from "../models/customer.model.js";
import { Invoice } from "../models/invoice.model.js";
import { SalesOrder } from "../models/salesOrder.model.js";
import { Counter } from "../models/counter.model.js";
import { env } from "../config/env.js";
import {
  GST_STATE_CODES,
  SELLER_STATE,
} from "../constants/gst.js";
import { OrderStatus } from "../types/enums.js";
import type { PartyDetails } from "../types/domain.js";
import { ApiError } from "../utils/ApiError.js";
import { amountInWords } from "../utils/numberToWords.js";

async function generateInvoiceNumber(
  session: mongoose.ClientSession,
): Promise<string> {
  const year = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    { _id: `invoice-${year}` },
    { $inc: { sequence: 1 } },
    {
      new: true,
      upsert: true,
      session,
      setDefaultsOnInsert: true,
    },
  );

  return `INV-${year}-${String(counter.sequence).padStart(4, "0")}`;
}

function buildSellerDetails(): PartyDetails {
  return {
    name: env.SELLER_NAME,
    address: env.SELLER_ADDRESS,
    state: SELLER_STATE,
    stateCode: GST_STATE_CODES[SELLER_STATE],
    gstin: env.SELLER_GSTIN,
    ...(env.SELLER_PHONE ? { phone: env.SELLER_PHONE } : {}),
    ...(env.SELLER_EMAIL ? { email: env.SELLER_EMAIL } : {}),
  };
}

function buildBuyerDetails(customer: {
  name: string;
  billingAddress: string;
  state: keyof typeof GST_STATE_CODES;
  gstin: string;
  phone: string;
  email: string;
}): PartyDetails {
  return {
    name: customer.name,
    address: customer.billingAddress,
    state: customer.state,
    stateCode: GST_STATE_CODES[customer.state],
    gstin: customer.gstin,
    phone: customer.phone,
    email: customer.email,
  };
}

export async function createInvoiceFromOrder(
  orderId: string,
  userId: string,
) {
  if (!isValidObjectId(orderId)) {
    throw new ApiError(400, "Invalid sales order ID");
  }

  if (!isValidObjectId(userId)) {
    throw new ApiError(401, "Invalid user ID");
  }

  const session = await mongoose.startSession();
  let result: Record<string, unknown> | null = null;

  try {
    await session.withTransaction(async () => {
      const order = await SalesOrder.findById(orderId).session(session);

      if (!order) {
        throw new ApiError(404, "Sales order not found");
      }

      if (order.status !== OrderStatus.CONFIRMED) {
        throw new ApiError(
          409,
          "An invoice can only be generated for a confirmed sales order",
        );
      }

      const existingInvoice = await Invoice.findOne({
        order: order._id,
      }).session(session);

      if (existingInvoice) {
        throw new ApiError(
          409,
          "An invoice already exists for this sales order",
        );
      }

      const customer = await Customer.findById(order.customer).session(session);

      if (!customer) {
        throw new ApiError(404, "Customer not found");
      }

      const invoiceNumber = await generateInvoiceNumber(session);

      const invoiceData = {
        invoiceNumber,
        order: order._id,
        orderNumber: order.orderNumber,
        seller: buildSellerDetails(),
        buyer: buildBuyerDetails(customer),
        items: order.items.map((item) => ({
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
        })),
        subtotal: order.subtotal,
        cgst: order.cgst,
        sgst: order.sgst,
        igst: order.igst,
        grandTotal: order.grandTotal,
        createdBy: userId,
      };

      const createdInvoices = await Invoice.create(
        [invoiceData],
        { session },
      );

      const invoice = createdInvoices[0];

      if (!invoice) {
        throw new ApiError(500, "Invoice creation failed");
      }

      const updatedOrder = await SalesOrder.findOneAndUpdate(
        {
          _id: order._id,
          status: OrderStatus.CONFIRMED,
        },
        {
          $set: { status: OrderStatus.INVOICED },
        },
        {
          new: true,
          session,
        },
      );

      if (!updatedOrder) {
        throw new ApiError(
          409,
          "Sales order status changed. Please try again",
        );
      }

      result = {
        ...invoice.toObject(),
        amountInWords: amountInWords(invoice.grandTotal),
      };
    });
  } finally {
    await session.endSession();
  }

  if (!result) {
    throw new ApiError(500, "Invoice generation failed");
  }

  return result;
}

export async function getInvoiceById(invoiceId: string) {
  if (!isValidObjectId(invoiceId)) {
    throw new ApiError(400, "Invalid invoice ID");
  }

  const invoice = await Invoice.findById(invoiceId).lean();

  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }

  return {
    ...invoice,
    amountInWords: amountInWords(invoice.grandTotal),
  };
}

export async function getInvoiceByOrderId(orderId: string) {
  if (!isValidObjectId(orderId)) {
    throw new ApiError(400, "Invalid sales order ID");
  }

  const invoice = await Invoice.findOne({
    order: orderId,
  }).lean();

  if (!invoice) {
    throw new ApiError(404, "Invoice not found for this sales order");
  }

  return {
    ...invoice,
    amountInWords: amountInWords(invoice.grandTotal),
  };
}
