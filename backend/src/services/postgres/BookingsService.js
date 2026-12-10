import { validateExtraFees } from "../revenue.js";
import crypto from "node:crypto";
import { pool, withTransaction } from "../../config/db.js";
import {
  ConflictError,
  InvariantError,
  NotFoundError,
} from "../../exceptions/index.js";
import { assertAvailability } from "../availability.js";
import { calculateQuote, getStoreSettings } from "../pricing.js";
import {
  generateBookingCode,
  generateBookingToken,
  getBookingById,
  getBookingByToken,
  hydrateBookings,
} from "../bookings.js";

const phoneRegex = /^(08\d{8,12}|628\d{8,12})$/;

function normalizePhone(raw) {
  const cleaned = String(raw || "").replace(/[\s()+-]/g, "");
  if (!phoneRegex.test(cleaned)) {
    throw new InvariantError(
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 0812xxxx atau 62812xxxx).",
    );
  }
  return cleaned.startsWith("0") ? "62" + cleaned.slice(1) : cleaned;
}

export class BookingsService {
  async listStaffBookings() {
    const { rows } = await pool.query(
      "SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500",
    );
    return hydrateBookings(pool, rows);
  }

  async listCustomerBookings(userId) {
    const { rows } = await pool.query(
      "SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100",
      [userId],
    );
    return hydrateBookings(pool, rows);
  }

  async getBookingDetail(bookingId) {
    const booking = await getBookingById(pool, bookingId);
    if (!booking) {
      throw new NotFoundError("Pesanan tidak ditemukan.");
    }
    return booking;
  }

