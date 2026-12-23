import { Schema, model, type Query, type UpdateQuery } from "mongoose";
import { GST_RATES } from "../constants/gst.js";
import type { IProduct } from "../types/domain.js";
import { ProductUnit } from "../types/enums.js";

const productSchema = new Schema<IProduct>(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
    unit: { type: String, required: true, enum: Object.values(ProductUnit) },
    sellingPrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, enum: [...GST_RATES] },
    openingStock: { type: Number, required: true, min: 0 },
    currentStock: { type: Number, required: true, min: 0 },
    reorderLevel: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

productSchema.pre("validate", function () {
  if (this.isNew) {
    this.currentStock = this.openingStock;
  }
});

productSchema.pre("save", function () {
  if (this.isNew) {
    return;
  }

  const allowStockAdjustment = this.$locals.allowStockAdjustment === true;
  if (this.isModified("currentStock") && !allowStockAdjustment) {
    throw new Error("Current stock cannot be edited through product update");
  }
});

function updateTouchesCurrentStock(update: UpdateQuery<IProduct> | UpdateQuery<IProduct>[]): boolean {
  if (Array.isArray(update)) {
    return true;
  }

  if ("currentStock" in update) {
    return true;
  }

  for (const key of ["$set", "$inc", "$unset", "$setOnInsert", "$min", "$max", "$mul"] as const) {
    const part = update[key];
    if (part && typeof part === "object" && "currentStock" in part) {
      return true;
    }
  }

  return false;
}

function guardCurrentStock(this: Query<unknown, IProduct>) {
  const options = this.getOptions() as { allowStockAdjustment?: boolean };
  if (options.allowStockAdjustment) {
    return;
  }

  const update = this.getUpdate();
  if (update && updateTouchesCurrentStock(update)) {
    throw new Error("Current stock cannot be edited through product update");
  }
}

productSchema.pre("findOneAndUpdate", guardCurrentStock);
productSchema.pre("updateOne", guardCurrentStock);
productSchema.pre("updateMany", guardCurrentStock);
productSchema.pre("replaceOne", guardCurrentStock);

productSchema.index({ name: 1 });
productSchema.index({ currentStock: 1, reorderLevel: 1 });

export const Product = model<IProduct>("Product", productSchema);
