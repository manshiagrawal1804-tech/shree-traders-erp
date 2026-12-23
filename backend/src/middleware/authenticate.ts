import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";
import { isUserRole } from "../services/auth.service.js";
import type { AuthenticatedUser } from "../types/domain.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required");
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw new ApiError(401, "Authentication required");
  }

  let payload: jwt.JwtPayload;
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === "string") {
      throw new Error("Unexpected token payload");
    }
    payload = decoded;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(401, "Invalid or expired token");
  }

  const userId = payload.sub;
  if (!userId || !isUserRole(payload.role)) {
    throw new ApiError(401, "Invalid or expired token");
  }

  const user = await User.findById(userId).select("name email role");
  if (!user) {
    throw new ApiError(401, "Invalid or expired token");
  }

  const authUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
  req.user = authUser;
  next();
});
