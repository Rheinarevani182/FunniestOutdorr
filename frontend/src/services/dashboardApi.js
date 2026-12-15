import axios from "axios";

// Klien terpisah untuk dashboard-api (FastAPI). Tidak memakai cookie login
// karena dashboard-api belum punya autentikasi.
const dashboardClient = axios.create({
  baseURL: import.meta.env.VITE_DASHBOARD_API_URL || "http://localhost:8100",
  timeout: 15000,
});

export async function dashboardApi(path) {
  try {
    const res = await dashboardClient.get(path);
    return res.data; // { is_estimate, note, data }
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (err.response) {
        throw new Error(
          err.response.status === 422
            ? "Filter tidak valid."
            : "Dashboard API sedang bermasalah. Coba lagi beberapa saat lagi.",
        );
      }
      if (err.code === "ECONNABORTED") {
        throw new Error("Waktu permintaan ke Dashboard API habis.");
      }
      throw new Error("Tidak dapat terhubung ke Dashboard API.");
    }
    throw err;
  }
}