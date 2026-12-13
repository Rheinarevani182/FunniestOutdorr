import { pool, withTransaction } from "../config/db.js";

const DUMMY_ITEM_IDS = [
  "tenda-dome-4p",
  "tenda-dome-2p",
  "carrier-60l",
  "sepatu-hiking",
  "kursi-lipat",
  "matras-foil",
  "sleeping-bag",
  "kompor-portable",
  "nesting-cookset",
  "headlamp-led",
  "trekking-pole",
  "flysheet-3x4",
];

const DUMMY_BUNDLE_IDS = ["camping4", "hiker", "rest"];

async function cleanup() {
  await withTransaction(async (client) => {
    const { rows: realCheck } = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM items WHERE id LIKE 'P%'",
    );
    if (realCheck[0].cnt < 20) {
      console.log("Katalog asli (P015-P078) belum di-import. Cleanup dibatalkan agar katalog tidak kosong.");
      return;
    }

    // Hapus dummy items yang belum pernah direferensikan di booking_items; nonaktifkan sisanya
    const delItems = await client.query(
      `DELETE FROM items
       WHERE id = ANY($1::text[])
         AND id NOT IN (SELECT DISTINCT item_id FROM booking_items)`,
      [DUMMY_ITEM_IDS],
    );
    const deactItems = await client.query(
      `UPDATE items SET active = FALSE, updated_at = NOW()
       WHERE id = ANY($1::text[])`,
      [DUMMY_ITEM_IDS],
    );

    const delBundles = await client.query(
      `DELETE FROM bundles
       WHERE id = ANY($1::text[])
         AND id NOT IN (SELECT DISTINCT bundle_id FROM bookings WHERE bundle_id IS NOT NULL)`,
      [DUMMY_BUNDLE_IDS],
    );
    await client.query(
      `UPDATE bundles SET active = FALSE WHERE id = ANY($1::text[])`,
      [DUMMY_BUNDLE_IDS],
    );

    // Rapikan deskripsi paket otomatis yang berulang ("Paket sewa Paket Grill A (Paket Grill)")
    await client.query(
      `UPDATE bundles
       SET description = 'Paket perlengkapan outdoor siap pakai — lebih praktis dan hemat dibanding sewa satuan.'
       WHERE description LIKE 'Paket sewa Paket %'`,
    );

    console.log(
      `Cleanup selesai: ${delItems.rowCount} dummy item dihapus, ${deactItems.rowCount} dinonaktifkan, ${delBundles.rowCount} dummy paket dihapus.`,
    );
  });

  await pool.end();
}

cleanup().catch((err) => {
  console.error("Cleanup gagal:", err.message);
  process.exit(1);
});
