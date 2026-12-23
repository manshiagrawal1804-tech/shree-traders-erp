
import { useCallback, useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Users,
  RefreshCw,
} from "lucide-react";
import { apiClient } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Customer {
  _id: string;
  name: string;
  phone: string;
  email: string;
  billingAddress: string;
  state: string;
  gstin: string;
}

interface CustomerForm {
  name: string;
  phone: string;
  email: string;
  billingAddress: string;
  state: string;
  gstin: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface CustomerListData {
  customers: Customer[];
  pagination: Pagination;
}

const INDIAN_STATES = [
  "Jammu and Kashmir",
  "Himachal Pradesh",
  "Punjab",
  "Chandigarh",
  "Uttarakhand",
  "Haryana",
  "Delhi",
  "Rajasthan",
  "Uttar Pradesh",
  "Bihar",
  "Sikkim",
  "Arunachal Pradesh",
  "Nagaland",
  "Manipur",
  "Mizoram",
  "Tripura",
  "Meghalaya",
  "Assam",
  "West Bengal",
  "Jharkhand",
  "Odisha",
  "Chhattisgarh",
  "Madhya Pradesh",
  "Gujarat",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Maharashtra",
  "Karnataka",
  "Goa",
  "Lakshadweep",
  "Kerala",
  "Tamil Nadu",
  "Puducherry",
  "Andaman and Nicobar Islands",
  "Telangana",
  "Andhra Pradesh",
  "Ladakh",
];

const EMPTY_FORM: CustomerForm = {
  name: "",
  phone: "",
  email: "",
  billingAddress: "",
  state: "",
  gstin: "",
};

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? "Something went wrong.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function CustomersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);

  const loadCustomers = useCallback(async () => {
    setLoading(true);

    try {
      const response = await apiClient.get<{
        success: true;
        data: CustomerListData;
      }>("/customers", {
        params: {
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });

      setCustomers(response.data.data.customers);
      setPagination(response.data.data.pagination);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCustomers();
    }, search ? 350 : 0);

    return () => window.clearTimeout(timer);
  }, [loadCustomers, search]);

  function openCreateModal() {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(customer: Customer) {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      billingAddress: customer.billingAddress,
      state: customer.state,
      gstin: customer.gstin,
    });
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
  }

  function updateField(field: keyof CustomerForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: field === "gstin" ? value.toUpperCase() : value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim().toLowerCase(),
      billingAddress: form.billingAddress.trim(),
      state: form.state,
      gstin: form.gstin.trim().toUpperCase(),
    };

    try {
      if (editingCustomer) {
        await apiClient.put(`/customers/${editingCustomer._id}`, payload);
        toast.success("Customer updated successfully");
      } else {
        await apiClient.post("/customers", payload);
        toast.success("Customer created successfully");
      }

      setModalOpen(false);
      setEditingCustomer(null);
      setForm(EMPTY_FORM);

      if (!editingCustomer && page !== 1) {
        setPage(1);
      } else {
        await loadCustomers();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer: Customer) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${customer.name}?`,
    );

    if (!confirmed) return;

    try {
      await apiClient.delete(`/customers/${customer._id}`);
      toast.success("Customer deleted successfully");

      if (customers.length === 1 && page > 1) {
        setPage((previous) => previous - 1);
      } else {
        await loadCustomers();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Customer Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your business customers and billing details.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <Plus size={17} />
          Add Customer
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative w-full max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by customer name or phone..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <button
            onClick={() => void loadCustomers()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="py-20 text-center">
            <Users className="mx-auto mb-3 text-slate-300" size={38} />
            <p className="font-medium text-slate-700">No customers found</p>
            <p className="mt-1 text-sm text-slate-400">
              Try another search or add a new customer.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Phone</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">State</th>
                  <th className="px-5 py-3 font-semibold">GSTIN</th>
                  <th className="px-5 py-3 font-semibold">Billing Address</th>
                  <th className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {customers.map((customer) => (
                  <tr key={customer._id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-800">
                      {customer.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {customer.phone}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {customer.email}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {customer.state}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-600">
                      {customer.gstin}
                    </td>
                    <td className="max-w-48 truncate px-5 py-4 text-slate-600">
                      {customer.billingAddress}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(customer)}
                          title="Edit customer"
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Pencil size={16} />
                        </button>

                        {isAdmin && (
                          <button
                            onClick={() => void handleDelete(customer)}
                            title="Delete customer"
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
          <p className="text-sm text-slate-500">
            Showing {customers.length ? (page - 1) * 10 + 1 : 0}–
            {(page - 1) * 10 + customers.length} of {pagination.total} customers
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((previous) => previous - 1)}
              className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="px-2 text-sm text-slate-600">
              Page {pagination.totalPages ? page : 0} of {pagination.totalPages}
            </span>

            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((previous) => previous + 1)}
              className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingCustomer ? "Edit Customer" : "Add New Customer"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter the customer's billing information.
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Customer Name *
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    className={inputClass}
                    placeholder="Enter customer name"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Phone Number *
                  <input
                    required
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    className={inputClass}
                    placeholder="10-digit mobile number"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Email Address *
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    className={inputClass}
                    placeholder="customer@example.com"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  State *
                  <select
                    required
                    value={form.state}
                    onChange={(e) => updateField("state", e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  GSTIN *
                  <input
                    required
                    maxLength={15}
                    minLength={15}
                    value={form.gstin}
                    onChange={(e) => updateField("gstin", e.target.value)}
                    className={inputClass}
                    placeholder="15-character GSTIN"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Billing Address *
                  <textarea
                    required
                    minLength={5}
                    maxLength={300}
                    rows={3}
                    value={form.billingAddress}
                    onChange={(e) => updateField("billingAddress", e.target.value)}
                    className={inputClass}
                    placeholder="Enter complete billing address"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingCustomer
                      ? "Update Customer"
                      : "Create Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
