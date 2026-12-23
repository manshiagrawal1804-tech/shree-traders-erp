
import { config as loadEnv } from "dotenv";
import { z } from "zod";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { Customer } from "../models/customer.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js";
import { InventoryTransaction } from "../models/inventoryTransaction.model.js";
import type { IndianState } from "../constants/gst.js";
import type { GstRate } from "../constants/gst.js";
import {
  InventoryTransactionType,
  ProductUnit,
  UserRole,
} from "../types/enums.js";

loadEnv();

const seedEnvSchema = z.object({
  SEED_ADMIN_EMAIL: z.string().email(),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SEED_SALES_EMAIL: z.string().email(),
  SEED_SALES_PASSWORD: z.string().min(8),
});

const customers: Array<{
  name: string;
  phone: string;
  email: string;
  billingAddress: string;
  state: IndianState;
  gstin: string;
}> = [
  {
    name: "Indore Retail Mart",
    phone: "9876543210",
    email: "indore.mart@example.com",
    billingAddress: "12 MG Road, Indore",
    state: "Madhya Pradesh",
    gstin: "23AAAAA1111A1Z1",
  },
  {
    name: "Pune Wholesale Hub",
    phone: "9876543211",
    email: "pune.hub@example.com",
    billingAddress: "44 FC Road, Pune",
    state: "Maharashtra",
    gstin: "27BBBBB2222B1Z2",
  },
  {
    name: "Ahmedabad Traders",
    phone: "9876543212",
    email: "ahmedabad.traders@example.com",
    billingAddress: "8 CG Road, Ahmedabad",
    state: "Gujarat",
    gstin: "24CCCCC3333C1Z3",
  },
  {
    name: "Delhi General Store",
    phone: "9876543213",
    email: "delhi.store@example.com",
    billingAddress: "19 Karol Bagh, New Delhi",
    state: "Delhi",
    gstin: "07DDDDD4444D1Z4",
  },
  {
    name: "Jaipur Kirana",
    phone: "9876543214",
    email: "jaipur.kirana@example.com",
    billingAddress: "3 MI Road, Jaipur",
    state: "Rajasthan",
    gstin: "08EEEEE5555E1Z5",
  },
];

const products: Array<{
  sku: string;
  name: string;
  unit: ProductUnit;
  sellingPrice: number;
  gstRate: GstRate;
  openingStock: number;
  reorderLevel: number;
}> = [
  {
    sku: "RICE-25",
    name: "Basmati Rice 25kg",
    unit: ProductUnit.KG,
    sellingPrice: 2200,
    gstRate: 5,
    openingStock: 80,
    reorderLevel: 20,
  },
  {
    sku: "WHEAT-50",
    name: "Wheat Flour 50kg",
    unit: ProductUnit.KG,
    sellingPrice: 1800,
    gstRate: 5,
    openingStock: 40,
    reorderLevel: 15,
  },
  {
    sku: "SUGAR-1",
    name: "Sugar 1kg",
    unit: ProductUnit.KG,
    sellingPrice: 45,
    gstRate: 5,
    openingStock: 200,
    reorderLevel: 50,
  },
  {
    sku: "OIL-15",
    name: "Refined Oil 15L",
    unit: ProductUnit.BOX,
    sellingPrice: 1650,
    gstRate: 5,
    openingStock: 30,
    reorderLevel: 10,
  },
  {
    sku: "SOAP-BOX",
    name: "Bath Soap Box",
    unit: ProductUnit.BOX,
    sellingPrice: 240,
    gstRate: 18,
    openingStock: 12,
    reorderLevel: 20,
  },
  {
    sku: "TEA-500",
    name: "Tea Dust 500g",
    unit: ProductUnit.PCS,
    sellingPrice: 180,
    gstRate: 5,
    openingStock: 100,
    reorderLevel: 25,
  },
  {
    sku: "SALT-1",
    name: "Iodised Salt 1kg",
    unit: ProductUnit.PCS,
    sellingPrice: 22,
    gstRate: 0,
    openingStock: 300,
    reorderLevel: 40,
  },
  {
    sku: "DETERGENT",
    name: "Detergent 1kg",
    unit: ProductUnit.PCS,
    sellingPrice: 95,
    gstRate: 18,
    openingStock: 60,
    reorderLevel: 15,
  },
  {
    sku: "BISCUIT",
    name: "Biscuit Carton",
    unit: ProductUnit.BOX,
    sellingPrice: 480,
    gstRate: 12,
    openingStock: 25,
    reorderLevel: 8,
  },
  {
    sku: "GHEE-1",
    name: "Ghee 1L",
    unit: ProductUnit.PCS,
    sellingPrice: 620,
    gstRate: 12,
    openingStock: 18,
    reorderLevel: 6,
  },
];