  async createBooking(payload, user) {
    const isStaff = ["admin", "cashier"].includes(user?.role);
    if(payload.source === "pos"&&!isStaff) throw new InvariantError("Transaksi POS hanya untuk staf.");
    const source = payload.source === "pos" && isStaff ? "pos" : "web";
    const phone = normalizePhone(payload.phone);
    const duration=Date.parse(payload.end_at)-Date.parse(payload.start_at);
    if(!Number.isFinite(duration)||duration<86400000||duration%86400000!==0)throw new InvariantError("Durasi harus kelipatan 24 jam.");

    return withTransaction(async (client) => {
      const quote = await calculateQuote(client, {
        items: payload.items,
        bundleId: payload.bundle_id,
        startAt: payload.start_at,
        endAt: payload.end_at,
        checkStock: true,
        lockRows: true,
      });

      const id = `bkg-${crypto.randomUUID()}`;
      const code = generateBookingCode();
      const token = generateBookingToken();

      await client.query(
        `INSERT INTO bookings (
          id, code, token, user_id, source, status,
          customer_name, phone, address, identity_type, note, bundle_id,
          start_at, end_at, days, subtotal, discount, rental, total, paid
        ) VALUES (
          $1, $2, $3, $4, $5, 'pending',
          $6, $7, $8, $9, $10, $11,
          $12, $13, $14, $15, $16, $17, $18, 0
        )`,
        [
          id,
          code,
          token,
          source === "web" && user?.role === "customer" ? user.id : null,
          source,
          payload.customer_name,
          phone,
          payload.address,
          payload.identity_type,
          payload.note,
          quote.bundle_id,
          quote.start_at,
          quote.end_at,
          quote.days,
          quote.subtotal,
          quote.discount,
          quote.rental,
          quote.total,
        ],
      );

      for (const item of quote.items) {
        await client.query(
          `INSERT INTO booking_items (
            id, booking_id, item_id, variant_id, name, label, image, photo_url, unit_price, quantity, amount
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            `bi-${crypto.randomUUID()}`,
            id,
            item.item_id,
            item.variant_id,
            item.name,
            item.label,
            item.image,
            item.photo_url,
            item.unit_price,
            item.quantity,
            item.amount,
          ],
        );
      }

      await client.query(
        "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
        [
          id,
          source === "pos"
            ? `Transaksi kasir dibuat (${quote.items.length} jenis barang, ${quote.days} hari)`
            : `Reservasi website dibuat (${quote.items.length} jenis barang, ${quote.days} hari)`,
          user?.role === "customer" ? user.name : source === "pos" ? user.name : "Pelanggan website",
        ],
      );

      return getBookingById(client, id);
    });
  }

  async updateBooking(bookingId, body, user) {
    return withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
        [bookingId],
      );
      const existing = rows[0];
      if (!existing) {
        throw new NotFoundError("Pesanan tidak ditemukan.");
      }

      if (["unreturned","lost"].includes(existing.overdue_disposition)) throw new ConflictError("Ubah klasifikasi ke Terlambat dahulu sebelum mengedit pesanan.");
      if (body.status) {
        const currentStatus = existing.status;
        const nextStatus = body.status;

        if (["returned", "cancelled"].includes(currentStatus)) {
          throw new InvariantError("Pesanan yang sudah selesai atau dibatalkan tidak dapat diubah.");
        }

        if (nextStatus === "confirmed") {
          if (currentStatus !== "pending") {
            throw new InvariantError("Hanya pesanan berstatus menunggu DP yang dapat dikonfirmasi.");
          }
          const minDp = Math.ceil(Number(existing.rental) / 2);
          if (Number(existing.paid) < minDp) {
            throw new InvariantError(
              `Pembayaran DP minimal 50% (Rp${minDp.toLocaleString("id-ID")}) belum terpenuhi.`,
            );
          }

          const lineRes = await client.query(
            "SELECT variant_id, quantity FROM booking_items WHERE booking_id = $1",
            [bookingId],
          );
          await assertAvailability(client, {
            requestedLines: lineRes.rows.map((r) => ({
              variant_id: r.variant_id,
              quantity: Number(r.quantity),
            })),
            startAt: existing.start_at,
            endAt: existing.end_at,
            excludeBookingId: bookingId,
            lockRows: true,
          });

          await client.query(
            `UPDATE bookings SET status = 'confirmed', version = version + 1, updated_at = NOW() WHERE id = $1`,
            [bookingId],
          );
          await client.query(
            "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
            [bookingId, "Reservasi dikonfirmasi · stok di-keep sesuai jadwal", user.name],
          );
        } else if (nextStatus === "rented") {
          if (currentStatus !== "confirmed") {
            throw new InvariantError("Pesanan harus berstatus dikonfirmasi sebelum serah terima.");
          }
          if (!body.collateral_received) {
            throw new InvariantError("Konfirmasi penerimaan jaminan KTP/SIM terlebih dahulu.");
          }
          if (Number(existing.paid) < Number(existing.total)) {
            throw new InvariantError(
              "Lunasi sisa pembayaran sewa terlebih dahulu sebelum serah terima alat.",
            );
          }

          await client.query(
            `UPDATE bookings
             SET status = 'rented', collateral_received = TRUE, version = version + 1, updated_at = NOW()
             WHERE id = $1`,
            [bookingId],
          );
          await client.query(
            "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
            [
              bookingId,
              `Alat diserahkan ke penyewa · jaminan ${existing.identity_type} diterima`,
              user.name,
            ],
          );
        } else if (nextStatus === "cancelled") {
          if (!["pending", "confirmed"].includes(currentStatus)) {
            throw new InvariantError(
              "Pesanan yang sedang dibawa tidak dapat dibatalkan; gunakan proses pengembalian.",
            );
          }
          const paid = Number(existing.paid);
          if (paid > 0 && !body.refund_confirmed) {
            throw new InvariantError("Konfirmasi pengembalian dana pembayaran terlebih dahulu.");
          }

          const returnDetails =
            paid > 0
              ? {
                  fee: 0,
                  cancelled_refund: paid,
                  note: "Pesanan dibatalkan dan pembayaran dikembalikan manual.",
                }
              : null;

          await client.query(
            `UPDATE bookings
             SET status = 'cancelled', return_details = $2, version = version + 1, updated_at = NOW()
             WHERE id = $1`,
            [bookingId, returnDetails ? JSON.stringify(returnDetails) : null],
          );
          await client.query(
            "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
            [bookingId, "Pesanan dibatalkan · alokasi stok dilepas", user.name],
          );
        }

        return getBookingById(client, bookingId);
      }

      if (!["pending", "confirmed", "rented"].includes(existing.status)) {
        throw new InvariantError("Pesanan yang sudah selesai atau dibatalkan tidak dapat diedit.");
      }
      if (body.version !== undefined && Number(body.version) !== Number(existing.version)) {
        throw new ConflictError(
          "Pesanan baru saja diubah oleh staf lain. Muat ulang halaman sebelum menyimpan perubahan.",
        );
      }
      if (!body.items?.length) {
        throw new InvariantError("Minimal satu perlengkapan wajib ada di pesanan.");
      }

      const phone = body.phone ? normalizePhone(body.phone) : existing.phone;
      const startAt = body.start_at || existing.start_at;
      const endAt = body.end_at || existing.end_at;

      const quote = await calculateQuote(client, {
        items: body.items,
        bundleId: body.bundle_id ?? existing.bundle_id ?? "",
        startAt,
        endAt,
        excludeBookingId: bookingId,
        checkStock: true,
        lockRows: true,
      });

      await client.query(
        `UPDATE bookings SET
           customer_name = $2,
           phone = $3,
           address = $4,
           identity_type = $5,
           note = $6,
           bundle_id = $7,
           start_at = $8,
           end_at = $9,
           days = $10,
           subtotal = $11,
           discount = $12,
           rental = $13,
           total = $14,
           version = version + 1,
           updated_at = NOW()
         WHERE id = $1`,
        [
          bookingId,
          body.customer_name ?? existing.customer_name,
          phone,
          body.address ?? existing.address,
          body.identity_type ?? existing.identity_type,
          body.note ?? existing.note,
          quote.bundle_id,
          quote.start_at,
          quote.end_at,
          quote.days,
          quote.subtotal,
          quote.discount,
          quote.rental,
          quote.total,
        ],
      );

      await client.query("DELETE FROM booking_items WHERE booking_id = $1", [bookingId]);
      for (const item of quote.items) {
        await client.query(
          `INSERT INTO booking_items (
            id, booking_id, item_id, variant_id, name, label, image, photo_url, unit_price, quantity, amount
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            `bi-${crypto.randomUUID()}`,
            bookingId,
            item.item_id,
            item.variant_id,
            item.name,
            item.label,
            item.image,
            item.photo_url,
            item.unit_price,
            item.quantity,
            item.amount,
          ],
        );
      }

      await client.query(
        "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
        [
          bookingId,
          `Pesanan diubah (${quote.items.length} jenis barang, ${quote.days} hari, total Rp${quote.total.toLocaleString("id-ID")})`,
          user.name,
        ],
      );

      return getBookingById(client, bookingId);
    });
  }

