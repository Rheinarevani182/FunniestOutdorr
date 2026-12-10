import { getRevenueReport } from "../revenue.js";
import { pool } from "../../config/db.js";

function toWibDateKey(date) {
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export class AdminService {
  async getAnalytics({ from: rawFrom, to: rawTo, receiptKind, receiptPage, receiptExport }) {
    const from =
      typeof rawFrom === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawFrom) ? rawFrom : null;
    const to =
      typeof rawTo === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawTo) ? rawTo : null;

    const params = [];
    const clauses = ["1=1"];
    if (from) {
      params.push(`${from}T00:00:00+07:00`);
      clauses.push(`b.created_at >= $${params.length}`);
    }
    if (to) {
      params.push(`${to}T23:59:59.999+07:00`);
      clauses.push(`b.created_at <= $${params.length}`);
    }
    const whereSql = clauses.join(" AND ");

    const [summaryRes, topRes, dailyRes] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM(CASE WHEN b.status <> 'cancelled' AND b.paid >= b.total THEN b.rental ELSE 0 END), 0)::bigint AS revenue,
           COUNT(*) FILTER (WHERE b.status <> 'cancelled')::int AS orders,
           COUNT(*) FILTER (WHERE b.status = 'pending')::int AS pending,
           COUNT(*) FILTER (WHERE b.status = 'rented')::int AS active,
           COUNT(*) FILTER (WHERE b.status = 'rented')::int AS unreturned,
           COALESCE(ROUND(AVG(b.rental) FILTER (WHERE b.status <> 'cancelled')), 0)::bigint AS average_rental
         FROM bookings b
         WHERE ${whereSql}`,
        params,
      ),
      pool.query(
        `SELECT
           bi.item_id AS id,
           MAX(bi.name) AS name,
           SUM(bi.quantity)::int AS quantity,
           SUM(bi.amount)::bigint AS amount
         FROM booking_items bi
         JOIN bookings b ON b.id = bi.booking_id
         WHERE b.status <> 'cancelled' AND ${whereSql}
         GROUP BY bi.item_id
         ORDER BY quantity DESC, amount DESC
         LIMIT 20`,
        params,
      ),
      pool.query(
        `SELECT
           TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day_key,
           COALESCE(SUM(CASE WHEN b.status <> 'cancelled' AND b.paid >= b.total THEN b.rental ELSE 0 END), 0)::bigint AS amount
         FROM bookings b
         WHERE ${whereSql}
         GROUP BY day_key`,
        params,
      ),
    ]);

    const s = summaryRes.rows[0];
    const dailyMap = new Map(dailyRes.rows.map((r) => [r.day_key, Number(r.amount)]));

    const anchor = to ? new Date(`${to}T12:00:00+07:00`) : new Date();
    const daily = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(anchor.getTime() - offset * 86_400_000);
      const key = toWibDateKey(d);
      daily.push({
        date: key,
        amount: dailyMap.get(key) || 0,
      });
    }

    const receipts=await getRevenueReport(pool,from,to,{kind:receiptKind,page:receiptPage,export:receiptExport});
    return {
      ...receipts,
      orders: Number(s.orders),
      pending: Number(s.pending),
      active: Number(s.active),
      unreturned: Number(s.unreturned),
      averageRental: Number(s.average_rental),
      top: topRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        quantity: Number(r.quantity),
        amount: Number(r.amount),
      })),
    };
  }

  async updateSettings(b) {
    const sortedTiers = [...b.tiers].sort((a, c) => a.min_days - c.min_days);

    const { rows } = await pool.query(
      `INSERT INTO store_settings (
         id, name, phone, address, hours, instagram, tiktok, maps,
         bank_name, bank_account, bank_holder, late_daily, tiers, terms, updated_at
       ) VALUES (
         1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, NOW()
       )
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         phone = EXCLUDED.phone,
         address = EXCLUDED.address,
         hours = EXCLUDED.hours,
         instagram = EXCLUDED.instagram,
         tiktok = EXCLUDED.tiktok,
         maps = EXCLUDED.maps,
         bank_name = EXCLUDED.bank_name,
         bank_account = EXCLUDED.bank_account,
         bank_holder = EXCLUDED.bank_holder,
         late_daily = EXCLUDED.late_daily,
         tiers = EXCLUDED.tiers,
         terms = EXCLUDED.terms,
         updated_at = NOW()
       RETURNING *`,
      [
        b.name,
        b.phone,
        b.address,
        b.hours,
        b.instagram,
        b.tiktok,
        b.maps,
        b.bank_name,
        b.bank_account,
        b.bank_holder,
        b.late_daily,
        JSON.stringify(sortedTiers),
        b.terms,
      ],
    );

    return rows[0];
  }
}

