import { env } from "../config/env.js";
import { query } from "../config/db.js";

async function callAiService(endpoint, payload, timeoutMs = env.AI_TIMEOUT_MS) {
  if (!env.AI_SERVICE_URL) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[aiGateway] ${endpoint} merespons HTTP ${res.status}, beralih ke fallback.`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn(`[aiGateway] Gagal memanggil ${endpoint} (${err?.message || err}), beralih ke fallback.`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkAiHealth() {
  if (!env.AI_SERVICE_URL) {
    return { status: "fallback-only", url: null };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(env.AI_TIMEOUT_MS, 800));
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) {
      return { status: "unreachable", url: env.AI_SERVICE_URL };
    }
    const data = await res.json();
    return {
      status: data?.status === "ok" ? "connected" : "degraded",
      url: env.AI_SERVICE_URL,
      search_mode: data?.search_mode || null,
    };
  } catch {
    return { status: "unreachable", url: env.AI_SERVICE_URL };
  } finally {
    clearTimeout(timer);
  }
}

const TEKTOK_PREFERRED_IDS = ["P030", "P029", "P037", "P054", "P035", "P039", "P073"];
const PEMULA_PREFERRED_IDS = ["P015", "P028", "P034", "P042", "P054", "P035", "P037"];
const TEKTOK_EXCLUDED_IDS = new Set([
  "P015", "P016", "P017", "P018", "P019", "P020",
  "P034", "P042", "P043",
  "P045", "P046", "P047", "P048", "P049", "P050", "P051", "P052", "P053",
  "P059", "P060",
]);

export function isTektokIntent(rawQuery) {
  const q = String(rawQuery || "").toLowerCase();
  const hasTektok = ["tektok", "tek-tok", "day hike", "dayhike", "1 hari", "satu hari"].some((k) =>
    q.includes(k),
  );
  const wantsCamp = ["tenda", "camping", "kemah", "menginap", "nginep"].some((k) => q.includes(k));
  return hasTektok && !wantsCamp;
}

export function isPemulaIntent(rawQuery) {
  const q = String(rawQuery || "").toLowerCase();
  return ["pemula", "beginner", "pertama kali", "baru pertama", "pendaki baru", "newbie"].some((k) =>
    q.includes(k),
  );
}

/**
 * Semantic Search Gateway:
 * 1. Tries FastAPI Semantic Search (embedding + pgvector) within AI_TIMEOUT_MS (default 1000ms).
 * 2. Gracefully degrades to PostgreSQL pg_trgm fuzzy/typo search + ILIKE token matching.
 */
export async function searchCatalog(rawQuery) {
  const q = String(rawQuery || "").trim();
  if (!q) {
    return { ids: [], mode: "keyword-fallback", suggestions: [] };
  }

  const tektok = isTektokIntent(q);
  const pemula = isPemulaIntent(q) && !tektok;

  const aiResp = await callAiService("/search", { query: q, top_k: 20 });
  if (aiResp && Array.isArray(aiResp.ids)) {
    let mergedIds = tektok
      ? aiResp.ids.filter((id) => !TEKTOK_EXCLUDED_IDS.has(id))
      : [...aiResp.ids];

    // Hybrid recall boost: untuk kueri singkat/kategori (1-2 kata seperti "tenda", "carrier"),
    // lengkapi hasil neural dengan produk di DB yang nama/kategorinya cocok persis agar tidak ada yang terpotong.
    const qLower = q.toLowerCase();
    const qWords = qLower.split(/\s+/).filter(Boolean);
    if (!tektok && qWords.length >= 1 && qWords.length <= 2 && qLower.length >= 3) {
      const { rows: exactRows } = await query(
        `SELECT id FROM items
         WHERE active = TRUE
           AND (LOWER(name) LIKE '%' || $1 || '%' OR LOWER(category) LIKE '%' || $1 || '%')
         ORDER BY name ASC`,
        [qLower],
      );
      const seen = new Set(mergedIds);
      for (const r of exactRows) {
        if (!seen.has(r.id)) {
          mergedIds.push(r.id);
          seen.add(r.id);
        }
      }
    }

    return {
      ids: mergedIds,
      mode: aiResp.mode || "semantic",
      suggestions: Array.isArray(aiResp.suggestions) ? aiResp.suggestions : [],
    };
  }

  // Domain-aware fallback for "tektok" (day-hike 1 hari) so PostgreSQL fallback never returns tents
  if (tektok) {
    const { rows } = await query(
      `SELECT id FROM items
       WHERE active = TRUE
         AND id = ANY($1::text[])`,
      [TEKTOK_PREFERRED_IDS],
    );
    if (rows.length > 0) {
      const existingSet = new Set(rows.map((r) => r.id));
      const ordered = TEKTOK_PREFERRED_IDS.filter((id) => existingSet.has(id)).slice(0, 5);
      return {
        ids: ordered,
        mode: "keyword-fallback",
        suggestions: [],
      };
    }
    // Fallback for default seed IDs (non-CSV)
    const { rows: seedRows } = await query(
      `SELECT id FROM items
       WHERE active = TRUE
         AND category <> 'Tenda'
         AND (
           LOWER(name || ' ' || tags) ~ '(hydropack|daypack|trekking pole|headlamp|sepatu|jaket|carrier)'
         )
       ORDER BY price ASC
       LIMIT 5`,
    );
    return {
      ids: seedRows.map((r) => r.id),
      mode: "keyword-fallback",
      suggestions: [],
    };
  }

  // Domain-aware fallback for "pemula" (pendaki pemula)
  if (pemula) {
    const { rows } = await query(
      `SELECT id FROM items
       WHERE active = TRUE
         AND id = ANY($1::text[])`,
      [PEMULA_PREFERRED_IDS],
    );
    if (rows.length > 0) {
      const existingSet = new Set(rows.map((r) => r.id));
      return {
        ids: PEMULA_PREFERRED_IDS.filter((id) => existingSet.has(id)).slice(0, 6),
        mode: "keyword-fallback",
        suggestions: [],
      };
    }
  }

  // Fallback 1: PostgreSQL pg_trgm (typo-tolerant) + ILIKE
  const tokens = q
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 8);

  try {
    const { rows } = await query(
      `SELECT
         id,
         name,
         GREATEST(
           similarity(LOWER(name), LOWER($1)),
           similarity(LOWER(tags), LOWER($1)),
           similarity(LOWER(category || ' ' || name || ' ' || tags), LOWER($1))
         ) AS sim,
         CASE
           WHEN LOWER(name) LIKE '%' || LOWER($1) || '%' THEN 2.0
           WHEN LOWER(tags || ' ' || description) LIKE '%' || LOWER($1) || '%' THEN 1.2
           ELSE 0.0
         END AS exact_boost
       FROM items
       WHERE active = TRUE
       ORDER BY (exact_boost + sim) DESC, name ASC`,
      [q],
    );

    const tokenMatches = await query(
      `SELECT id, name, category, tags, description FROM items WHERE active = TRUE`,
    );

    const scoreMap = new Map();
    for (const r of rows) {
      const score = Number(r.exact_boost) + Number(r.sim);
      if (score >= 0.14) {
        scoreMap.set(r.id, { id: r.id, name: r.name, score });
      }
    }

    for (const item of tokenMatches.rows) {
      const hay = `${item.name} ${item.category} ${item.tags} ${item.description}`.toLowerCase();
      let hits = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) hits += 1;
      }
      if (hits > 0) {
        const prev = scoreMap.get(item.id) || { id: item.id, name: item.name, score: 0 };
        prev.score += hits * 0.6;
        scoreMap.set(item.id, prev);
      }
    }

    const ranked = [...scoreMap.values()].sort((a, b) => b.score - a.score);
    const suggestions = ranked.length && ranked[0].score < 1.0
      ? ranked.slice(0, 3).map((r) => r.name)
      : [];

    return {
      ids: ranked.map((r) => r.id),
      mode: "keyword-fallback",
      suggestions,
    };
  } catch {
    // Fallback 2: Pure SQL ILIKE (when pg_trgm extension is not enabled)
    const { rows } = await query(
      `SELECT id, name, category, tags, description FROM items WHERE active = TRUE`,
    );
    const needle = q.toLowerCase();
    const scored = rows
      .map((item) => {
        const hay = `${item.name} ${item.category} ${item.tags} ${item.description}`.toLowerCase();
        let score = 0;
        if (item.name.toLowerCase().includes(needle)) score += 3;
        if (hay.includes(needle)) score += 1.5;
        for (const tok of tokens) {
          if (hay.includes(tok)) score += 0.6;
        }
        return { id: item.id, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    return {
      ids: scored.map((x) => x.id),
      mode: "keyword-fallback",
      suggestions: [],
    };
  }
}

/**
 * Gear Bundling Recommendation Gateway:
 * 1. Tries FastAPI Recommender (Two-Tower / Co-occurrence ML model) within AI_TIMEOUT_MS.
 * 2. Gracefully degrades to PostgreSQL co-occurrence + complementary popular gear
 *    (filtering out items already in cart and same-category substitutes like another tent).
 */
export async function recommendGear(itemIds, limit = 4) {
  const uniqueIds = [...new Set((itemIds || []).filter(Boolean))];
  if (!uniqueIds.length) {
    return { ids: [], mode: "cooccurrence-fallback" };
  }

  const aiResp = await callAiService("/recommend", { item_ids: uniqueIds, top_k: limit });
  if (aiResp && Array.isArray(aiResp.ids)) {
    const filteredAiIds = aiResp.ids.filter((id) => !uniqueIds.includes(id)).slice(0, limit);
    if (filteredAiIds.length > 0) {
      return {
        ids: filteredAiIds,
        mode: aiResp.mode || "ml-recommender",
      };
    }
  }

  // Determine categories of items currently in cart to avoid recommending substitutes
  const cartCatRes = await query(
    "SELECT DISTINCT category FROM items WHERE id = ANY($1) AND category <> 'Perlengkapan'",
    [uniqueIds],
  );
  const blockedCategories = cartCatRes.rows.map((r) => r.category);

  // Co-occurrence from historical non-cancelled bookings
  const coocRes = await query(
    `SELECT
       bi2.item_id AS id,
       COUNT(DISTINCT bi2.booking_id)::int AS cooc_count
     FROM booking_items bi1
     JOIN booking_items bi2 ON bi1.booking_id = bi2.booking_id
     JOIN bookings b ON b.id = bi1.booking_id
     JOIN items i2 ON i2.id = bi2.item_id
     WHERE bi1.item_id = ANY($1)
       AND NOT (bi2.item_id = ANY($1))
       AND b.status <> 'cancelled'
       AND i2.active = TRUE
       AND (COALESCE(array_length($2::text[], 1), 0) = 0 OR NOT (i2.category = ANY($2::text[])))
     GROUP BY bi2.item_id
     ORDER BY cooc_count DESC
     LIMIT $3`,
    [uniqueIds, blockedCategories, limit],
  );

  const recommended = coocRes.rows.map((r) => r.id);

  // Fill remaining slots with popular complementary items (prioritizing Perlengkapan)
  if (recommended.length < limit) {
    const excludeIds = [...uniqueIds, ...recommended];
    const remaining = limit - recommended.length;
    const popRes = await query(
      `SELECT
         i.id,
         COALESCE(SUM(bi.quantity), 0)::int AS total_qty,
         CASE WHEN i.category = 'Perlengkapan' THEN 1 ELSE 0 END AS comp_priority
       FROM items i
       LEFT JOIN booking_items bi ON bi.item_id = i.id
       LEFT JOIN bookings b ON b.id = bi.booking_id AND b.status <> 'cancelled'
       WHERE i.active = TRUE
         AND NOT (i.id = ANY($1))
         AND (COALESCE(array_length($2::text[], 1), 0) = 0 OR NOT (i.category = ANY($2::text[])))
       GROUP BY i.id, i.category
       ORDER BY total_qty DESC, comp_priority DESC, i.price ASC
       LIMIT $3`,
      [excludeIds, blockedCategories, remaining],
    );
    for (const row of popRes.rows) {
      recommended.push(row.id);
    }
  }

  return {
    ids: recommended.slice(0, limit),
    mode: "cooccurrence-fallback",
  };
}

/**
 * Gear Safety Advisor Gateway:
 * 1. Tries FastAPI /advise endpoint within AI_TIMEOUT_MS.
 * 2. Gracefully degrades to a deterministic readiness check if AI Service is unavailable.
 */
export async function adviseGear(mountain = "Gunung Penanggungan", cartItemIds = [], durationDays = 1) {
  const cleanIds = [...new Set((cartItemIds || []).filter(Boolean))];
  const aiResp = await callAiService("/advise", {
    mountain,
    cart_item_ids: cleanIds,
    duration_days: durationDays,
  });
  if (aiResp && typeof aiResp.readiness_score === "number") {
    return aiResp;
  }

  // Fallback readiness assessment from PostgreSQL item categories
  const { rows } = cleanIds.length
    ? await query("SELECT id, name, category FROM items WHERE id = ANY($1)", [cleanIds])
    : { rows: [] };
  const categories = new Set(rows.map((r) => r.category));
  const missingCritical = [];
  if (!categories.has("Tenda")) missingCritical.push("Tenda / shelter");
  if (!categories.has("Carrier")) missingCritical.push("Tas Carrier / Daypack");
  if (!categories.has("Perlengkapan")) missingCritical.push("Perlengkapan tidur / penerangan");

  const readinessScore = Math.max(25, Math.min(95, 100 - missingCritical.length * 25));
  return {
    mountain,
    trip_type: durationDays >= 2 ? "Pendakian Menginap" : "Tektok / Harian",
    mode: "advisor-fallback",
    readiness_score: readinessScore,
    missing_critical: missingCritical,
    warnings: missingCritical.length
      ? [`Beberapa kategori perlengkapan penting belum ada di keranjang untuk ${mountain}.`]
      : [],
    tips: [
      `Sesuaikan kapasitas air dan logistik untuk durasi ${durationDays} hari.`,
      "Periksa ulang kelengkapan pasak, frame tenda, dan baterai headlamp sebelum berangkat.",
    ],
    note: "Penilaian menggunakan mode fallback lokal karena layanan AI sedang tidak terjangkau.",
  };
}

/**
 * Hybrid RAG Chatbot Gateway (Gemini 3.8 Flash + Semantic Retrieval):
 * 1. Calls FastAPI POST /chat with 25s timeout (LLM generation).
 * 2. Gracefully degrades to local PostgreSQL catalog search summary if AI Service is offline.
 */
export async function chatWithAssistant(message, history = []) {
  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) {
    return {
      answer: "Halo! Tanyakan kebutuhan perlengkapan pendakian, harga sewa, atau cara reservasi di Funniest Outdoor.",
      model: null,
      mode: "chat-fallback",
      warning: null,
      retrieved_product_ids: [],
    };
  }

  const aiResp = await callAiService("/chat", { message: cleanMsg, history }, 45000);
  if (aiResp && typeof aiResp.answer === "string") {
    return aiResp;
  }

  // Smart FAQ fallback so core store info stays accurate even if Gemini times out
  const qLower = cleanMsg.toLowerCase();
  const faqAnswer = /\b(siapa|nama kamu|kamu siapa|apakah.*online)\b/.test(qLower)
    ? "Halo! Aku FUNO AI, asisten virtual resmi Funniest Outdoor. Aku siap membantu informasi katalog alat, paket hemat, lokasi basecamp, serta alur reservasi tanpa akun."
    : /\b(alamat|lokasi|tempat|dimana|di mana|basecamp|jam buka|operasional|buka jam|tutup jam)\b/.test(qLower)
      ? "Basecamp Funniest Outdoor beralamat di Jl. Tambak Asri No.154, Morokrembangan, Kec. Krembangan, Surabaya, Jawa Timur 60178, Indonesia.\n\nJam operasional: Setiap hari pukul 08.00 – 21.00 WIB. Pengambilan dan pengembalian alat dilakukan langsung di basecamp sesuai jadwal reservasi. Untuk bantuan cepat, kamu juga bisa klik tombol WhatsApp (0859-5980-9415)."
      : /\b(alur|cara pesan|cara sewa|cara reservasi|langkah|booking|daftar|login|akun)\b/.test(qLower)
        ? "Alur pemesanan di Funniest Outdoor tidak perlu daftar atau login akun:\n1. Pilih tanggal ambil & kembali di website untuk cek stok tersedia, lalu masukkan alat/paket ke keranjang.\n2. Buka halaman Keranjang/Reservasi, isi nama & nomor WhatsApp aktif lalu kirim reservasi langsung tanpa akun.\n3. Bayar DP 50% agar admin memverifikasi dan resmi menahan (keep) stok barangmu.\n4. Kamu akan mendapatkan tautan nota digital & kode booking untuk melacak status sewa kapan saja di menu Lacak Sewa.\n5. Datang ke basecamp sesuai jadwal, lunasi sisa sewa, dan serahkan KTP/SIM asli sebagai jaminan."
        : /\b(lacak|cek status|nota|struk|kode booking)\b/.test(qLower)
          ? "Setelah membuat reservasi dan membayar DP, kamu selalu dapat melacak status sewa, verifikasi DP, dan melihat nota digital kapan saja melalui tautan (link) nota yang didapatkan atau dengan memasukkan kode booking di menu Lacak Sewa pada website."
          : /\b(dp|uang muka|jaminan|ktp|sim|denda|terlambat|telat)\b/.test(qLower)
            ? "Ketentuan sewa Funniest Outdoor:\n- DP 50% dari biaya sewa diperlukan agar stok resmi di-keep setelah diverifikasi admin.\n- Tanpa deposit uang; cukup serahkan KTP/SIM asli sebagai jaminan saat pengambilan di basecamp.\n- Sisa biaya sewa dilunasi saat pengambilan, dan biaya keterlambatan mengikuti tarif harian barang per hari keterlambatan."
            : null;
  if (faqAnswer) {
    return {
      answer: faqAnswer,
      model: null,
      mode: "faq-fallback",
      warning: "Dijawab menggunakan basis data FAQ resmi toko (AI generatif sedang sibuk/timeout).",
      retrieved_product_ids: [],
    };
  }

  // Fallback: cari kandidat produk relevan dari PostgreSQL
  const searchRes = await searchCatalog(cleanMsg);
  const topIds = (searchRes.ids || []).slice(0, 4);
  if (topIds.length > 0) {
    const { rows } = await query(
      "SELECT id, name, price FROM items WHERE id = ANY($1::text[]) AND active = TRUE",
      [topIds],
    );
    const listText = rows
      .map((r) => `- ${r.name} (Rp${Number(r.price).toLocaleString("id-ID")}/hari)`)
      .join("\n");
    return {
      answer: `Layanan AI Chatbot sedang offline. Berikut perlengkapan relevan di katalog kami:\n${listText}\n\nSilakan pilih di halaman Katalog atau hubungi admin via WhatsApp untuk info stok & DP 50%.`,
      model: null,
      mode: "chat-fallback",
      warning: "AI Service tidak terjangkau — menampilkan fallback katalog lokal.",
      retrieved_product_ids: rows.map((r) => r.id),
    };
  }

  return {
    answer:
      "Maaf, layanan AI Chatbot sedang tidak tersedia saat ini. Anda tetap bisa mencari alat di menu Katalog atau langsung klik Tanya Admin via WhatsApp.",
    model: null,
    mode: "chat-fallback",
    warning: "AI Service tidak terjangkau.",
    retrieved_product_ids: [],
  };
}
