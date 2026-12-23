import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { apiClient } from "../api/client";
import type { ApiSuccessResponse, HealthCheckData } from "../types/api";

type LoadState =
  | { status: "loading" }
  | { status: "success"; data: HealthCheckData }
  | { status: "error"; message: string };

export function HomePage() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    apiClient
      .get<ApiSuccessResponse<HealthCheckData>>("/health")
      .then((response) => {
        if (!cancelled) {
          setState({ status: "success", data: response.data.data });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Unable to reach the API";
          setState({ status: "error", message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-teal-700 p-2 text-white">
            <Activity size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Shree Traders ERP</h1>
            <p className="text-sm text-slate-500">Phase 1 — project setup</p>
          </div>
        </div>

        <p className="mb-6 text-slate-600">
          Frontend and backend TypeScript scaffolding is in place. Business modules will
          be added in later phases.
        </p>

        {state.status === "loading" && (
          <p className="text-sm text-slate-500">Checking API health…</p>
        )}

        {state.status === "success" && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">API</dt>
              <dd className="font-medium text-teal-700">{state.data.status}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Database</dt>
              <dd className="font-medium">{state.data.database}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Environment</dt>
              <dd className="font-medium">{state.data.environment}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">Checked at</dt>
              <dd className="font-medium">{new Date(state.data.timestamp).toLocaleString()}</dd>
            </div>
          </dl>
        )}

        {state.status === "error" && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            Health check failed: {state.message}. Start the backend with{" "}
            <code>npm run dev</code> in <code>backend/</code>.
          </p>
        )}
      </div>
    </main>
  );
}
