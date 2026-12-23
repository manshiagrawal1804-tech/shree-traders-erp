import { Schema, model } from "mongoose";
import { GST_RATES, INDIAN_STATES, SELLER_STATE } from "../constants/gst.js";
import type { ISalesOrder, OrderLineItem } from "../types/domain.js";
import { OrderStatus, ProductUnit } from "../types/enums.js";

const orderItemSchema = new Schema<OrderLineItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, required: true, enum: Object.values(ProductUnit) },
    price: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, enum: [...GST_RATES] },
    quantity: { type: Number, required: true, min: 0.001 },
    rate: { type: Number, required: true, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    cgst: { type: Number, required: true, min: 0 },
    sgst: { type: Number, required: true, min: 0 },
    igst: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const salesOrderSchema = new Schema<ISalesOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^SO-\d{4}-\d{4,6}$/,
    },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    customerState: { type: String, required: true, enum: INDIAN_STATES },
    sellerState: { type: String, required: true, enum: INDIAN_STATES, default: SELLER_STATE },
    items: { type: [orderItemSchema], required: true, validate: [(value: unknown[]) => value.length > 0, "At least one item is required"] },
    subtotal: { type: Number, required: true, min: 0 },
    cgst: { type: Number, required: true, min: 0, default: 0 },
    sgst: { type: Number, required: true, min: 0, default: 0 },
    igst: { type: Number, required: true, min: 0, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    status: { type: String, required: true, enum: Object.values(OrderStatus), default: OrderStatus.DRAFT },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

salesOrderSchema.pre("validate", function () {
  const intraState = this.customerState === this.sellerState;
  if (intraState && this.igst !== 0) {
    this.invalidate("igst", "Customers in Madhya Pradesh are charged CGST and SGST, not IGST");
  }
  if (!intraState && (this.cgst !== 0 || this.sgst !== 0)) {
    this.invalidate("cgst", "Customers outside Madhya Pradesh are charged IGST only");
  }

  const expected = this.subtotal + this.cgst + this.sgst + this.igst;
  if (Math.abs(expected - this.grandTotal) > 0.05) {
    this.invalidate("grandTotal", "Grand total must equal subtotal plus CGST, SGST and IGST");
  }
});

salesOrderSchema.index({ customer: 1, createdAt: -1 });
salesOrderSchema.index({ status: 1, createdAt: -1 });
salesOrderSchema.index({ createdBy: 1 });

export const SalesOrder = model<ISalesOrder>("SalesOrder", salesOrderSchema);
