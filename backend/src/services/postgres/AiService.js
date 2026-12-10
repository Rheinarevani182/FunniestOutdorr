import { query } from "../../config/db.js";
import { adviseGear, chatWithAssistant, recommendGear, searchCatalog } from "../aiGateway.js";

export class AiService {
  async _logInference({ userId, feature, inputPayload, outputPayload, mode, latencyMs }) {
    try {
      const isFallback = String(mode || "").includes("fallback");
      await query(
        `INSERT INTO ai_inference_logs (
           user_id, feature, input_payload, output_payload, mode, latency_ms, is_fallback
         ) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7)`,
        [
          userId || null,
          feature,
          JSON.stringify(inputPayload),
          JSON.stringify(outputPayload),
          mode || "unknown",
          Math.max(0, Math.round(latencyMs)),
          isFallback,
        ],
      );
    } catch (err) {
      // Non-blocking: inference history logging must never break catalog search or recommendations
      console.warn("[AiService] Gagal menyimpan riwayat inferensi AI:", err?.message || err);
    }
  }

  async searchCatalog(rawQuery, userId = null) {
    const start = performance.now();
    const result = await searchCatalog(rawQuery);
    const latencyMs = performance.now() - start;

    if (String(rawQuery || "").trim()) {
      await this._logInference({
        userId,
        feature: "search",
        inputPayload: { query: String(rawQuery).trim() },
        outputPayload: { ids: result.ids, suggestions: result.suggestions || [] },
        mode: result.mode,
        latencyMs,
      });
    }

    return result;
  }

  async recommendGear(itemIds, limit = 4, userId = null) {
    const start = performance.now();
    const result = await recommendGear(itemIds, limit);
    const latencyMs = performance.now() - start;

    if (Array.isArray(itemIds) && itemIds.length > 0) {
      await this._logInference({
        userId,
        feature: "recommend",
        inputPayload: { item_ids: itemIds, limit },
        outputPayload: { ids: result.ids },
        mode: result.mode,
        latencyMs,
      });
    }

    return result;
  }

  async adviseGear({ mountain, cart_item_ids, duration_days }, userId = null) {
    const start = performance.now();
    const result = await adviseGear(mountain, cart_item_ids, duration_days);
    const latencyMs = performance.now() - start;

    await this._logInference({
      userId,
      feature: "advise",
      inputPayload: { mountain, cart_item_ids, duration_days },
      outputPayload: {
        readiness_score: result.readiness_score,
        missing_critical: result.missing_critical,
      },
      mode: result.mode || "advisor",
      latencyMs,
    });

    return result;
  }

  async chatWithAssistant({ message, history = [] }, userId = null) {
    const start = performance.now();
    const result = await chatWithAssistant(message, history);
    const latencyMs = performance.now() - start;

    await this._logInference({
      userId,
      feature: "chat",
      inputPayload: { message, history_len: history.length },
      outputPayload: {
        mode: result.mode,
        model: result.model || null,
        retrieved_product_ids: result.retrieved_product_ids || [],
      },
      mode: result.mode || "rag-gemini",
      latencyMs,
    });

    return result;
  }

  async getInferenceHistory({ feature = null, limit = 30 } = {}) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
    const params = [];
    let where = "";
    if (feature && ["search", "recommend", "advise", "chat"].includes(feature)) {
      params.push(feature);
      where = `WHERE feature = $1`;
    }
    params.push(safeLimit);

    const { rows } = await query(
      `SELECT id, user_id, feature, input_payload, output_payload, mode, latency_ms, is_fallback, created_at
       FROM ai_inference_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return rows;
  }
}

