
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Edit,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiClient } from "../api/client";
import { useAuth } from "../context/AuthContext";

type ProductUnit = "Pcs" | "Kg" | "Box";
type GstRate = 0 | 5 | 12 | 18 | 28;

interface Product {
  _id: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  sellingPrice: number;
  gstRate: GstRate;
  openingStock: number;
  currentStock: number;
  reorderLevel: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ProductForm {
  sku: string;
  name: string;
  unit: ProductUnit;
  sellingPrice: string;
  gstRate: string;
  openingStock: string;
  reorderLevel: string;
}

const initialForm: ProductForm = {
  sku: "",
  name: "",
  unit: "Pcs",
  sellingPrice: "",
  gstRate: "18",
  openingStock: "0",
  reorderLevel: "5",
};

function getErrorMessage(error: unknown): string {
  const message = (
    error as {
      response?: { data?: { message?: string } };
    }
  )?.response?.data?.message;

  return message || "Something went wrong. Please try again.";
}

export function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(initialForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);

      const response = await apiClient.get("/products", {
        params: {
          page: pagination.page,
          limit: pagination.limit,
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });

      const result = response.data.data;

      setProducts(result.products);
      setPagination(result.pagination);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  function openCreateModal() {
    setEditingProduct(null);
    setForm(initialForm);
    setModalOpen(true);
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);

    setForm({
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      sellingPrice: String(product.sellingPrice),
      gstRate: String(product.gstRate),
      openingStock: String(product.openingStock),
      reorderLevel: String(product.reorderLevel),
    });

    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingProduct(null);
    setForm(initialForm);
  }

  function updateField<K extends keyof ProductForm>(
    field: K,
    value: ProductForm[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload = {
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      unit: form.unit,
      sellingPrice: Number(form.sellingPrice),
      gstRate: Number(form.gstRate),
      reorderLevel: Number(form.reorderLevel),
      ...(!editingProduct
        ? { openingStock: Number(form.openingStock) }
        : {}),
    };

    if (
      !payload.sku ||
      !payload.name ||
      form.sellingPrice === "" ||
      form.reorderLevel === "" ||
      (!editingProduct && form.openingStock === "")
    ) {
      toast.error("Please fill in all required fields.");
      return;
    }

    if (
        !Number.isFinite(payload.sellingPrice) ||
        payload.sellingPrice < 0 ||
        !Number.isFinite(payload.reorderLevel) ||
        payload.reorderLevel < 0 ||
        (!editingProduct &&
          (typeof payload.openingStock !== "number" ||
            !Number.isFinite(payload.openingStock) ||
            payload.openingStock < 0))
      ) {
        toast.error("Please enter valid non-negative numbers.");
        return;
      }

    try {
      setSaving(true);

      if (editingProduct) {
        await apiClient.put(`/products/${editingProduct._id}`, payload);
        toast.success("Product updated successfully.");
      } else {
        await apiClient.post("/products", payload);
        toast.success("Product created successfully.");
      }

      setModalOpen(false);
      setEditingProduct(null);
      setForm(initialForm);
      setPagination((previous) => ({ ...previous, page: 1 }));

      if (pagination.page === 1) {
        await fetchProducts();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: Product) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`,
    );

    if (!confirmed) return;

    try {
      setDeletingId(product._id);

      await apiClient.delete(`/products/${product._id}`);

      toast.success("Product deleted successfully.");

      if (products.length === 1 && pagination.page > 1) {
        setPagination((previous) => ({
          ...previous,
          page: previous.page - 1,
        }));
      } else {
        await fetchProducts();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  }

  function formatPrice(value: number) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage products, pricing and inventory levels.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={18} />
          Add Product
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600">
              <Package size={22} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Products</p>
              <p className="text-2xl font-bold text-gray-900">
                {pagination.total}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Products on this page</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {products.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Low Stock on this page</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {
              products.filter(
                (product) => product.currentStock <= product.reorderLevel,
              ).length
            }
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-gray-900">Products</h2>

          <div className="relative w-full sm:max-w-xs">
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
              placeholder="Search by name or SKU..."
              className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">SKU</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">GST</th>
                <th className="px-5 py-3">Unit</th>
                <th className="px-5 py-3">Current Stock</th>
                <th className="px-5 py-3">Reorder Level</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <Loader2
                      className="mx-auto animate-spin text-indigo-600"
                      size={24}
                    />
                    <p className="mt-2 text-gray-500">Loading products...</p>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <Package className="mx-auto text-gray-300" size={32} />
                    <p className="mt-2 font-medium text-gray-700">
                      No products found
                    </p>
                    <p className="mt-1 text-gray-500">
                      Try another search or add a new product.
                    </p>
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const isLowStock =
                    product.currentStock <= product.reorderLevel;

                  return (
                    <tr key={product._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4 font-medium text-gray-900">
                        {product.name}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.sku}
                      </td>

                      <td className="px-5 py-4 text-gray-900">
                        {formatPrice(product.sellingPrice)}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.gstRate}%
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.unit}
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-900">
                        {product.currentStock} {product.unit}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.reorderLevel} {product.unit}
                      </td>

                      <td className="px-5 py-4">
                        {isLowStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                            <AlertTriangle size={13} />
                            Low Stock
                          </span>
                        ) : (
                          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                            In Stock
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(product)}
                            title="Edit product"
                            className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                          >
                            <Edit size={17} />
                          </button>

                          {isAdmin && (
                            <button
                              onClick={() => void handleDelete(product)}
                              disabled={deletingId === product._id}
                              title="Delete product"
                              className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              {deletingId === product._id ? (
                                <Loader2 size={17} className="animate-spin" />
                              ) : (
                                <Trash2 size={17} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row">
          <p className="text-sm text-gray-500">
            Showing {products.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
            {" "}to{" "}
            {(pagination.page - 1) * pagination.limit + products.length}
            {" "}of {pagination.total} products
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
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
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
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter the product details below.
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

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    SKU *
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={40}
                    pattern="[a-zA-Z0-9_-]+"
                    value={form.sku}
                    onChange={(event) =>
                      updateField("sku", event.target.value)
                    }
                    placeholder="e.g. PROD-001"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Product Name *
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    value={form.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    placeholder="Enter product name"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Unit *
                  </label>
                  <select
                    value={form.unit}
                    onChange={(event) =>
                      updateField("unit", event.target.value as ProductUnit)
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="Pcs">Pieces (Pcs)</option>
                    <option value="Kg">Kilograms (Kg)</option>
                    <option value="Box">Box</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Selling Price (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.sellingPrice}
                    onChange={(event) =>
                      updateField("sellingPrice", event.target.value)
                    }
                    placeholder="0.00"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    GST Rate *
                  </label>
                  <select
                    value={form.gstRate}
                    onChange={(event) =>
                      updateField("gstRate", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    {[0, 5, 12, 18, 28].map((rate) => (
                      <option key={rate} value={rate}>
                        {rate}%
                      </option>
                    ))}
                  </select>
                </div>

                {!editingProduct && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Opening Stock *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.001"
                      value={form.openingStock}
                      onChange={(event) =>
                        updateField("openingStock", event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Reorder Level *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.001"
                    value={form.reorderLevel}
                    onChange={(event) =>
                      updateField("reorderLevel", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {editingProduct && (
                <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                  Current stock:{" "}
                  <span className="font-semibold text-gray-900">
                    {editingProduct.currentStock} {editingProduct.unit}
                  </span>
                  . Stock is managed through inventory transactions and cannot
                  be changed here.
                </div>
              )}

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
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {editingProduct ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
