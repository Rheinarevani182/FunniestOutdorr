import Joi from "joi";

export const SearchPayloadSchema = Joi.object({
  query: Joi.string().max(300).allow("").default(""),
});

export const RecommendPayloadSchema = Joi.object({
  item_ids: Joi.array().items(Joi.string().min(1)).max(50).default([]),
  limit: Joi.number().integer().min(1).max(12).optional().default(4),
});

export const AdvisePayloadSchema = Joi.object({
  mountain: Joi.string().trim().min(2).max(120).default("Gunung Penanggungan"),
  cart_item_ids: Joi.array().items(Joi.string().min(1)).max(50).default([]),
  duration_days: Joi.number().integer().min(1).max(14).default(1),
});

