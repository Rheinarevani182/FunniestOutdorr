import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

export async function api(path, body, method) {
  const httpMethod = method || (body ? "POST" : "GET");
  try {
    const response = await apiClient.request({
      url: path,
      method: httpMethod,
      data: body || undefined,
    });
    if (response.data === null || response.data === undefined) {
      throw new Error("Respons server tidak dapat dibaca. Coba lagi beberapa saat lagi.");
    }
    return response.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (err.response) {
        const msg =
          err.response.data?.error ||
          (err.response.status >= 500
            ? "Server sedang bermasalah. Coba lagi beberapa saat lagi."
            : "Permintaan gagal.");
        throw new Error(msg);
      }
      if (err.code === "ECONNABORTED") {
        throw new Error("Waktu permintaan habis. Periksa koneksi internetmu lalu coba lagi.");
      }
      throw new Error(
        "Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.",
      );
    }
    throw err;
  }
}

export { apiClient };
