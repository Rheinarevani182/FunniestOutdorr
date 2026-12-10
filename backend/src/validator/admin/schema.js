import Joi from "joi";

export const SettingsPayloadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  phone: Joi.string().trim().max(30).allow("").optional().default(""),
  address: Joi.string().trim().max(500).allow("").optional().default(""),
  hours: Joi.string().trim().max(160).allow("").optional().default(""),
  instagram: Joi.string().trim().max(300).allow("").optional().default(""),
  tiktok: Joi.string().trim().max(300).allow("").optional().default(""),
  maps: Joi.string().trim().max(500).allow("").optional().default(""),
  bank_name: Joi.string().trim().max(80).allow("").optional().default(""),
  bank_account: Joi.string().trim().max(80).allow("").optional().default(""),
  bank_holder: Joi.string().trim().max(120).allow("").optional().default(""),
  late_daily: Joi.number().integer().min(0).optional().default(0),
  tiers: Joi.array()
    .items(
      Joi.object({
        min_days: Joi.number().integer().min(1).required(),
        factor: Joi.number().min(0.01).max(2).required(),
      }),
    )
    .min(1)
    .required(),
  terms: Joi.string().trim().max(2000).allow("").optional().default(""),
});

