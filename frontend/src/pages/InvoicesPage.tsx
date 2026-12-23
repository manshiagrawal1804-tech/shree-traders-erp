
import { useCallback, useEffect, useState } from "react";
import {
  Eye,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiClient } from "../api/client";

type OrderStatus = "CONFIRMED" | "INVOICED";

interface SalesOrder {
  _id: string;
  orderNumber: string;
  customer: {
    name: string;
    phone?: string;
    email?: string;
    state?: string;
  };
  grandTotal: number;
  status: OrderStatus;
  createdAt: string;
}

interface PartyDetails {
  name: string;
  address: string;
  state: string;
  stateCode: string;
  gstin: string;
  phone?: string;
  email?: string;
}

interface InvoiceItem {
  sku: string;
  name: string;
  unit: string;
  price: number;
  gstRate: number;
  quantity: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

interface Invoice {
  _id: string;
  invoiceNumber: string;
  orderNumber: string;
  seller: PartyDetails;
  buyer: PartyDetails;
  items: InvoiceItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
  amountInWords: string;
  createdAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface OrdersResponse {
  orders: SalesOrder[];
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function InvoicesPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"ALL" | OrderStatus>("ALL");

  const fetchOrders = useCallback(async () => {
    setLoading(true);

    try {
      const [confirmedResponse, invoicedResponse] = await Promise.all([
        apiClient.get<ApiResponse<OrdersResponse>>(
          "/sales-orders",
          { params: { status: "CONFIRMED", limit: 100, page: 1 } },
        ),
        apiClient.get<ApiResponse<OrdersResponse>>(
          "/sales-orders",
          { params: { status: "INVOICED", limit: 100, page: 1 } },
        ),
      ]);

      const confirmed = confirmedResponse.data.data.orders ?? [];
      const invoiced = invoicedResponse.data.data.orders ?? [];

      setOrders([...confirmed, ...invoiced]);
    } catch (error: any) {
      toast.error(
        error.response?.data?.message ?? "Unable to load sales orders",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const generateInvoice = async (order: SalesOrder) => {
    const confirmed = window.confirm(
      `Generate an invoice for ${order.orderNumber}?`,
    );

    if (!confirmed) return;

    setGeneratingId(order._id);

    try {
      const response = await apiClient.post<ApiResponse<Invoice>>(
        `/invoices/from-order/${order._id}`,
      );

      toast.success("Invoice generated successfully");

      setSelectedInvoice(response.data.data);
      await fetchOrders();
    } catch (error: any) {
      toast.error(
        error.response?.data?.message ?? "Invoice generation failed",
      );
    } finally {
      setGeneratingId(null);
    }
  };

  const viewInvoice = async (order: SalesOrder) => {
    setInvoiceLoading(true);
    setSelectedInvoice(null);

    try {
      const response = await apiClient.get<ApiResponse<Invoice>>(
        `/invoices/order/${order._id}`,
      );

      setSelectedInvoice(response.data.data);
    } catch (error: any) {
      toast.error(
        error.response?.data?.message ?? "Unable to load invoice",
      );
    } finally {
      setInvoiceLoading(false);
    }
  };

  const filteredOrders =
    activeFilter === "ALL"
      ? orders
      : orders.filter((order) => order.status === activeFilter);

  const confirmedCount = orders.filter(
    (order) => order.status === "CONFIRMED",
  ).length;

  const invoicedCount = orders.filter(
    (order) => order.status === "INVOICED",
  ).length;

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          .invoice-print,
          .invoice-print * {
            visibility: visible !important;
          }

          .invoice-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 24px !important;
            background: white !important;
            color: black !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Invoice Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Generate, view and print sales invoices.
          </p>
        </div>

        <button
          onClick={() => void fetchOrders()}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Total Orders</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {orders.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Pending Invoices</p>
          <p className="mt-2 text-2xl font-bold text-orange-600">
            {confirmedCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Generated Invoices</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {invoicedCount}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { value: "ALL", label: "All Orders" },
          { value: "CONFIRMED", label: "Pending Invoice" },
          { value: "INVOICED", label: "Invoiced" },
        ].map((filter) => (
          <button
            key={filter.value}
            onClick={() =>
              setActiveFilter(filter.value as typeof activeFilter)
            }
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              activeFilter === filter.value
                ? "bg-blue-600 text-white"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-blue-600" size={28} />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto mb-3 text-gray-300" size={40} />
            <p className="font-medium text-gray-700">No orders found</p>
            <p className="mt-1 text-sm text-gray-500">
              Confirmed sales orders will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-4">Order Number</th>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Order Date</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-semibold text-gray-900">
                      {order.orderNumber}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {order.customer?.name ?? "Unknown"}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {formatDate(order.createdAt)}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {formatCurrency(order.grandTotal)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          order.status === "INVOICED"
                            ? "bg-green-100 text-green-700"
                            : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end">
                        {order.status === "CONFIRMED" ? (
                          <button
                            onClick={() => void generateInvoice(order)}
                            disabled={generatingId === order._id}
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {generatingId === order._id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <FileText size={14} />
                            )}
                            Generate
                          </button>
                        ) : (
                          <button
                            onClick={() => void viewInvoice(order)}
                            className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            <Eye size={14} />
                            View Invoice
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {invoiceLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="rounded-xl bg-white p-6">
            <Loader2 className="mx-auto animate-spin text-blue-600" size={30} />
            <p className="mt-3 text-sm text-gray-600">Loading invoice...</p>
          </div>
        </div>
      )}

      {selectedInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-3 sm:p-6">
          <div className="mx-auto max-w-4xl rounded-xl bg-white shadow-xl">
            <div className="no-print flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <h2 className="text-lg font-bold text-gray-900">
                Invoice Details
              </h2>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Printer size={16} />
                  Print
                </button>

                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="invoice-print space-y-6 p-6 sm:p-10">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-gray-800 pb-6">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {selectedInvoice.seller.name}
                  </h1>
                  <p className="mt-2 max-w-sm text-sm text-gray-600">
                    {selectedInvoice.seller.address}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    State: {selectedInvoice.seller.state} (
                    {selectedInvoice.seller.stateCode})
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    GSTIN: {selectedInvoice.seller.gstin}
                  </p>
                  {selectedInvoice.seller.phone && (
                    <p className="mt-1 text-sm text-gray-600">
                      Phone: {selectedInvoice.seller.phone}
                    </p>
                  )}
                  {selectedInvoice.seller.email && (
                    <p className="mt-1 text-sm text-gray-600">
                      Email: {selectedInvoice.seller.email}
                    </p>
                  )}
                </div>

                <div className="text-left sm:text-right">
                  <h2 className="text-3xl font-bold tracking-wide text-gray-900">
                    TAX INVOICE
                  </h2>
                  <p className="mt-3 text-sm text-gray-600">
                    Invoice No:{" "}
                    <strong>{selectedInvoice.invoiceNumber}</strong>
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Invoice Date:{" "}
                    <strong>{formatDate(selectedInvoice.createdAt)}</strong>
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Order No:{" "}
                    <strong>{selectedInvoice.orderNumber}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">
                    Bill To
                  </h3>
                  <p className="font-semibold text-gray-900">
                    {selectedInvoice.buyer.name}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    {selectedInvoice.buyer.address}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    State: {selectedInvoice.buyer.state} (
                    {selectedInvoice.buyer.stateCode})
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    GSTIN: {selectedInvoice.buyer.gstin}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Phone: {selectedInvoice.buyer.phone}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Email: {selectedInvoice.buyer.email}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-y-2 border-gray-800 bg-gray-50">
                      <th className="px-2 py-3">#</th>
                      <th className="px-2 py-3">Product</th>
                      <th className="px-2 py-3">SKU</th>
                      <th className="px-2 py-3 text-right">Qty</th>
                      <th className="px-2 py-3 text-right">Price</th>
                      <th className="px-2 py-3 text-right">GST</th>
                      <th className="px-2 py-3 text-right">Taxable</th>
                      <th className="px-2 py-3 text-right">Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedInvoice.items.map((item, index) => (
                      <tr
                        key={`${item.sku}-${index}`}
                        className="border-b border-gray-200"
                      >
                        <td className="px-2 py-3">{index + 1}</td>
                        <td className="px-2 py-3 font-medium">{item.name}</td>
                        <td className="px-2 py-3">{item.sku}</td>
                        <td className="px-2 py-3 text-right">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-2 py-3 text-right">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="px-2 py-3 text-right">
                          {item.gstRate}%
                        </td>
                        <td className="px-2 py-3 text-right">
                          {formatCurrency(item.taxableAmount)}
                        </td>
                        <td className="px-2 py-3 text-right font-medium">
                          {formatCurrency(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-full max-w-sm space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal</span>
                    <span>{formatCurrency(selectedInvoice.subtotal)}</span>
                  </div>

                  {selectedInvoice.cgst > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">CGST</span>
                      <span>{formatCurrency(selectedInvoice.cgst)}</span>
                    </div>
                  )}

                  {selectedInvoice.sgst > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">SGST</span>
                      <span>{formatCurrency(selectedInvoice.sgst)}</span>
                    </div>
                  )}

                  {selectedInvoice.igst > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">IGST</span>
                      <span>{formatCurrency(selectedInvoice.igst)}</span>
                    </div>
                  )}

                  <div className="flex justify-between border-t-2 border-gray-800 pt-3 text-base font-bold">
                    <span>Grand Total</span>
                    <span>{formatCurrency(selectedInvoice.grandTotal)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-gray-200 p-4">
                <p className="text-xs font-bold uppercase text-gray-500">
                  Amount in Words
                </p>
                <p className="mt-2 text-sm font-medium text-gray-800">
                  {selectedInvoice.amountInWords}
                </p>
              </div>

              <div className="border-t border-gray-300 pt-5 text-center text-xs text-gray-500">
                <p>Thank you for your business.</p>
                <p className="mt-1">
                  This is a computer-generated invoice.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