  async recordPayment(bookingId, { amount, method }, user) {
    return withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
        [bookingId],
      );
      const existing = rows[0];
      if (!existing) {
        throw new NotFoundError("Pesanan tidak ditemukan.");
      }
      if (["cancelled", "returned"].includes(existing.status)) {
        throw new InvariantError(
          "Tidak dapat mencatat pembayaran untuk pesanan yang sudah selesai/dibatalkan.",
        );
      }

      const remaining = Math.max(0, Number(existing.total) - Number(existing.paid));
      if (amount > remaining) {
        throw new InvariantError(
          `Nominal melebihi sisa tagihan (Rp${remaining.toLocaleString("id-ID")}).`,
        );
      }

      await client.query(
        `INSERT INTO payments (id, booking_id, amount, method, recorded_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [`pay-${crypto.randomUUID()}`, bookingId, amount, method, user.id],
      );

      await client.query(
        `UPDATE bookings SET paid = paid + $2, version = version + 1, updated_at = NOW() WHERE id = $1`,
        [bookingId, amount],
      );


      if (existing.status === "pending" && Number(existing.paid) + amount >= Math.ceil(Number(existing.rental)/2)) {
        const lines = await client.query("SELECT variant_id, quantity FROM booking_items WHERE booking_id=$1",[bookingId]);
        let canConfirm = true;
        try {
          await assertAvailability(client, { requestedLines:lines.rows.map(r=>({variant_id:r.variant_id,quantity:Number(r.quantity)})), startAt:existing.start_at,endAt:existing.end_at,excludeBookingId:bookingId,lockRows:true });
        } catch (e) {
          if (e.status !== 409 && e.statusCode !== 409) throw e;
          canConfirm = false;
        }
        if (canConfirm) await client.query("UPDATE bookings SET status='confirmed', updated_at=NOW() WHERE id=$1",[bookingId]);
        await client.query("INSERT INTO booking_logs (booking_id,action,actor) VALUES ($1,$2,$3)",[bookingId,canConfirm?"DP terverifikasi; reservasi dikonfirmasi otomatis.":"Pembayaran tercatat; stok tidak cukup. Admin perlu menyelesaikan konflik sebelum serah terima.",user.name]);
      }
      await client.query(
        "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
        [
          bookingId,
          `Pembayaran Rp${amount.toLocaleString("id-ID")} dicatat (${method === "cash" ? "Tunai" : "Transfer"})`,
          user.name,
        ],
      );

      return getBookingById(client, bookingId);
    });
  }

  async classifyOverdue(id,body,user) {
    const disposition=body?.disposition,note=typeof body?.note==='string'?body.note.trim():'';
    if(!['late','unreturned','lost'].includes(disposition)||note.length<5||note.length>1000)throw new InvariantError('Klasifikasi dan alasan tidak valid.');
    return withTransaction(async client=>{const {rows}=await client.query('SELECT * FROM bookings WHERE id=$1 FOR UPDATE',[id]);const b=rows[0];if(!b)throw new NotFoundError('Pesanan tidak ditemukan.');if(b.status!=='rented'||Date.parse(b.end_at)>=Date.now())throw new ConflictError('Hanya penyewaan terlambat yang dapat diklasifikasikan.');await client.query('UPDATE bookings SET overdue_disposition=$2,overdue_note=$3,version=version+1,updated_at=NOW() WHERE id=$1',[id,disposition,note]);await client.query('INSERT INTO booking_logs (booking_id,action,actor) VALUES ($1,$2,$3)',[id,'Klasifikasi: '+({late:'Terlambat',unreturned:'Tidak kembali',lost:'Hilang'})[disposition]+' — '+note,user.name]);return getBookingById(client,id);});
  }

  async processReturn(bookingId, { fee, fee_breakdown, note, conditions, settled, identity_returned }, user) {
    if (!settled || !identity_returned) {
      throw new InvariantError(
        "Pastikan seluruh alat diperiksa, biaya tambahan dilunasi, dan jaminan KTP/SIM telah dikembalikan.",
      );
    }

    return withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
        [bookingId],
      );
      const existing = rows[0];
      if (!existing) {
        throw new NotFoundError("Pesanan tidak ditemukan.");
      }
      if (existing.status !== "rented") {
        throw new InvariantError(
          "Hanya pesanan berstatus sedang disewa yang dapat diproses pengembaliannya.",
        );
      }

      let fees; try { fees=validateExtraFees(fee,fee_breakdown); } catch(e) { throw new InvariantError(e.message); }
    const returnDetails = {
        fee,
        ...(fee_breakdown ? {fee_breakdown:fees} : {}),
        deposit_returned: 0,
        extra_due: 0,
        note: note || "Seluruh perlengkapan kembali lengkap dan diperiksa.",
        conditions,
        returned_at: new Date().toISOString(),
      };

      await client.query(
        `UPDATE bookings
         SET status = 'returned', overdue_disposition='late', overdue_note='',
             return_details = $2,
             returned_at = NOW(),
             version = version + 1,
             updated_at = NOW()
         WHERE id = $1`,
        [bookingId, JSON.stringify(returnDetails)],
      );

      await client.query(
        "INSERT INTO booking_logs (booking_id, action, actor) VALUES ($1, $2, $3)",
        [
          bookingId,
          fee > 0
            ? `Pengembalian selesai · biaya tambahan Rp${fee.toLocaleString("id-ID")} lunas · jaminan dikembalikan`
            : "Pengembalian selesai tepat kondisi · jaminan KTP/SIM dikembalikan",
          user.name,
        ],
      );

      return getBookingById(client, bookingId);
    });
  }

  async getPublicBookingByToken(token, notFoundMessage = "Tautan reservasi tidak ditemukan.") {
    const [booking, settings] = await Promise.all([
      getBookingByToken(pool, token),
      getStoreSettings(pool),
    ]);
    if (!booking) {
      throw new NotFoundError(notFoundMessage);
    }
    return { booking, settings };
  }
}

