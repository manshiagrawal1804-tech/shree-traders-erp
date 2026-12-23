
import { useLocation } from "react-router-dom";

const titles: Record<string, string> = {
  "/customers": "Customer Management",
  "/products": "Product Management",
  "/sales-orders": "Sales Orders",
  "/invoices": "Invoices",
};

export function ModulePlaceholder() {
  const { pathname } = useLocation();
  const title = titles[pathname] ?? "Module";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        This module will be implemented in the next development phase.
      </p>
    </div>
  );
}
