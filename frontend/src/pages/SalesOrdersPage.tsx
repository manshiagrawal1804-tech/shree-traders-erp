
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Eye,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiClient } from "../api/client";
import { useAuth } from "../context/AuthContext";

type OrderStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "INVOICED"
  | "CANCELLED";

type ProductUnit = "Pcs" | "Kg" | "Box";

interface Customer {
  _id: string;
  name: string;
  phone: string;
  email: string;
  state: string;
}

interface Product {
  _id: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  sellingPrice: number;
  gstRate: number;
  currentStock: number;
}

interface OrderItem {
  product: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  price: number;
  gstRate: number;
  quantity: number;
  rate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

interface SalesOrder {
  _id: string;
  orderNumber: string;
  customer: Customer | string;
  customerState: string;
  sellerState: string;
  items: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
  status: OrderStatus;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface DraftItem {
  productId: string;
  quantity: string;
}

const emptyItem: DraftItem = {
  productId: "",
  quantity: "1",
};

const statuses: OrderStatus[] = [
  "DRAFT",
  "CONFIRMED",
  "INVOICED",
  "CANCELLED",
];

function getErrorMessage(error: unknown): string {
  const message = (
    error as {
      response?: { data?: { message?: string } };
    }
  )?.response?.data?.message;

  return message || "Something went wrong. Please try again.";
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function getCustomerName(customer: Customer | string): string {
  return typeof customer === "string"
    ? customer
    : customer?.name || "Unknown customer";
}

function statusClass(status: OrderStatus): string {
  const styles: Record<OrderStatus, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    CONFIRMED: "bg-blue-100 text-blue-700",
    INVOICED: "bg-green-100 text-green-700",
    CANCELLED: "bg-red-100 text-red-700",
  };

  return styles[status];
}

export function SalesOrdersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([
    { ...emptyItem },
  ]);
  const [saving, setSaving] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);

