import { pool } from "../config/db.js";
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

const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

function buildDateFilter(query = {}) {
  const clauses = ["b.code NOT LIKE 'SYN-%'"];
  const params = [];
  if (query.start) {
    params.push(query.start);
    clauses.push(`(b.start_at AT TIME ZONE 'Asia/Jakarta')::date >= $${params.length}::date`);
  }
  if (query.end) {
    params.push(query.end);
    clauses.push(`(b.start_at AT TIME ZONE 'Asia/Jakarta')::date <= $${params.length}::date`);
  }
  return { where: clauses.join(" AND "), params };
}

function minDate(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return a <= b ? a : b;
}

function maxDate(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return a >= b ? a : b;
}

function normalizeMethod(m) {
  const s = String(m || "").trim().toLowerCase();
  if (s === "cash" || s === "tunai") return "Cash";
  if (s === "transfer" || s.includes("bca")) return "Transfer";
  if (s === "qris") return "QRIS";
  return m ? String(m) : "Lainnya";
}

async function mergeLiveSection(section, baseData, query = {}) {
  const { where, params } = buildDateFilter(query);

  if (section === "summary") {
    const [bRes, pRes] = await Promise.all([
      pool.query(
        `SELECT
           TO_CHAR(MIN((b.start_at AT TIME ZONE 'Asia/Jakarta')::date), 'YYYY-MM-DD') AS period_start,
           TO_CHAR(MAX((b.start_at AT TIME ZONE 'Asia/Jakarta')::date), 'YYYY-MM-DD') AS period_end,
           COUNT(*)::int AS orders_total,
           COUNT(*) FILTER (WHERE b.status <> 'cancelled')::int AS orders_completed,
           COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS orders_cancelled,
           COALESCE(SUM(b.total) FILTER (WHERE b.status <> 'cancelled'), 0)::bigint AS revenue,
           COALESCE(SUM(b.days) FILTER (WHERE b.status <> 'cancelled'), 0)::bigint AS total_days,
           COUNT(*) FILTER (WHERE b.status <> 'cancelled' AND b.bundle_id IS NOT NULL)::int AS bundle_orders
         FROM bookings b
         WHERE ${where}`,
        params,
      ),
      pool.query(
        `SELECT COALESCE(SUM(p.amount), 0)::bigint AS payments_total
         FROM payments p
         JOIN bookings b ON b.id = p.booking_id
         WHERE ${where}`,
        params,
      ),
    ]);

    const live = bRes.rows[0] || {};
    const livePay = Number(pRes.rows[0]?.payments_total || 0);
    const base = baseData || {};

    const baseCompleted = Number(base.orders_completed || 0);
    const liveCompleted = Number(live.orders_completed || 0);
    const ordersTotal = Number(base.orders_total || 0) + Number(live.orders_total || 0);
    const ordersCompleted = baseCompleted + liveCompleted;
    const ordersCancelled = Number(base.orders_cancelled || 0) + Number(live.orders_cancelled || 0);
    const revenue = Number(base.revenue || 0) + Number(live.revenue || 0);
    const paymentsTotal = Number(base.payments_total || 0) + livePay;

    const baseDaysSum = baseCompleted * Number(base.avg_duration_days || 0);
    const totalDays = baseDaysSum + Number(live.total_days || 0);
    const baseBundleOrders = baseCompleted * Number(base.bundle_order_share || 0);
    const totalBundleOrders = baseBundleOrders + Number(live.bundle_orders || 0);

    return {
      period_start: minDate(base.period_start, live.period_start),
      period_end: maxDate(base.period_end, live.period_end),
      orders_total: ordersTotal,
      orders_completed: ordersCompleted,
      orders_cancelled: ordersCancelled,
      cancel_rate: ordersTotal ? Number((ordersCancelled / ordersTotal).toFixed(4)) : 0,
      revenue,
      avg_order_value: ordersCompleted ? Math.round(revenue / ordersCompleted) : 0,
      avg_duration_days: ordersCompleted ? Number((totalDays / ordersCompleted).toFixed(2)) : 0,
      payments_total: paymentsTotal,
      bundle_order_share: ordersCompleted ? Number((totalBundleOrders / ordersCompleted).toFixed(4)) : 0,
    };
  }

  if (section === "orders-by-weekday") {
    const res = await pool.query(
      `SELECT
         (EXTRACT(ISODOW FROM (b.start_at AT TIME ZONE 'Asia/Jakarta'))::int - 1) AS weekday,
         COUNT(*)::int AS orders,
         COALESCE(SUM(b.total), 0)::bigint AS revenue
       FROM bookings b
       WHERE ${where} AND b.status <> 'cancelled'
       GROUP BY 1`,
      params,
    );
    const byDay = Array.from({ length: 7 }, (_, i) => {
      const found = Array.isArray(baseData) ? baseData.find((x) => Number(x.weekday) === i) : null;
      return {
        weekday: i,
        name: found?.name || WEEKDAYS[i],
        orders: Number(found?.orders || 0),
        revenue: Number(found?.revenue || 0),
      };
    });
    for (const r of res.rows) {
      const idx = Number(r.weekday);
      if (idx >= 0 && idx < 7) {
        byDay[idx].orders += Number(r.orders || 0);
        byDay[idx].revenue += Number(r.revenue || 0);
      }
    }
    return byDay;
  }

  if (section === "payments") {
    const res = await pool.query(
      `SELECT p.method, COUNT(*)::int AS count, COALESCE(SUM(p.amount), 0)::bigint AS amount
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       WHERE ${where}
       GROUP BY p.method`,
      params,
    );
    const map = new Map();
    for (const row of Array.isArray(baseData) ? baseData : []) {
      const key = normalizeMethod(row.method);
      const prev = map.get(key) || { method: key, count: 0, amount: 0 };
      prev.count += Number(row.count || 0);
      prev.amount += Number(row.amount || 0);
      map.set(key, prev);
    }
    for (const r of res.rows) {
      const key = normalizeMethod(r.method);
      const prev = map.get(key) || { method: key, count: 0, amount: 0 };
      prev.count += Number(r.count || 0);
      prev.amount += Number(r.amount || 0);
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }

  if (section === "top-products") {
    const metric = query.metric === "unit_days" ? "unit_days" : "qty";
    const limit = Math.min(64, Math.max(1, Number(query.limit) || 10));
    const res = await pool.query(
      `SELECT
         bi.item_id,
         MAX(bi.name) AS name,
         MAX(i.category) AS category,
         COALESCE(SUM(bi.quantity), 0)::int AS qty,
         COALESCE(SUM(bi.quantity * b.days), 0)::int AS unit_days
       FROM booking_items bi
       JOIN bookings b ON b.id = bi.booking_id
       LEFT JOIN items i ON i.id = bi.item_id
       WHERE ${where} AND b.status <> 'cancelled'
       GROUP BY bi.item_id`,
      params,
    );
    const map = new Map();
    for (const row of Array.isArray(baseData) ? baseData : []) {
      map.set(row.item_id, {
        item_id: row.item_id,
        name: row.name,
        category: row.category || "Perlengkapan",
        qty: Number(row.qty || 0),
        unit_days: Number(row.unit_days || 0),
      });
    }
    for (const r of res.rows) {
      const prev = map.get(r.item_id) || {
        item_id: r.item_id,
        name: r.name,
        category: r.category || "Perlengkapan",
        qty: 0,
        unit_days: 0,
      };
      prev.qty += Number(r.qty || 0);
      prev.unit_days += Number(r.unit_days || 0);
      map.set(r.item_id, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b[metric] - a[metric])
      .slice(0, limit);
  }

  if (section === "bundles") {
    const res = await pool.query(
      `SELECT
         b.bundle_id,
         MAX(bu.name) AS name,
         COUNT(*)::int AS orders,
         COALESCE(SUM(b.total), 0)::bigint AS revenue,
         COALESCE(SUM(b.days), 0)::bigint AS total_days
       FROM bookings b
       LEFT JOIN bundles bu ON bu.id = b.bundle_id
       WHERE ${where} AND b.status <> 'cancelled' AND b.bundle_id IS NOT NULL
       GROUP BY b.bundle_id`,
      params,
    );
    const map = new Map();
    for (const row of Array.isArray(baseData) ? baseData : []) {
      const orders = Number(row.orders || 0);
      map.set(row.bundle_id, {
        bundle_id: row.bundle_id,
        name: row.name || row.bundle_id,
        orders,
        revenue: Number(row.revenue || 0),
        _daysSum: orders * Number(row.avg_days || 0),
      });
    }
    for (const r of res.rows) {
      const prev = map.get(r.bundle_id) || {
        bundle_id: r.bundle_id,
        name: r.name || r.bundle_id,
        orders: 0,
        revenue: 0,
        _daysSum: 0,
      };
      prev.orders += Number(r.orders || 0);
      prev.revenue += Number(r.revenue || 0);
      prev._daysSum += Number(r.total_days || 0);
      map.set(r.bundle_id, prev);
    }
    return Array.from(map.values())
      .map(({ _daysSum, ...rest }) => ({
        ...rest,
        avg_order_value: rest.orders ? Math.round(rest.revenue / rest.orders) : 0,
        avg_days: rest.orders ? Number((_daysSum / rest.orders).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.orders - a.orders);
  }

  return baseData;
}

export async function fetchDashboardSection(section, query = {}, timeoutMs = env.DASHBOARD_TIMEOUT_MS) {
  if (!ALLOWED_SECTIONS.has(section)) {
    const err = new Error(`Endpoint dashboard '${section}' tidak dikenali.`);
    err.statusCode = 404;
    throw err;
  }

  let basePayload = { connected: false, is_estimate: false, note: null, data: null };

  if (env.DASHBOARD_API_URL) {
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
      if (res.ok) {
        const payload = await res.json();
        basePayload = { connected: true, ...payload };
      }
    } catch {
      // Fall back to live PostgreSQL aggregation seamlessly
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    const merged = await mergeLiveSection(section, basePayload.data, query);
    return {
      connected: true,
      is_estimate: Boolean(basePayload.is_estimate),
      note: basePayload.note || null,
      data: merged,
    };
  } catch (err) {
    if (basePayload.connected) return basePayload;
    return {
      connected: false,
      is_estimate: false,
      note: `Gagal memuat analitik (${err?.message || err}).`,
      data: null,
    };
  }
}
