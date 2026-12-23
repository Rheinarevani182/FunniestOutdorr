import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AppError } from "../middleware/errorHandler.js";
import { assertAvailability, parseDateRange } from "./availability.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DAY_MS = 86_400_000;

/**
 * Tabel harga resmi UMKM Funniest Outdoor per durasi (1, 2, 3, 4 hari & extra day).
 * Sumber: catalog_78.json (66 produk & paket sewa bertingkat + 12 produk satuan/habis pakai).
 */
let CATALOG_PRICE_MAP = new Map();
try {
  const raw = readFileSync(path.resolve(__dirname, "../data/catalog_78.json"), "utf8");
  const list = JSON.parse(raw);
  if (Array.isArray(list)) {
    CATALOG_PRICE_MAP = new Map(list.map((p) => [p.product_id, p]));
  }
} catch {
  CATALOG_PRICE_MAP = new Map();
}

export function getDefaultTieredPrices(itemId) {
  const entry = CATALOG_PRICE_MAP.get(itemId);
  if (!entry || entry.product_type === "sold_product" || entry.price_2d == null) {
    return null;
  }
  const h1 = Number(entry.price_1d || 0);
  const h2 = Math.max(0, Number(entry.price_2d) - h1);
  const h3 = entry.price_3d != null ? Math.max(0, Number(entry.price_3d) - Number(entry.price_2d)) : h2;
  const h4 = entry.price_4d != null && entry.price_3d != null ? Math.max(0, Number(entry.price_4d) - Number(entry.price_3d)) : h3;
  if (h2 === h3 && h3 === h4) {
    return [h1, h2];
  }
  return [h1, h2, h3, h4];
}

export function calculateUnitTotalForDays(itemId, unitPrice, days, factor = 1, tieredPrices = null) {
  const d = Math.max(1, Number(days) || 1);
  const base = Number(unitPrice) || 0;

  // Prioritas 1: Aturan harga bertingkat per produk yang disimpan admin di DB (H1 + H2 + H3...)
  if (Array.isArray(tieredPrices) && tieredPrices.length > 0) {
    let sum = 0;
    for (let i = 0; i < d; i += 1) {
      const idx = Math.min(i, tieredPrices.length - 1);
      sum += Number(tieredPrices[idx] || 0);
    }
    return Math.round(sum);
  }

  const entry = CATALOG_PRICE_MAP.get(itemId);

  if (entry) {
    // Produk habis pakai / dijual satuan (mis. Gas P052, Baterai, Warmer): harga flat per unit
    if (entry.product_type === "sold_product" || entry.price_2d == null) {
      return Math.round(base);
    }

    let catalogTotal;
    if (d === 1) catalogTotal = Number(entry.price_1d ?? base);
    else if (d === 2) catalogTotal = Number(entry.price_2d);
    else if (d === 3) catalogTotal = Number(entry.price_3d ?? entry.price_2d);
    else if (d === 4) catalogTotal = Number(entry.price_4d ?? entry.price_3d ?? entry.price_2d);
    else {
      const p4 = Number(entry.price_4d ?? entry.price_3d ?? entry.price_2d);
      const extra = Number(
        entry.price_extra_day ?? (entry.price_4d != null && entry.price_3d != null ? entry.price_4d - entry.price_3d : base),
      );
      catalogTotal = p4 + (d - 4) * extra;
    }

    const catalogBase = Number(entry.price_1d || 0);
    // Jika admin tidak mengubah harga dasar 1 hari di DB, pakai harga resmi persis.
    // Jika admin mengubah harga 1 hari di DB, skalakan proporsional mengikuti kurva penurunan durasi.
    if (catalogBase > 0 && base !== catalogBase) {
      return Math.round(catalogTotal * (base / catalogBase));
    }
    return Math.round(catalogTotal);
  }

  return Math.round(base * d * factor);
}

export function calculateDays(startAt, endAt) {
  const { startMs, endMs } = parseDateRange(startAt, endAt);
  return Math.max(1, Math.ceil((endMs - startMs) / DAY_MS));
}

export function resolveTierFactor(tiers, days) {
  if (!Array.isArray(tiers) || tiers.length === 0) return 1;
  const sorted = [...tiers].sort((a, b) => Number(b.min_days) - Number(a.min_days));
  const match = sorted.find((t) => days >= Number(t.min_days));
  return match ? Number(match.factor) : 1;
}

export function normalizeLines(rawLines) {
  const map = new Map();
  for (const l of rawLines || []) {
    const qty = Number(l.quantity);
    if (!l.variant_id || !Number.isInteger(qty) || qty < 1 || qty > 100) {
      throw new AppError(400, "Jumlah item harus berupa angka bulat antara 1 sampai 100.");
    }
    map.set(l.variant_id, Math.min(100, (map.get(l.variant_id) || 0) + qty));
  }
  return [...map.entries()].map(([variant_id, quantity]) => ({ variant_id, quantity }));
}

