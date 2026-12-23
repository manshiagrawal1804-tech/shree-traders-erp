
import { OrderStatus, InventoryTransactionType } from "../types/enums.js";
import { SalesOrder } from "../models/salesOrder.model.js";
import { InventoryTransaction } from "../models/inventoryTransaction.model.js";
import { Product } from "../models/product.model.js";

export async function getDashboardSummary() {
  const now = new Date();

  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1,
  );

  const nextMonthStart = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1,
  );

  const [
    monthlySales,
    orderCounts,
    topProducts,
    lowStockProducts,
  ] = await Promise.all([
    SalesOrder.aggregate([
      {
        $match: {
          status: {
            $in: [
              OrderStatus.CONFIRMED,
              OrderStatus.INVOICED,
            ],
          },
          createdAt: {
            $gte: monthStart,
            $lt: nextMonthStart,
          },
        },
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$grandTotal" },
          totalOrders: { $sum: 1 },
        },
      },
    ]),

    SalesOrder.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),

    InventoryTransaction.aggregate([
      {
        $match: {
          type: InventoryTransactionType.SALE,
          occurredAt: {
            $gte: monthStart,
            $lt: nextMonthStart,
          },
        },
      },
      {
        $group: {
          _id: "$product",
          totalQuantitySold: { $sum: "$quantityOut" },
        },
      },
      {
        $sort: { totalQuantitySold: -1 },
      },
      { $limit: 5 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          _id: 0,
          productId: "$product._id",
          sku: "$product.sku",
          name: "$product.name",
          unit: "$product.unit",
          totalQuantitySold: 1,
        },
      },
    ]),

    Product.find({
      $expr: {
        $lte: ["$currentStock", "$reorderLevel"],
      },
    })
      .select("sku name unit currentStock reorderLevel")
      .sort({ currentStock: 1 })
      .lean(),
  ]);

  const statusSummary = Object.values(OrderStatus).reduce(
    (result, status) => {
      result[status] = 0;
      return result;
    },
    {} as Record<string, number>,
  );

  for (const item of orderCounts) {
    statusSummary[item._id] = item.count;
  }

  return {
    monthlySales: {
      totalSales: monthlySales[0]?.totalSales ?? 0,
      totalOrders: monthlySales[0]?.totalOrders ?? 0,
    },
    orderCounts: statusSummary,
    topProducts,
    lowStockProducts,
  };
}
