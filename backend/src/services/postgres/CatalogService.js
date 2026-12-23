import crypto from "node:crypto";
import { pool, withTransaction } from "../../config/db.js";
import { InvariantError, NotFoundError } from "../../exceptions/index.js";
import { getVariantAvailability } from "../availability.js";
import { calculateQuote, getDefaultTieredPrices, getStoreSettings } from "../pricing.js";

function slugify(text) {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "item"}-${crypto.randomBytes(2).toString("hex")}`;
}

export class CatalogService {
  async fetchCatalogItems(client = pool) {
    await client.query("ALTER TABLE items ADD COLUMN IF NOT EXISTS tiered_prices JSONB");
    const [itemsRes, variantsRes] = await Promise.all([
      client.query(
        `SELECT id, name, category, price, tiered_prices, image, photo_url, description, tags, active
         FROM items
         ORDER BY created_at ASC, name ASC`,
      ),
      client.query(
        `SELECT id, item_id, label, stock, maintenance
         FROM item_variants
         ORDER BY created_at ASC, id ASC`,
      ),
    ]);

    const variantsByItem = new Map();
    for (const v of variantsRes.rows) {
      if (!variantsByItem.has(v.item_id)) variantsByItem.set(v.item_id, []);
      variantsByItem.get(v.item_id).push({
        id: v.id,
        item_id: v.item_id,
        label: v.label,
        stock: Number(v.stock),
        maintenance: Number(v.maintenance),
      });
    }

    return itemsRes.rows.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      price: Number(item.price),
      tiered_prices: Array.isArray(item.tiered_prices) && item.tiered_prices.length > 0
        ? item.tiered_prices.map(Number)
        : getDefaultTieredPrices(item.id),
      image: Number(item.image),
      photo_url: item.photo_url || "",
      description: item.description || "",
      tags: item.tags || "",
      active: item.active ? 1 : 0,
      variants: variantsByItem.get(item.id) || [],
    }));
  }

  async fetchBundles(client = pool) {
    const [bundlesRes, recipeRes] = await Promise.all([
      client.query(
        `SELECT id, name, description, category, image, photo_url, discount_per_day
         FROM bundles
         WHERE active = TRUE
         ORDER BY created_at ASC`,
      ),
      client.query(
        `SELECT bundle_id, variant_id, quantity FROM bundle_items ORDER BY bundle_id, variant_id`,
      ),
    ]);

    const recipeByBundle = new Map();
    for (const r of recipeRes.rows) {
      if (!recipeByBundle.has(r.bundle_id)) recipeByBundle.set(r.bundle_id, []);
      recipeByBundle.get(r.bundle_id).push({
        variant_id: r.variant_id,
        quantity: Number(r.quantity),
      });
    }

    return bundlesRes.rows.map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description || "",
      category: b.category || "Paket",
      image: Number(b.image),
      photo_url: b.photo_url || "",
      discount_per_day: Number(b.discount_per_day),
      recipe: recipeByBundle.get(b.id) || [],
    }));
  }

  async getBootstrap(user) {
    const [items, bundles, settings] = await Promise.all([
      this.fetchCatalogItems(pool),
      this.fetchBundles(pool),
      getStoreSettings(pool),
    ]);

    return {
      user: user || null,
      items,
      bundles,
      settings,
    };
  }

  async getAvailability({ start, end, exclude }) {
    const variants = await getVariantAvailability(pool, {
      startAt: String(start),
      endAt: String(end),
      excludeBookingId: exclude ? String(exclude) : null,
    });
    return { variants };
  }

  async getQuote(payload) {
    return calculateQuote(pool, {
      items: payload.items,
      bundleId: payload.bundle_id,
      startAt: payload.start_at,
      endAt: payload.end_at,
      excludeBookingId: payload.exclude_id || null,
      checkStock: true,
    });
  }

  async setActive(id,active){if(typeof active!=='boolean')throw new InvariantError('Status aktif tidak valid.');return withTransaction(async client=>{await client.query('SELECT id FROM item_variants WHERE item_id=$1 ORDER BY id FOR UPDATE',[id]);const {rows}=await client.query('UPDATE items SET active=$2,updated_at=NOW() WHERE id=$1 RETURNING id,active',[id,active]);if(!rows.length)throw new NotFoundError('Produk tidak ditemukan.');return rows[0];});}
  async upsertItem(payload) {
    for (const v of payload.variants) {
      if (v.maintenance > v.stock) {
        throw new InvariantError(
          `Unit maintenance varian "${v.label}" tidak boleh melebihi total stok.`,
        );
      }
    }

    return withTransaction(async (client) => {
      const itemId = payload.id || slugify(payload.name);

      await client.query("ALTER TABLE items ADD COLUMN IF NOT EXISTS tiered_prices JSONB");
      const tieredJson = Array.isArray(payload.tiered_prices) && payload.tiered_prices.length > 0
        ? JSON.stringify(payload.tiered_prices.map((n) => Math.max(0, Math.round(Number(n) || 0))))
        : null;

      await client.query(
        `INSERT INTO items (id, name, category, price, tiered_prices, image, photo_url, description, tags, active, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, NOW())
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           price = EXCLUDED.price,
           tiered_prices = EXCLUDED.tiered_prices,
           image = EXCLUDED.image,
           photo_url = EXCLUDED.photo_url,
           description = EXCLUDED.description,
           tags = EXCLUDED.tags,
           active = EXCLUDED.active,
           updated_at = NOW()`,
        [
          itemId,
          payload.name,
          payload.category,
          payload.price,
          tieredJson,
          payload.image,
          payload.photo_url,
          payload.description,
          payload.tags,
          payload.active,
        ],
      );

      const savedVariants = [];
      for (const v of payload.variants) {
        const variantId = v.id || `var-${slugify(v.label)}`;
        const { rows } = await client.query(
          `INSERT INTO item_variants (id, item_id, label, stock, maintenance, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (id) DO UPDATE SET
             label = EXCLUDED.label,
             stock = EXCLUDED.stock,
             maintenance = EXCLUDED.maintenance,
             updated_at = NOW()
           RETURNING id, item_id, label, stock, maintenance`,
          [variantId, itemId, v.label, v.stock, v.maintenance],
        );
        savedVariants.push({
          ...rows[0],
          stock: Number(rows[0].stock),
          maintenance: Number(rows[0].maintenance),
        });
      }

      return {
        id: itemId,
        name: payload.name,
        category: payload.category,
        price: payload.price,
        image: payload.image,
        photo_url: payload.photo_url,
        description: payload.description,
        tags: payload.tags,
        active: payload.active ? 1 : 0,
        variants: savedVariants,
      };
    });
  }
}

