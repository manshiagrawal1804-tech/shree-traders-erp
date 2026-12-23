
import type { Types } from "mongoose";
import type { GstRate, IndianState } from "../constants/gst.js";
import type {
  InventoryTransactionType,
  OrderStatus,
  ProductUnit,
  UserRole,
} from "./enums.js";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface ICustomer {
  name: string;
  phone: string;
  email: string;
  billingAddress: string;
  state: IndianState;
  gstin: string;
}

export interface IProduct {
  sku: string;
  name: string;
  unit: ProductUnit;
  sellingPrice: number;
  gstRate: GstRate;
  openingStock: number;
  currentStock: number;
  reorderLevel: number;
}

export interface OrderLineItem {
  product: Types.ObjectId;
  sku: string;
  name: string;
  unit: ProductUnit;
  price: number;
  gstRate: GstRate;
  quantity: number;
  rate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

export interface ISalesOrder {
  orderNumber: string;
  customer: Types.ObjectId;
  customerState: IndianState;
  sellerState: IndianState;
  items: OrderLineItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
  status: OrderStatus;
  createdBy: Types.ObjectId;
}

export interface IInventoryTransaction {
  product: Types.ObjectId;
  type: InventoryTransactionType;
  quantityIn: number;
  quantityOut: number;
  runningBalance: number;
  referenceOrderNumber?: string;
  user: Types.ObjectId;
  occurredAt: Date;
}

export interface PartyDetails {
  name: string;
  address: string;
  state: IndianState;
  stateCode: string;
  gstin: string;
  phone?: string;
  email?: string;
}

export interface IInvoice {
  invoiceNumber: string;
  order: Types.ObjectId;
  orderNumber: string;
  seller: PartyDetails;
  buyer: PartyDetails;
  items: OrderLineItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
  createdBy: Types.ObjectId;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
