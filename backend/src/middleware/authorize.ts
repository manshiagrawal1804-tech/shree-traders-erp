import type { RequestHandler } from "express";
import { OrderStatus, UserRole } from "../types/enums.js";
import { ApiError } from "../utils/ApiError.js";

export function requireRoles(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new ApiError(401, "Authentication required"));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

export const requireAdmin = requireRoles(UserRole.ADMIN);

export function assertCanDeleteCustomer(role: UserRole): void {
  if (role !== UserRole.ADMIN) {
    throw new ApiError(403, "Sales users cannot delete customers");
  }
}

export function assertCanDeleteProduct(role: UserRole): void {
  if (role !== UserRole.ADMIN) {
    throw new ApiError(403, "Sales users cannot delete products");
  }
}

export function assertCanCancelOrder(role: UserRole, status: OrderStatus): void {
  if (status === OrderStatus.INVOICED) {
    throw new ApiError(403, "Invoiced orders cannot be cancelled");
  }

  if (status === OrderStatus.CONFIRMED && role !== UserRole.ADMIN) {
    throw new ApiError(403, "Sales users cannot cancel confirmed orders");
  }
}