      const response = await apiClient.get("/sales-orders", {
        params: {
          page: pagination.page,
          limit: pagination.limit,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      });

      const result = response.data.data;

      setOrders(result.orders);
      setPagination(result.pagination);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search, statusFilter]);

  const fetchFormData = useCallback(async () => {
    try {
      const [customerResponse, productResponse] = await Promise.all([
        apiClient.get("/customers", {
          params: { page: 1, limit: 100 },
        }),
        apiClient.get("/products", {
          params: { page: 1, limit: 100 },
        }),
      ]);

      setCustomers(customerResponse.data.data.customers);
      setProducts(productResponse.data.data.products);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    void fetchFormData();
  }, [fetchFormData]);

  function openCreateModal() {
    setEditingOrder(null);
    setCustomerId("");
    setDraftItems([{ ...emptyItem }]);
    setModalOpen(true);
  }

  function openEditModal(order: SalesOrder) {
    if (order.status !== "DRAFT") {
      toast.error("Only draft orders can be edited.");
      return;
    }

    setEditingOrder(order);

    const selectedCustomer =
      typeof order.customer === "string"
        ? order.customer
        : order.customer._id;

    setCustomerId(selectedCustomer);

    setDraftItems(
      order.items.map((item) => ({
        productId: item.product,
        quantity: String(item.quantity),
      })),
    );

    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingOrder(null);
    setCustomerId("");
    setDraftItems([{ ...emptyItem }]);
  }

  function updateItem(
    index: number,
    field: keyof DraftItem,
    value: string,
  ) {
    setDraftItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item,
      ),
    );
  }

  function addItem() {
    setDraftItems((previous) => [
      ...previous,
      { ...emptyItem },
    ]);
  }

  function removeItem(index: number) {
    setDraftItems((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!customerId) {
      toast.error("Please select a customer.");
      return;
    }

    if (draftItems.length === 0) {
      toast.error("Add at least one product.");
      return;
    }

    const items = draftItems.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
    }));

    if (
      items.some(
        (item) =>
          !item.productId ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0,
      )
    ) {
      toast.error("Select a product and enter a valid quantity for every item.");
      return;
    }

    const productIds = items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      toast.error("Duplicate products are not allowed.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        customerId,
        items,
      };

      if (editingOrder) {
        await apiClient.put(
          `/sales-orders/${editingOrder._id}`,
          payload,
        );

        toast.success("Draft order updated successfully.");
      } else {
        await apiClient.post("/sales-orders", payload);
        toast.success("Draft order created successfully.");
      }

      setModalOpen(false);
      setEditingOrder(null);
      setCustomerId("");
      setDraftItems([{ ...emptyItem }]);
      setPagination((previous) => ({ ...previous, page: 1 }));

      if (pagination.page === 1) {
        await fetchOrders();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function viewOrder(orderId: string) {
    try {
      setDetailLoading(true);
      setSelectedOrder(null);

      const response = await apiClient.get(
        `/sales-orders/${orderId}`,
      );

      setSelectedOrder(response.data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleConfirm(order: SalesOrder) {
    const confirmed = window.confirm(
      `Confirm order ${order.orderNumber}? Stock will be deducted.`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(order._id);

      await apiClient.post(
        `/sales-orders/${order._id}/confirm`,
      );

      toast.success("Order confirmed successfully.");
      await fetchOrders();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCancel(order: SalesOrder) {
    const message =
      order.status === "CONFIRMED"
        ? `Cancel ${order.orderNumber}? Stock will be restored.`
        : `Cancel draft order ${order.orderNumber}?`;

    if (!window.confirm(message)) return;

    try {
      setActionLoading(order._id);

      await apiClient.post(
        `/sales-orders/${order._id}/cancel`,
      );

      toast.success("Order cancelled successfully.");

      if (selectedOrder?._id === order._id) {
        setSelectedOrder(null);
      }

      await fetchOrders();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  }

  function calculatePreview() {
    const customer = customers.find(
      (item) => item._id === customerId,
    );

    const intraState = customer?.state === "Madhya Pradesh";

    let subtotal = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    for (const item of draftItems) {
      const product = products.find(
        (entry) => entry._id === item.productId,
      );

      const quantity = Number(item.quantity);

      if (!product || !Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }

      const taxable = Math.round(
        product.sellingPrice * 100 * quantity,
      );

      const totalTax = Math.round(
        (taxable * product.gstRate) / 100,
      );

      subtotal += taxable;

      if (intraState) {
        const half = Math.floor(totalTax / 2);
        cgst += half;
        sgst += totalTax - half;
      } else {
        igst += totalTax;
      }
    }

    return {
      subtotal: subtotal / 100,
      cgst: cgst / 100,
      sgst: sgst / 100,
      igst: igst / 100,
      total: (subtotal + cgst + sgst + igst) / 100,
    };
  }

  const preview = calculatePreview();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Sales Orders
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create orders, manage confirmations and track sales.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={18} />
          Create Sales Order
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {statuses.map((status) => (
          <button
            key={status}
            onClick={() => {
              setStatusFilter(statusFilter === status ? "" : status);
              setPagination((previous) => ({
                ...previous,
                page: 1,
              }));
            }}
            className={`rounded-xl border p-4 text-left transition ${
              statusFilter === status
                ? "border-indigo-500 bg-indigo-50"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <p className="text-xs font-medium text-gray-500">
              {status}
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {statusFilter === status ? pagination.total : "—"}
            </p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-gray-900">
            Order List
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPagination((previous) => ({
                    ...previous,
                    page: 1,
                  }));
                }}
                placeholder="Search order number..."
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPagination((previous) => ({
                  ...previous,
                  page: 1,
                }));
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3">Order Number</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Items</th>
                <th className="px-5 py-3">Grand Total</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <Loader2
                      className="mx-auto animate-spin text-indigo-600"
                      size={24}
                    />
                    <p className="mt-2 text-gray-500">
                      Loading orders...
                    </p>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <AlertCircle
                      className="mx-auto text-gray-300"
                      size={32}
                    />
                    <p className="mt-2 font-medium text-gray-700">
                      No sales orders found
                    </p>
                    <p className="mt-1 text-gray-500">
                      Create an order or change your filters.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-semibold text-indigo-700">
                      {order.orderNumber}
                    </td>

                    <td className="px-5 py-4 text-gray-800">
                      {getCustomerName(order.customer)}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {new Date(order.createdAt).toLocaleDateString("en-IN")}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {order.items.length}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {formatPrice(order.grandTotal)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.status)}`}
                      >
                        {order.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => void viewOrder(order._id)}
                          title="View order"
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <Eye size={17} />
                        </button>

                        {order.status === "DRAFT" && (
                          <>
                            <button
                              onClick={() => openEditModal(order)}
                              title="Edit draft"
                              className="rounded-lg px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => void handleConfirm(order)}
                              disabled={actionLoading === order._id}
                              title="Confirm order"
                              className="rounded-lg px-2 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                            >
                              Confirm
                            </button>
                          </>
                        )}

                        {(order.status === "DRAFT" ||
                          (isAdmin && order.status === "CONFIRMED")) && (
                          <button
                            onClick={() => void handleCancel(order)}
                            disabled={actionLoading === order._id}
                            title="Cancel order"
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {actionLoading === order._id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <X size={17} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row">
          <p className="text-sm text-gray-500">
            Showing {orders.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
            {" "}to{" "}
            {(pagination.page - 1) * pagination.limit + orders.length}
            {" "}of {pagination.total} orders
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1 || loading}
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: previous.page - 1,
                }))
              }
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
            >
              Previous
            </button>

            <span className="px-2 text-sm text-gray-600">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>

            <button
              disabled={
                pagination.page >= pagination.totalPages || loading
              }
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: previous.page + 1,
                }))
              }
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Order Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingOrder ? "Edit Draft Order" : "Create Sales Order"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Prices and GST are calculated by the server.
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Select Customer *
                </label>

                <select
                  required
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">Choose a customer</option>
                  {customers.map((customer) => (
                    <option key={customer._id} value={customer._id}>
                      {customer.name} — {customer.state}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">
                    Order Items
                  </h3>

                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    <Plus size={16} />
                    Add Product
                  </button>
                </div>

                <div className="space-y-3">
                  {draftItems.map((item, index) => {
                    const product = products.find(
                      (entry) => entry._id === item.productId,
                    );

                    return (
                      <div
                        key={index}
                        className="grid grid-cols-1 items-end gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-[1fr_120px_100px_40px]"
                      >
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Product *
                          </label>

                          <select
                            required
                            value={item.productId}
                            onChange={(event) =>
                              updateItem(index, "productId", event.target.value)
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                          >
                            <option value="">Select product</option>
                            {products.map((entry) => (
                              <option
                                key={entry._id}
                                value={entry._id}
                              >
                                {entry.name} ({entry.sku})
                              </option>
                            ))}
                          </select>

                          {product && (
                            <p className="mt-1 text-xs text-gray-500">
                              {formatPrice(product.sellingPrice)} / {product.unit}
                              {" · "}GST {product.gstRate}%
                              {" · "}Available: {product.currentStock}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Quantity *
                          </label>
                          <input
                            required
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={item.quantity}
                            onChange={(event) =>
                              updateItem(index, "quantity", event.target.value)
                            }
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Line Preview
                          </label>
                          <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm font-medium text-gray-800">
                            {product &&
                            Number(item.quantity) > 0
                              ? formatPrice(
                                  product.sellingPrice * Number(item.quantity),
                                )
                              : "—"}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={draftItems.length === 1}
                          onClick={() => removeItem(index)}
                          title="Remove item"
                          className="mb-0.5 rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-gray-50 p-4">
                <h3 className="mb-3 font-semibold text-gray-900">
                  Estimated Order Summary
                </h3>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(preview.subtotal)}</span>
                  </div>

                  {customers.find((item) => item._id === customerId)?.state ===
                  "Madhya Pradesh" ? (
                    <>
                      <div className="flex justify-between text-gray-600">
                        <span>CGST</span>
                        <span>{formatPrice(preview.cgst)}</span>
                      </div>
                      <div className="flex justify-between text-gray-600">
                        <span>SGST</span>
                        <span>{formatPrice(preview.sgst)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-gray-600">
                      <span>IGST</span>
                      <span>{formatPrice(preview.igst)}</span>
                    </div>
                  )}

                  <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold text-gray-900">
                    <span>Grand Total</span>
                    <span>{formatPrice(preview.total)}</span>
                  </div>
                </div>

                <p className="mt-3 text-xs text-gray-500">
                  This is a preview. Final prices and taxes are calculated
                  and validated by the backend.
                </p>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {editingOrder ? "Update Draft" : "Create Draft Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {(selectedOrder || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Sales Order Details
              </h2>

              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {detailLoading || !selectedOrder ? (
              <div className="p-12 text-center">
                <Loader2
                  size={28}
                  className="mx-auto animate-spin text-indigo-600"
                />
                <p className="mt-2 text-sm text-gray-500">
                  Loading order details...
                </p>
              </div>
            ) : (
              <div className="space-y-5 p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row">
                  <div>
                    <p className="text-sm text-gray-500">Order Number</p>
                    <p className="text-xl font-bold text-indigo-700">
                      {selectedOrder.orderNumber}
                    </p>
                  </div>

                  <div>
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass(selectedOrder.status)}`}
                    >
                      {selectedOrder.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">Customer</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {getCustomerName(selectedOrder.customer)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Customer State</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {selectedOrder.customerState}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Seller State</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {selectedOrder.sellerState}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Created Date</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {new Date(selectedOrder.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Order Items
                  </h3>

                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-4 py-3">Product</th>
                          <th className="px-4 py-3">Qty</th>
                          <th className="px-4 py-3">Rate</th>
                          <th className="px-4 py-3">GST</th>
                          <th className="px-4 py-3">Taxable</th>
                          <th className="px-4 py-3">Total</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {selectedOrder.items.map((item, index) => (
                          <tr key={`${item.product}-${index}`}>
                            <td className="px-4 py-3">
                              <p className="font-medium text-gray-900">
                                {item.name}
                              </p>
                              <p className="text-xs text-gray-500">
                                {item.sku}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="px-4 py-3">
                              {formatPrice(item.rate)}
                            </td>
                            <td className="px-4 py-3">
                              {item.gstRate}%
                            </td>
                            <td className="px-4 py-3">
                              {formatPrice(item.taxableAmount)}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {formatPrice(item.lineTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="ml-auto max-w-sm space-y-2 rounded-lg bg-gray-50 p-4 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(selectedOrder.subtotal)}</span>
                  </div>

                  {selectedOrder.cgst > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>CGST</span>
                      <span>{formatPrice(selectedOrder.cgst)}</span>
                    </div>
                  )}

                  {selectedOrder.sgst > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>SGST</span>
                      <span>{formatPrice(selectedOrder.sgst)}</span>
                    </div>
                  )}

                  {selectedOrder.igst > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>IGST</span>
                      <span>{formatPrice(selectedOrder.igst)}</span>
                    </div>
                  )}

                  <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold text-gray-900">
                    <span>Grand Total</span>
                    <span>{formatPrice(selectedOrder.grandTotal)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
                  {selectedOrder.status === "DRAFT" && (
                    <>
                      <button
                        onClick={() => {
                          const order = selectedOrder;
                          setSelectedOrder(null);
                          openEditModal(order);
                        }}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Edit Draft
                      </button>

                      <button
                        onClick={() => void handleConfirm(selectedOrder)}
                        disabled={actionLoading === selectedOrder._id}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        Confirm Order
                      </button>
                    </>
                  )}

                  {(selectedOrder.status === "DRAFT" ||
                    (isAdmin && selectedOrder.status === "CONFIRMED")) && (
                    <button
                      onClick={() => void handleCancel(selectedOrder)}
                      disabled={actionLoading === selectedOrder._id}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
