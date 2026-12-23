import express from "express";
import type { Server } from "node:http";
import { config as loadEnv } from "dotenv";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { createApp } from "../app.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import {
  assertCanCancelOrder,
  assertCanDeleteCustomer,
  assertCanDeleteProduct,
} from "../middleware/authorize.js";
import { seedDatabase } from "./seed.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { OrderStatus } from "../types/enums.js";

loadEnv();

interface ApiBody {
  success: boolean;
  message: string;
  data?: {
    token?: string;
    user?: { role?: string; email?: string };
  };
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function request(
  baseUrl: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: ApiBody }> {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body = (await response.json()) as ApiBody;
  return { status: response.status, body };
}

function listen(app: express.Express): Promise<{ server: Server; url: string }> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Could not bind test server");
      }
      resolve({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

const probe = express();
probe.use(express.json());
probe.delete(
  "/customers/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    assertCanDeleteCustomer(req.user!.role);
    sendSuccess(res, { allowed: true }, "Delete customer allowed");
  }),
);
probe.delete(
  "/products/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    assertCanDeleteProduct(req.user!.role);
    sendSuccess(res, { allowed: true }, "Delete product allowed");
  }),
);
probe.post(
  "/orders/:id/cancel",
  authenticate,
  asyncHandler(async (req, res) => {
    const status = req.body.status as OrderStatus;
    assertCanCancelOrder(req.user!.role, status);
    sendSuccess(res, { allowed: true }, "Cancel order allowed");
  }),
);
probe.use(errorHandler);

async function main(): Promise<void> {
  await connectDatabase();
  await seedDatabase();

  const app = createApp();
  const api = await listen(app);
  const roles = await listen(probe);

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "";
  const salesEmail = process.env.SEED_SALES_EMAIL ?? "";
  const salesPassword = process.env.SEED_SALES_PASSWORD ?? "";

  const badLogin = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: "wrong-password" }),
  });
  assert(badLogin.status === 401, `invalid credentials expected 401, got ${badLogin.status}`);

  const badBody = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "not-an-email", password: "" }),
  });
  assert(badBody.status === 400, `invalid body expected 400, got ${badBody.status}`);

  const adminLogin = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  assert(adminLogin.status === 200, `admin login expected 200, got ${adminLogin.status} ${adminLogin.body.message}`);
  const adminToken = adminLogin.body.data?.token;
  assert(adminToken, "admin token missing");
  assert(adminLogin.body.data?.user?.role === "ADMIN", "admin role mismatch");

  const salesLogin = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: salesEmail, password: salesPassword }),
  });
  assert(salesLogin.status === 200, `sales login expected 200, got ${salesLogin.status}`);
  const salesToken = salesLogin.body.data?.token;
  assert(salesToken, "sales token missing");

  const noToken = await request(api.url, "/api/auth/me");
  assert(noToken.status === 401, `missing token expected 401, got ${noToken.status}`);

  const badToken = await request(api.url, "/api/auth/me", {
    headers: { Authorization: "Bearer not-a-jwt" },
  });
  assert(badToken.status === 401, `bad token expected 401, got ${badToken.status}`);

  const me = await request(api.url, "/api/auth/me", {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(me.status === 200, `me expected 200, got ${me.status}`);
  assert(me.body.data?.user === undefined, "me payload shape");
  assert((me.body.data as { email?: string } | undefined)?.email === adminEmail.toLowerCase(), "me email mismatch");

  const salesDeleteCustomer = await request(roles.url, "/customers/1", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${salesToken}` },
  });
  assert(salesDeleteCustomer.status === 403, `sales delete customer expected 403, got ${salesDeleteCustomer.status}`);

  const salesDeleteProduct = await request(roles.url, "/products/1", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${salesToken}` },
  });
  assert(salesDeleteProduct.status === 403, `sales delete product expected 403, got ${salesDeleteProduct.status}`);

  const salesCancel = await request(roles.url, "/orders/1/cancel", {
    method: "POST",
    headers: { Authorization: `Bearer ${salesToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status: OrderStatus.CONFIRMED }),
  });
  assert(salesCancel.status === 403, `sales cancel confirmed expected 403, got ${salesCancel.status}`);

  const adminDeleteCustomer = await request(roles.url, "/customers/1", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(adminDeleteCustomer.status === 200, `admin delete customer expected 200, got ${adminDeleteCustomer.status}`);

  const adminCancel = await request(roles.url, "/orders/1/cancel", {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status: OrderStatus.CONFIRMED }),
  });
  assert(adminCancel.status === 200, `admin cancel confirmed expected 200, got ${adminCancel.status}`);

  const unauthenticatedDelete = await request(roles.url, "/products/1", { method: "DELETE" });
  assert(unauthenticatedDelete.status === 401, `delete without token expected 401, got ${unauthenticatedDelete.status}`);

  console.log("Auth checks passed");
  await close(api.server);
  await close(roles.server);
  await disconnectDatabase();
}

main().catch(async (error: unknown) => {
  console.error(error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
