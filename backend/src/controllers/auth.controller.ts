import type { RequestHandler } from "express";
import { login } from "../services/auth.service.js";
import type { LoginInput } from "../validators/auth.validator.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const loginController: RequestHandler = asyncHandler(async (req, res) => {
  const { email, password } = req.body as LoginInput;
  const result = await login(email, password);
  sendSuccess(res, result, "Login successful");
});

export const meController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "Authentication required");
  }

  sendSuccess(res, req.user, "Authenticated user");
});
