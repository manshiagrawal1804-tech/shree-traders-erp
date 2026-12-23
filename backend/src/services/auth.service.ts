import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";
import type { AuthenticatedUser } from "../types/domain.js";
import { UserRole } from "../types/enums.js";
import { ApiError } from "../utils/ApiError.js";

export interface LoginResult {
  token: string;
  user: AuthenticatedUser;
}

function signToken(user: AuthenticatedUser): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as NonNullable<SignOptions["expiresIn"]>,
    subject: user.id,
  };

  return jwt.sign({ role: user.role, email: user.email }, env.JWT_SECRET, options);
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  const authUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  return {
    token: signToken(authUser),
    user: authUser,
  };
}

export function isUserRole(value: unknown): value is UserRole {
  return value === UserRole.ADMIN || value === UserRole.SALES;
}
