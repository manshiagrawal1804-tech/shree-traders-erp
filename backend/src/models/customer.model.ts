import { Schema, model } from "mongoose";
import { INDIAN_STATES, isValidGstinForState } from "../constants/gst.js";
import type { ICustomer } from "../types/domain.js";

const customerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    phone: { type: String, required: true, unique: true, trim: true, match: /^[6-9]\d{9}$/ },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    billingAddress: { type: String, required: true, trim: true, minlength: 5, maxlength: 300 },
    state: { type: String, required: true, enum: INDIAN_STATES },
    gstin: { type: String, required: true, unique: true, uppercase: true, trim: true },
  },
  { timestamps: true },
);

customerSchema.pre("validate", function () {
  if (!isValidGstinForState(this.gstin, this.state)) {
    this.invalidate(
      "gstin",
      "GSTIN must be 15 characters and its first 2 digits must match the state code",
    );
  }
});

customerSchema.index({ name: 1 });

export const Customer = model<ICustomer>("Customer", customerSchema);
