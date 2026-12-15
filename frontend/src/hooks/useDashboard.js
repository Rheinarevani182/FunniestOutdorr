import { useCallback, useEffect, useState } from "react";
import { dashboardApi } from "../services/dashboardApi";

const ENDPOINTS = {
  summary: "/dashboard/summary",
  daily: "/dashboard/revenue-daily",
  weekday: "/dashboard/orders-by-weekday",
  duration: "/dashboard/duration",
  payments: "/dashboard/payments",
  products: "/dashboard/top-products",
  bundles: "/dashboard/bundles",
};

// Mengambil semua endpoint dashboard sekaligus untuk rentang tanggal tertentu.
export function useDashboard({ start = "", end = "", metric = "qty" } = {}) {
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [tick, setTick] = useState(0);
  const key = [start, end, metric, tick].join("|");

  useEffect(() => {
    let alive = true;
    const range = new URLSearchParams();
    if (start) range.set("start", start);
    if (end) range.set("end", end);
    const q = range.toString();
    const withQ = (p, extra = "") => {
      const s = [q, extra].filter(Boolean).join("&");
      return p + (s ? "?" + s : "");
    };
    const urls = {
      ...ENDPOINTS,
      products: withQ(ENDPOINTS.products, "metric=" + metric + "&limit=10"),
    };
    Promise.all(
      Object.entries(urls).map(async ([name, path]) => [
        name,
        await dashboardApi(name === "products" ? path : withQ(path)),
      ]),
    )
      .then((pairs) => {
        if (alive) setState({ key, data: Object.fromEntries(pairs), error: "" });
      })
      .catch((e) => {
        if (alive) setState({ key, data: null, error: e.message });
      });
    return () => {
      alive = false;
    };
  }, [start, end, metric, tick, key]);

  const current = state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : "",
    loading: !current,
    refresh: useCallback(() => setTick((n) => n + 1), []),
  };
}