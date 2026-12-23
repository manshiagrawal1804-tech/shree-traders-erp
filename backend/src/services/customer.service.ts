import { isValidObjectId } from "mongoose";
import { isValidGstinForState } from "../constants/gst.js";
import { Customer } from "../models/customer.model.js";
import type { PaginationMeta } from "../types/api.js";
import type { ICustomer } from "../types/domain.js";
import { ApiError } from "../utils/ApiError.js";
import type { CreateCustomerInput, CustomerListQuery, UpdateCustomerInput } from "../validators/customer.validator.js";

export interface CustomerListResult {
  customers: ICustomer[];
  pagination: PaginationMeta;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertCustomerId(id: string): void {
  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid customer id");
  }
}

export async function createCustomer(input: CreateCustomerInput): Promise<ICustomer> {
  const customer = await Customer.create(input);
  return customer.toJSON() as ICustomer;
}

export async function listCustomers(query: CustomerListQuery): Promise<CustomerListResult> {
  const filter = query.search
    ? {
        $or: [
          { name: { $regex: escapeRegex(query.search), $options: "i" } },
          { phone: { $regex: escapeRegex(query.search) } },
        ],
      }
    : {};

  const [total, customers] = await Promise.all([
    Customer.countDocuments(filter),
    Customer.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
  ]);

  return {
    customers: customers.map((customer) => customer.toJSON() as ICustomer),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 0,
    },
  };
}

export async function getCustomerById(id: string): Promise<ICustomer> {
  assertCustomerId(id);
  const customer = await Customer.findById(id);
  if (!customer) {
    throw new ApiError(404, "Customer not found");
  }
  return customer.toJSON() as ICustomer;
}

export async function updateCustomer(id: string, input: UpdateCustomerInput): Promise<ICustomer> {
  assertCustomerId(id);
  const customer = await Customer.findById(id);
  if (!customer) {
    throw new ApiError(404, "Customer not found");
  }

  const nextState = input.state ?? customer.state;
  const nextGstin = input.gstin ?? customer.gstin;
  if (!isValidGstinForState(nextGstin, nextState)) {
    throw new ApiError(400, "The first two digits of the GSTIN must match the state code");
  }

  customer.set(input);
  await customer.save();
  return customer.toJSON() as ICustomer;
}

export async function deleteCustomer(id: string): Promise<void> {
  assertCustomerId(id);
  const customer = await Customer.findByIdAndDelete(id);
  if (!customer) {
    throw new ApiError(404, "Customer not found");
  }
}
