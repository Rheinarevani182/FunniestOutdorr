import { validateWithJoi } from "../validatePayload.js";
import {
  AvailabilityQuerySchema,
  ItemUpsertPayloadSchema,
  QuotePayloadSchema,
} from "./schema.js";

export const CatalogValidator = {
  validateAvailabilityQuery: (query) => validateWithJoi(AvailabilityQuerySchema, query),
  validateQuotePayload: (payload) => validateWithJoi(QuotePayloadSchema, payload),
  validateItemUpsertPayload: (payload) => validateWithJoi(ItemUpsertPayloadSchema, payload),
};

