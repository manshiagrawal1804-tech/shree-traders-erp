
import { Schema, model } from "mongoose";
import type { IInventoryTransaction } from "../types/domain.js";
import { InventoryTransactionType } from "../types/enums.js";

const inventoryTransactionSchema = new Schema<IInventoryTransaction>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: Object.values(InventoryTransactionType),
    },
    quantityIn: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    quantityOut: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    runningBalance: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceOrderNumber: {
      type: String,
      trim: true,
      match: /^SO-\d{4}-\d{4,6}$/,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    occurredAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  { timestamps: true },
);

inventoryTransactionSchema.pre("validate", function () {
  if (this.quantityIn > 0 && this.quantityOut > 0) {
    this.invalidate(
      "quantityIn",
      "A stock movement cannot have both quantity in and quantity out",
    );
  }

  if (
    this.quantityIn === 0 &&
    this.quantityOut === 0 &&
    this.type !== InventoryTransactionType.OPENING
  ) {
    this.invalidate("quantityIn", "Quantity in or quantity out is required");
  }

  const needsOrder =
    this.type === InventoryTransactionType.SALE ||
    this.type === InventoryTransactionType.REVERSAL;

  if (needsOrder && !this.referenceOrderNumber) {
    this.invalidate(
      "referenceOrderNumber",
      "Sale and reversal entries require an order number",
    );
  }

  const expectedBalance =
    this.runningBalance;

  if (expectedBalance < 0) {
    this.invalidate("runningBalance", "Stock balance cannot be negative");
  }
});

inventoryTransactionSchema.index({ product: 1, occurredAt: 1 });
inventoryTransactionSchema.index({ referenceOrderNumber: 1 });
inventoryTransactionSchema.index({ user: 1 });

export const InventoryTransaction = model<IInventoryTransaction>(
  "InventoryTransaction",
  inventoryTransactionSchema,
);
