
import { useEffect, useState } from "react";
import axios from "axios";
import {
  IndianRupee,
  ShoppingCart,
  ClipboardList,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "../api/client";

interface DashboardData {
  monthlySales: {
    totalSales: number;
    totalOrders: number;
  };
  orderCounts: Record<string, number>;
  topProducts: {
    productId: string;
    sku: string;
    name: string;
    unit: string;
    totalQuantitySold: number;
  }[];
  lowStockProducts: {
    _id: string;
    sku: string;
    name: string;
    unit: string;
    currentStock: number;
    reorderLevel: number;
  }[];
}

const currency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

function StatCard({
  title,
  value,
  icon: Icon,
  description,
}: {
  title: string;
  value: string;
  icon: typeof IndianRupee;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const response = await apiClient.get<{
        success: true;
        data: DashboardData;
      }>("/dashboard");

      setData(response.data.data);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message ?? "Unable to load dashboard."
          : "Unable to load dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading dashboard...</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        <p>{error || "Dashboard data is unavailable."}</p>
        <button onClick={() => void loadDashboard()} className="mt-3 inline-flex items-center gap-2 font-semibold">
          <RefreshCw size={15} /> Try again
        </button>
      </div>
    );
  }

  const totalOrders = Object.values(data.orderCounts).reduce(
    (sum, count) => sum + count,
    0,
  );

  const orderChartData = Object.entries(data.orderCounts).map(([status, count]) => ({
    status,
    orders: count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of your business performance.
          </p>
        </div>
        <button
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Monthly Sales"
          value={currency(data.monthlySales.totalSales)}
          icon={IndianRupee}
          description="Confirmed and invoiced orders this month"
        />
        <StatCard
          title="Monthly Orders"
          value={String(data.monthlySales.totalOrders)}
          icon={ShoppingCart}
          description="Orders counted in monthly sales"
        />
        <StatCard
          title="All Orders"
          value={String(totalOrders)}
          icon={ClipboardList}
          description="Orders across all statuses"
        />
        <StatCard
          title="Low Stock Products"
          value={String(data.lowStockProducts.length)}
          icon={AlertTriangle}
          description="Products at or below reorder level"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">Orders by Status</h2>
          <p className="mt-1 text-xs text-slate-500">Overall order distribution</p>
          <div className="mt-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={orderChartData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="orders" fill="#0f766e" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">Top Selling Products</h2>
          <p className="mt-1 text-xs text-slate-500">Based on sales recorded this month</p>
          {data.topProducts.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No sales recorded this month.</p>
          ) : (
            <div className="mt-5 space-y-4">
              {data.topProducts.map((product, index) => (
                <div key={product.productId}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <span className="mr-2 text-xs text-slate-400">#{index + 1}</span>
                      <span className="font-medium text-slate-800">{product.name}</span>
                      <span className="ml-2 text-xs text-slate-400">{product.sku}</span>
                    </div>
                    <span className="shrink-0 font-semibold text-slate-700">
                      {product.totalQuantitySold} {product.unit}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{
                        width: `${
                          data.topProducts[0]?.totalQuantitySold
                            ? Math.max(
                                5,
                                (product.totalQuantitySold /
                                  data.topProducts[0].totalQuantitySold) *
                                  100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-800">Low Stock Alert</h2>
            <p className="mt-1 text-xs text-slate-500">Products requiring stock replenishment</p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
            {data.lowStockProducts.length} items
          </span>
        </div>

        {data.lowStockProducts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">All products are sufficiently stocked.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">SKU</th>
                  <th className="px-5 py-3 font-medium">Current Stock</th>
                  <th className="px-5 py-3 font-medium">Reorder Level</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.lowStockProducts.map((product) => (
                  <tr key={product._id}>
                    <td className="px-5 py-3 font-medium text-slate-800">{product.name}</td>
                    <td className="px-5 py-3 text-slate-500">{product.sku}</td>
                    <td className="px-5 py-3 text-slate-700">{product.currentStock} {product.unit}</td>
                    <td className="px-5 py-3 text-slate-700">{product.reorderLevel} {product.unit}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                        Low stock
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
