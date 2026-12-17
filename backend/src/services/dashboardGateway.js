import { env } from "../config/env.js";

const ALLOWED_SECTIONS = new Set([
  "summary",
  "revenue-daily",
  "orders-by-weekday",
  "duration",
  "payments",
  "top-products",
  "bundles",
]);

export async function fetchDashboardSection(section, query = {}, timeoutMs = env.DASHBOARD_TIMEOUT_MS) {
  if (!ALLOWED_SECTIONS.has(section)) {
    const err = new Error(`Endpoint dashboard '${section}' tidak dikenali.`);
    err.statusCode = 404;
    throw err;
  }

  if (!env.DASHBOARD_API_URL) {
    return {
      connected: false,
      is_estimate: false,
      note: "DASHBOARD_API_URL belum dikonfigurasi di backend.",
      data: null,
    };
  }

  const params = new URLSearchParams();
  for (const key of ["start", "end", "metric", "limit"]) {
    if (query[key] !== undefined && query[key] !== "") {
      params.set(key, String(query[key]));
    }
  }
  const qs = params.toString();
  const url = `${env.DASHBOARD_API_URL}/dashboard/${section}${qs ? `?${qs}` : ""}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        connected: false,
        is_estimate: false,
        note: `Dashboard API merespons HTTP ${res.status}.`,
        data: null,
      };
    }
    const payload = await res.json();
    return { connected: true, ...payload };
  } catch (err) {
    return {
      connected: false,
      is_estimate: false,
      note: `Gagal terhubung ke Dashboard API (${err?.message || err}).`,
      data: null,
    };
  } finally {
    clearTimeout(timer);
  }
}
