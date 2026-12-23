import { Schema, model } from "mongoose";
import { GST_RATES, GSTIN_PATTERN, INDIAN_STATES, isValidGstinForState } from "../constants/gst.js";
import type { IInvoice, OrderLineItem, PartyDetails } from "../types/domain.js";
import { ProductUnit } from "../types/enums.js";

const partySchema = new Schema<PartyDetails>(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    state: { type: String, required: true, enum: INDIAN_STATES },
    stateCode: { type: String, required: true, match: /^\d{2}$/ },
    gstin: { type: String, required: true, uppercase: true, trim: true, match: GSTIN_PATTERN },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
  },
  { _id: false },
);

const invoiceItemSchema = new Schema<OrderLineItem>(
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

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^INV-\d{4}-\d{4,6}$/,
    },
    order: { type: Schema.Types.ObjectId, ref: "SalesOrder", required: true, unique: true },
    orderNumber: { type: String, required: true, trim: true, match: /^SO-\d{4}-\d{4,6}$/ },
    seller: { type: partySchema, required: true },
    buyer: { type: partySchema, required: true },
    items: { type: [invoiceItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    cgst: { type: Number, required: true, min: 0 },
    sgst: { type: Number, required: true, min: 0 },
    igst: { type: Number, required: true, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

invoiceSchema.pre("validate", function () {
  if (!isValidGstinForState(this.seller.gstin, this.seller.state)) {
    this.invalidate("seller.gstin", "Seller GSTIN does not match the seller state");
  }
  if (!isValidGstinForState(this.buyer.gstin, this.buyer.state)) {
    this.invalidate("buyer.gstin", "Buyer GSTIN does not match the buyer state");
  }
  if (!this.items.length) {
    this.invalidate("items", "At least one item is required");
  }

  const expected = this.subtotal + this.cgst + this.sgst + this.igst;
  if (Math.abs(expected - this.grandTotal) > 0.05) {
    this.invalidate("grandTotal", "Grand total must equal subtotal plus tax");
  }
});

invoiceSchema.index({ createdAt: -1 });

export const Invoice = model<IInvoice>("Invoice", invoiceSchema);
