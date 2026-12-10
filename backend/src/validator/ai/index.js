import { validateWithJoi } from "../validatePayload.js";
import {
  AdvisePayloadSchema,
  RecommendPayloadSchema,
  SearchPayloadSchema,
} from "./schema.js";

export const AiValidator = {
  validateSearchPayload: (payload) => validateWithJoi(SearchPayloadSchema, payload),
  validateRecommendPayload: (payload) => validateWithJoi(RecommendPayloadSchema, payload),
  validateAdvisePayload: (payload) => validateWithJoi(AdvisePayloadSchema, payload),
};

