import Joi from "joi";

const lineSchema = Joi.object({
  variant_id: Joi.string().min(1).required(),
  quantity: Joi.number().integer().min(1).max(100).required(),
});

export const CreateBookingPayloadSchema = Joi.object({
  customer_name: Joi.string().trim().min(2).max(100).required().messages({
    "string.min": "Nama pelanggan minimal 2 karakter.",
    "any.required": "Nama pelanggan wajib diisi.",
  }),
  phone: Joi.string().trim().min(9).max(30).required().messages({
    "string.min": "Nomor WhatsApp wajib diisi.",
    "any.required": "Nomor WhatsApp wajib diisi.",
  }),
  address: Joi.string().trim().max(500).allow("").optional().default(""),
  identity_type: Joi.string().valid("KTP", "SIM").optional().default("KTP"),
  note: Joi.string().trim().max(1000).allow("").optional().default(""),
  start_at: Joi.string().min(1).required(),
  end_at: Joi.string().min(1).required(),
  items: Joi.array().items(lineSchema).min(1).max(100).required().messages({
    "array.min": "Pilih minimal satu perlengkapan.",
  }),
  bundle_id: Joi.string().allow("").optional().default(""),
  source: Joi.string().valid("web", "pos").optional().default("web"),
});

export const PatchBookingPayloadSchema = Joi.object({
  customer_name: Joi.string().trim().min(2).max(100).optional(),
  phone: Joi.string().trim().min(9).max(30).optional(),
  address: Joi.string().trim().max(500).allow("").optional(),
  identity_type: Joi.string().valid("KTP", "SIM").optional(),
  note: Joi.string().trim().max(1000).allow("").optional(),
  start_at: Joi.string().optional(),
  end_at: Joi.string().optional(),
  items: Joi.array().items(lineSchema).min(1).max(100).optional(),
  bundle_id: Joi.string().allow("").optional(),
  version: Joi.number().integer().min(1).optional(),
  status: Joi.string().valid("confirmed", "rented", "cancelled").optional(),
  refund_confirmed: Joi.boolean().optional(),
  collateral_received: Joi.boolean().optional(),
});

export const PaymentPayloadSchema = Joi.object({
  amount: Joi.number().integer().min(1).required().messages({
    "number.min": "Nominal pembayaran harus lebih dari 0.",
    "any.required": "Nominal pembayaran wajib diisi.",
  }),
  method: Joi.string().valid("transfer", "cash").required(),
});

export const ReturnPayloadSchema = Joi.object({
  fee_breakdown: Joi.object({late:Joi.number().integer().min(0).required(),damage:Joi.number().integer().min(0).required(),other:Joi.number().integer().min(0).required()}).optional(),
  fee: Joi.number().integer().min(0).default(0),
  note: Joi.string().trim().max(1000).allow("").optional().default(""),
  conditions: Joi.object().pattern(Joi.string(), Joi.boolean()).default({}),
  settled: Joi.boolean().required(),
  identity_returned: Joi.boolean().required(),
});

