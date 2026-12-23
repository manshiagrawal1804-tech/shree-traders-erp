import type { RequestHandler } from "express";
import {
  createCustomer,
  deleteCustomer,
  getCustomerById,
  listCustomers,
  updateCustomer,
} from "../services/customer.service.js";
import type { CustomerListQuery, CreateCustomerInput, UpdateCustomerInput } from "../validators/customer.validator.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const createCustomerController: RequestHandler = asyncHandler(async (req, res) => {
  const customer = await createCustomer(req.body as CreateCustomerInput);
  sendSuccess(res, customer, "Customer created", 201);
});

export const listCustomersController: RequestHandler = asyncHandler(async (_req, res) => {
  const result = await listCustomers(res.locals.query as CustomerListQuery);
  sendSuccess(res, result, "Customers fetched");
});

export const getCustomerController: RequestHandler = asyncHandler(async (req, res) => {
  const customer = await getCustomerById(String(req.params.id));
  sendSuccess(res, customer, "Customer fetched");
});

export const updateCustomerController: RequestHandler = asyncHandler(async (req, res) => {
  const customer = await updateCustomer(String(req.params.id), req.body as UpdateCustomerInput);
  sendSuccess(res, customer, "Customer updated");
});

export const deleteCustomerController: RequestHandler = asyncHandler(async (req, res) => {
  await deleteCustomer(String(req.params.id));
  sendSuccess(res, null, "Customer deleted");
});
