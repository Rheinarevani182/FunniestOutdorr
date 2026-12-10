import { pool } from "../../config/db.js";
import { checkAiHealth } from "../../services/aiGateway.js";

export class HealthHandler {
  constructor() {
    this.getHealthHandler = this.getHealthHandler.bind(this);
    this.getOpenApiHandler = this.getOpenApiHandler.bind(this);
  }

  async getHealthHandler(_req, res) {
    let dbStatus = "disconnected";
    try {
      await pool.query("SELECT 1");
      dbStatus = "connected";
    } catch {
      dbStatus = "error";
    }

    const aiHealth = await checkAiHealth();

    res.status(dbStatus === "connected" ? 200 : 503).json({
      status: dbStatus === "connected" ? "ok" : "degraded",
      service: "funniest-outdoor-backend",
      version: "1.0.0",
      db: dbStatus,
      ai_gateway: aiHealth.status,
      ai_service_url: aiHealth.url,
      ...(aiHealth.search_mode ? { ai_search_mode: aiHealth.search_mode } : {}),
      timestamp: new Date().toISOString(),
    });
  }

  getOpenApiHandler(_req, res) {
    res.json({
      openapi: "3.0.3",
      info: {
        title: "Funniest Outdoor Core Backend API",
        version: "1.0.0",
        description:
          "Core REST API (Express v5 + Joi + PostgreSQL + AI Gateway) untuk reservasi schedule-aware, POS kasir, katalog, riwayat inferensi AI, dan integrasi FastAPI AI Service.",
      },
      servers: [{ url: "/api/v1" }, { url: "/api" }],
      paths: {
        "/health": { get: { summary: "Health check server & PostgreSQL" } },
        "/bootstrap": { get: { summary: "Muat user aktif, katalog, paket hemat, dan pengaturan toko" } },
        "/availability": { get: { summary: "Cek ketersediaan stok berbasis irisan tanggal (schedule-aware)" } },
        "/quote": { post: { summary: "Hitung tarif bertingkat otomatis & diskon paket" } },
        "/search": { post: { summary: "AI Gateway Semantic Search (FastAPI + fallback pg_trgm/ILIKE)" } },
        "/recommend": { post: { summary: "AI Gateway Rekomendasi Gear Bundling (FastAPI + fallback co-occurrence)" } },
        "/advise": { post: { summary: "AI Gateway Gear Safety Advisor (FastAPI + fallback kategori)" } },
        "/ai/history": { get: { summary: "Riwayat inferensi AI yang tersimpan di database (Staf)" } },
        "/register": { post: { summary: "Registrasi akun pelanggan" } },
        "/login": { post: { summary: "Login dan set HttpOnly JWT cookie" } },
        "/logout": { post: { summary: "Logout dan hapus session cookie" } },
        "/bookings": {
          get: { summary: "Daftar pesanan (Staf)" },
          post: { summary: "Buat reservasi web atau transaksi POS kasir" },
        },
        "/my-bookings": { get: { summary: "Riwayat reservasi pelanggan" } },
        "/bookings/{id}": {
          get: { summary: "Detail pesanan (Staf)" },
          patch: { summary: "Dynamic Order Editor & transisi status pesanan (Staf)" },
        },
        "/bookings/{id}/payment": { post: { summary: "Catat pembayaran DP / pelunasan (Staf)" } },
        "/bookings/{id}/return": { post: { summary: "Proses pengembalian alat & jaminan (Staf)" } },
        "/booking/{token}": { get: { summary: "Status reservasi publik via token" } },
        "/invoice/{token}": { get: { summary: "Nota digital publik via token" } },
        "/items": { put: { summary: "Tambah / ubah produk & varian stok (Admin)" } },
        "/analytics": { get: { summary: "Dasbor analisis performa bisnis (Staf)" } },
        "/settings": { put: { summary: "Perbarui profil toko & tarif bertingkat (Admin)" } },
        "/users": { post: { summary: "Tambah akun kasir / admin baru (Admin)" } },
        "/password": { post: { summary: "Ganti kata sandi akun aktif" } },
      },
    });
  }
}

