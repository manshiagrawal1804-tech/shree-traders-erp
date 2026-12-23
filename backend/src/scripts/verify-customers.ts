import type { Server } from "node:http";
import { config as loadEnv } from "dotenv";
import { createApp } from "../app.js";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { Customer } from "../models/customer.model.js";
import { seedDatabase } from "./seed.js";

loadEnv();

interface ApiBody {
  success: boolean;
  message: string;
  data?: {
    token?: string;
    _id?: string;
    name?: string;
    phone?: string;
    state?: string;
    gstin?: string;
    customers?: Array<{ _id: string; name: string; phone: string }>;
    pagination?: { page: number; limit: number; total: number; totalPages: number };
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

function listen(app: ReturnType<typeof createApp>): Promise<{ server: Server; url: string }> {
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

const created = {
  name: "Bhopal Test Stores",
  phone: "9123456780",
  email: "bhopal.test@example.com",
  billingAddress: "21 New Market, Bhopal",
  state: "Madhya Pradesh",
  gstin: "23FGHIJ1234K1Z9",
};

async function main(): Promise<void> {
  await connectDatabase();
  await seedDatabase();
  await Customer.deleteOne({ gstin: created.gstin });
  await Customer.syncIndexes();

  const app = createApp();
  const api = await listen(app);
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "";
  const salesEmail = process.env.SEED_SALES_EMAIL ?? "";
  const salesPassword = process.env.SEED_SALES_PASSWORD ?? "";

  const adminLogin = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  const salesLogin = await request(api.url, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: salesEmail, password: salesPassword }),
  });
  const adminToken = adminLogin.body.data?.token;
  const salesToken = salesLogin.body.data?.token;
  assert(adminLogin.status === 200 && adminToken, "admin login failed");
  assert(salesLogin.status === 200 && salesToken, "sales login failed");

  const auth = (token: string): Record<string, string> => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  });

  const noToken = await request(api.url, "/api/customers");
  assert(noToken.status === 401, `list without token expected 401, got ${noToken.status}`);

  const invalidGstin = await request(api.url, "/api/customers", {
    method: "POST",
    headers: auth(salesToken),
    body: JSON.stringify({ ...created, gstin: "27FGHIJ1234K1Z9" }),
  });
  assert(invalidGstin.status === 400, `state mismatch expected 400, got ${invalidGstin.status}`);

  const createdResponse = await request(api.url, "/api/customers", {
    method: "POST",
    headers: auth(salesToken),
    body: JSON.stringify(created),
  });
  assert(createdResponse.status === 201, `create expected 201, got ${createdResponse.status} ${createdResponse.body.message}`);
  const customerId = createdResponse.body.data?._id;
  assert(customerId, "created customer id missing");

  const duplicate = await request(api.url, "/api/customers", {
    method: "POST",
    headers: auth(adminToken),
    body: JSON.stringify({ ...created, phone: "9123456781", email: "other@example.com" }),
  });
  assert(duplicate.status === 409, `duplicate gstin expected 409, got ${duplicate.status}`);

  const list = await request(api.url, "/api/customers?search=Bhopal&page=1&limit=5", {
    headers: auth(salesToken),
  });
  assert(list.status === 200, `search expected 200, got ${list.status}`);
  assert(list.body.data?.customers?.some((customer) => customer._id === customerId), "search missed created customer");
  assert(list.body.data?.pagination?.limit === 5, "pagination limit mismatch");

  const phoneSearch = await request(api.url, "/api/customers?search=9123456780", {
    headers: auth(adminToken),
  });
  assert(phoneSearch.body.data?.customers?.length === 1, "phone search mismatch");

  const one = await request(api.url, `/api/customers/${customerId}`, { headers: auth(salesToken) });
  assert(one.status === 200 && one.body.data?.gstin === created.gstin, "get by id failed");

  const missing = await request(api.url, "/api/customers/507f1f77bcf86cd799439011", {
    headers: auth(salesToken),
  });
  assert(missing.status === 404, `missing customer expected 404, got ${missing.status}`);

  const badId = await request(api.url, "/api/customers/not-an-id", { headers: auth(salesToken) });
  assert(badId.status === 400, `bad id expected 400, got ${badId.status}`);

  const updated = await request(api.url, `/api/customers/${customerId}`, {
    method: "PUT",
    headers: auth(salesToken),
    body: JSON.stringify({ name: "Bhopal Updated Stores" }),
  });
  assert(updated.status === 200 && updated.body.data?.name === "Bhopal Updated Stores", "update failed");

  const salesDelete = await request(api.url, `/api/customers/${customerId}`, {
    method: "DELETE",
    headers: auth(salesToken),
  });
  assert(salesDelete.status === 403, `sales delete expected 403, got ${salesDelete.status}`);

  const adminDelete = await request(api.url, `/api/customers/${customerId}`, {
    method: "DELETE",
    headers: auth(adminToken),
  });
  assert(adminDelete.status === 200, `admin delete expected 200, got ${adminDelete.status}`);

  const afterDelete = await request(api.url, `/api/customers/${customerId}`, { headers: auth(adminToken) });
  assert(afterDelete.status === 404, `deleted customer expected 404, got ${afterDelete.status}`);

  console.log("Customer checks passed");
  await close(api.server);
  await disconnectDatabase();
}

main().catch(async (error: unknown) => {
  console.error(error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
