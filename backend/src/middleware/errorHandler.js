import { ClientError } from "../exceptions/index.js";

export class AppError extends ClientError {
  constructor(status, message, details = undefined) {
    super(message, status, details);
    this.name = "AppError";
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    status: "fail",
    error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ClientError) {
    return res.status(err.statusCode).json({
      status: "fail",
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Joi validation error fallback (if thrown directly without wrapping in InvariantError)
  if (err?.isJoi) {
    const first = err.details?.[0];
    return res.status(400).json({
      status: "fail",
      error: first?.message || "Data permintaan tidak valid.",
      details: err.details?.map((d) => ({
        field: d.path.join("."),
        message: d.message,
      })),
    });
  }

  // PostgreSQL known error codes
  if (err?.code === "23505") {
    return res.status(409).json({
      status: "fail",
      error: "Data sudah terdaftar (duplikat).",
    });
  }
  if (err?.code === "23503") {
    return res.status(400).json({
      status: "fail",
      error: "Referensi data tidak ditemukan atau masih digunakan.",
    });
  }
  if (err?.code === "22P02") {
    return res.status(400).json({
      status: "fail",
      error: "Format parameter atau tanggal tidak valid.",
    });
  }
  if (err?.code === "ECONNREFUSED" || err?.code === "57P01") {
    return res.status(503).json({
      status: "error",
      error: "Koneksi ke basis data PostgreSQL belum tersedia.",
    });
  }

  console.error("[Unhandled Error]", err);
  return res.status(500).json({
    status: "error",
    error: "Terjadi kesalahan internal pada server.",
  });
}
