export async function api(path, body, method) {
  let r;
  try {
    r = await fetch("/api" + path, {
      method: method || (body ? "POST" : "GET"),
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.",
    );
  }
  let p = null;
  try {
    p = await r.json();
  } catch {}
  if (!r.ok)
    throw new Error(
      p?.error ||
        (r.status >= 500
          ? "Server sedang bermasalah. Coba lagi beberapa saat lagi."
          : "Permintaan gagal."),
    );
  if (p === null)
    throw new Error(
      "Respons server tidak dapat dibaca. Coba lagi beberapa saat lagi.",
    );
  return p;
}