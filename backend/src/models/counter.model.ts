
import { Schema, model } from "mongoose";

interface ICounter {
  _id: string;
  sequence: number;
}

const counterSchema = new Schema<ICounter>(
  {
    _id: { type: String, required: true },
    sequence: { type: Number, required: true, default: 0, min: 0 },
  },
  {
    versionKey: false,
  },
);

export const Counter = model<ICounter>("Counter", counterSchema);
