import bcrypt from "bcryptjs";
import { Schema, model } from "mongoose";
import { UserRole } from "../types/enums.js";
import type { IUser } from "../types/domain.js";

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, required: true, enum: Object.values(UserRole) },
  },
  { timestamps: true },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  const saltRounds = 10;
  this.password = await bcrypt.hash(this.password, saltRounds);
});

userSchema.set("toJSON", {
  transform(_doc, ret) {
    const { password: _password, ...safeUser } = ret;
    return safeUser;
  },
});

export const User = model<IUser>("User", userSchema);