async function upsertUser(
  name: string,
  email: string,
  password: string,
  role: UserRole,
): Promise<void> {
  const normalizedEmail = email.toLowerCase();

  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    if (existingUser.role !== role) {
      throw new Error(
        `Existing user ${normalizedEmail} has an unexpected role`,
      );
    }

    console.log(`User already exists: ${normalizedEmail}`);
    return;
  }

  await User.create({
    name,
    email: normalizedEmail,
    password,
    role,
  });

  console.log(`User created: ${normalizedEmail}`);
}

async function seedCustomers(): Promise<void> {
  for (const customer of customers) {
    const existingCustomer = await Customer.findOne({
      email: customer.email,
    });

    if (!existingCustomer) {
      await Customer.create(customer);
    }
  }

  console.log("Customers seeded");
}

async function seedProducts(): Promise<void> {
  for (const product of products) {
    const existingProduct = await Product.findOne({
      sku: product.sku,
    });

    if (!existingProduct) {
      await Product.create({
        ...product,
        currentStock: product.openingStock,
      });
    }
  }

  console.log("Products seeded");
}

async function seedOpeningStockLedger(adminId: string): Promise<void> {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const allProducts = await Product.find().session(session);

      for (const product of allProducts) {
        let openingEntry = await InventoryTransaction.findOne({
          product: product._id,
          type: InventoryTransactionType.OPENING,
        }).session(session);

        if (!openingEntry) {
          const entries = await InventoryTransaction.create(
            [
              {
                product: product._id,
                type: InventoryTransactionType.OPENING,
                quantityIn: product.openingStock,
                quantityOut: 0,
                runningBalance: product.openingStock,
                user: adminId,
              },
            ],
            { session },
          );

          openingEntry = entries[0]!;
        } else {
          openingEntry.quantityIn = product.openingStock;
          openingEntry.quantityOut = 0;
          openingEntry.runningBalance = product.openingStock;

          await openingEntry.save({ session });
        }

        const transactions = await InventoryTransaction.find({
          product: product._id,
        })
          .sort({
            occurredAt: 1,
            createdAt: 1,
            _id: 1,
          })
          .session(session);

        let runningBalance = 0;

        for (const transaction of transactions) {
          runningBalance +=
            transaction.quantityIn - transaction.quantityOut;

          if (runningBalance < 0) {
            throw new Error(
              `Negative inventory balance found for product ${product.sku}`,
            );
          }

          transaction.runningBalance = runningBalance;
          await transaction.save({ session });
        }

        if (Math.abs(runningBalance - product.currentStock) > 0.000001) {
          throw new Error(
            `Stock mismatch for ${product.sku}: ` +
              `Product stock = ${product.currentStock}, ` +
              `Ledger balance = ${runningBalance}`,
          );
        }
      }
    });

    console.log("Opening stock ledger and running balances updated");
  } finally {
    await session.endSession();
  }
}

export async function seedDatabase(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      "Seed credentials are missing. Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_SALES_EMAIL and SEED_SALES_PASSWORD.",
    );
  }

  const seedEnv = parsed.data;

  await upsertUser(
    "Admin",
    seedEnv.SEED_ADMIN_EMAIL,
    seedEnv.SEED_ADMIN_PASSWORD,
    UserRole.ADMIN,
  );

  await upsertUser(
    "Sales User",
    seedEnv.SEED_SALES_EMAIL,
    seedEnv.SEED_SALES_PASSWORD,
    UserRole.SALES,
  );

  const admin = await User.findOne({
    email: seedEnv.SEED_ADMIN_EMAIL.toLowerCase(),
  });

  if (!admin) {
    throw new Error("Admin user not found after seeding");
  }

  await seedCustomers();
  await seedProducts();
  await seedOpeningStockLedger(admin.id);

  console.log("Seed complete");
  console.log(`Admin: ${seedEnv.SEED_ADMIN_EMAIL}`);
  console.log(`Sales: ${seedEnv.SEED_SALES_EMAIL}`);
}

const isDirectRun = process.argv[1]
  ?.replaceAll("\\", "/")
  .endsWith("src/scripts/seed.ts");

if (isDirectRun) {
  try {
    await connectDatabase();
    await seedDatabase();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}