export async function getStoreSettings(client) {
  const { rows } = await client.query("SELECT * FROM store_settings WHERE id = 1");
  if (rows[0]) {
    return {
      ...rows[0],
      late_daily: Number(rows[0].late_daily || 0),
      tiers: Array.isArray(rows[0].tiers)
        ? rows[0].tiers
        : [{ min_days: 1, factor: 1 }],
    };
  }
  return {
    name: "Funniest.Outdoor",
    phone: "",
    address: "Surabaya Utara, Jawa Timur",
    hours: "Setiap hari · 08.00 – 21.00 WIB",
    instagram: "",
    tiktok: "",
    maps: "",
    bank_name: "BCA",
    bank_account: "",
    bank_holder: "Funniest Outdoor",
    late_daily: 0,
    tiers: [
      { min_days: 1, factor: 1 },
      { min_days: 3, factor: 0.9 },
      { min_days: 5, factor: 0.85 },
    ],
    terms: "",
  };
}

export async function calculateQuote(
  client,
  { items: rawItems, bundleId = "", startAt, endAt, excludeBookingId = null, checkStock = true, lockRows = false },
) {
  const lines = normalizeLines(rawItems);
  if (lines.length === 0) {
    throw new AppError(400, "Pilih minimal satu perlengkapan.");
  }

  const { startAt: normStart, endAt: normEnd } = parseDateRange(startAt, endAt);
  const days = calculateDays(normStart, normEnd);

  if (checkStock) {
    await assertAvailability(client, {
      requestedLines: lines,
      startAt: normStart,
      endAt: normEnd,
      excludeBookingId,
      lockRows,
    });
  }

  const settings = await getStoreSettings(client);
  // Revisi 4.1: tarif produk x durasi; diskon paket tetap dihitung terpisah.
  const factor = 1;

  const variantIds = lines.map((l) => l.variant_id);
  await client.query("ALTER TABLE items ADD COLUMN IF NOT EXISTS tiered_prices JSONB");
  const { rows: variantRows } = await client.query(
    `SELECT v.id AS variant_id, v.item_id, v.label, i.name, i.price, i.tiered_prices, i.image, i.photo_url, i.active
     FROM item_variants v
     JOIN items i ON i.id = v.item_id
     WHERE v.id = ANY($1)`,
    [variantIds],
  );
  const variantMap = new Map(variantRows.map((r) => [r.variant_id, r]));

  const detailedItems = lines.map((line) => {
    const info = variantMap.get(line.variant_id);
    if (!info) {
      throw new AppError(400, `Perlengkapan tidak ditemukan (${line.variant_id}).`);
    }
    const unitPrice = Number(info.price);
    const tieredPrices = Array.isArray(info.tiered_prices) && info.tiered_prices.length > 0 ? info.tiered_prices : null;
    const unitTotal = calculateUnitTotalForDays(info.item_id, unitPrice, days, factor, tieredPrices);
    const amount = Math.round(unitTotal * line.quantity);
    return {
      variant_id: info.variant_id,
      item_id: info.item_id,
      name: info.name,
      label: info.label,
      image: Number(info.image),
      photo_url: info.photo_url || "",
      unit_price: unitPrice,
      quantity: line.quantity,
      amount,
    };
  });

  const subtotal = detailedItems.reduce((sum, l) => sum + l.amount, 0);

  // Apply bundle discount only if the full bundle recipe is present in cart
  let discount = 0;
  let appliedBundleId = null;
  if (bundleId) {
    const bundleRes = await client.query(
      "SELECT id, discount_per_day FROM bundles WHERE id = $1 AND active = TRUE",
      [bundleId],
    );
    if (bundleRes.rows[0]) {
      const recipeRes = await client.query(
        "SELECT variant_id, quantity FROM bundle_items WHERE bundle_id = $1",
        [bundleId],
      );
      const qtyMap = new Map(lines.map((l) => [l.variant_id, l.quantity]));
      const complete =
        recipeRes.rows.length > 0 &&
        recipeRes.rows.every((r) => (qtyMap.get(r.variant_id) || 0) >= Number(r.quantity));

      if (complete) {
        discount = Math.min(subtotal, Number(bundleRes.rows[0].discount_per_day) * days);
        appliedBundleId = bundleRes.rows[0].id;
      }
    }
  }

  const rental = Math.max(0, subtotal - discount);
  const total = rental;

  return {
    start_at: normStart,
    end_at: normEnd,
    days,
    factor,
    subtotal,
    discount,
    rental,
    total,
    dp_min: Math.ceil(rental / 2),
    bundle_id: appliedBundleId,
    items: detailedItems,
  };
}
