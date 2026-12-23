import Joi from "joi";

export const AvailabilityQuerySchema = Joi.object({
  start: Joi.string().trim().min(1).required().messages({
    "any.required": "Parameter start dan end wajib diisi.",
    "string.empty": "Parameter start dan end wajib diisi.",
  }),
  end: Joi.string().trim().min(1).required().messages({
    "any.required": "Parameter start dan end wajib diisi.",
    "string.empty": "Parameter start dan end wajib diisi.",
  }),
  exclude: Joi.string().allow("", null).optional(),
});

export const QuotePayloadSchema = Joi.object({
  items: Joi.array()
    .items(
      Joi.object({
        variant_id: Joi.string().min(1).required(),
        quantity: Joi.number().integer().min(1).max(100).required(),
      }),
    )
    .min(1)
    .required()
    .messages({
      "array.min": "Pilih minimal satu perlengkapan.",
      "any.required": "Pilih minimal satu perlengkapan.",
    }),
  bundle_id: Joi.string().allow("").optional().default(""),
  start_at: Joi.string().min(1).required(),
  end_at: Joi.string().min(1).required(),
  exclude_id: Joi.string().allow(null, "").optional(),
});

export const ItemUpsertPayloadSchema = Joi.object({
  id: Joi.string().trim().min(1).max(80).optional(),
  name: Joi.string().trim().min(2).max(140).required().messages({
    "string.min": "Nama produk minimal 2 karakter.",
    "any.required": "Nama produk wajib diisi.",
  }),
  category: Joi.string().valid("Tenda", "Carrier", "Sepatu", "Kursi", "Perlengkapan").required(),
  price: Joi.number().integer().min(0).required(),
  tiered_prices: Joi.array().items(Joi.number().integer().min(0)).max(14).allow(null).optional(),
  image: Joi.number().integer().min(0).max(11).default(4),
  photo_url: Joi.string().max(450000).allow("").optional().default(""),
  description: Joi.string().max(2000).allow("").optional().default(""),
  tags: Joi.string().max(500).allow("").optional().default(""),
  active: Joi.alternatives()
    .try(Joi.boolean(), Joi.number())
    .custom((v) => Boolean(v))
    .required(),
  variants: Joi.array()
    .items(
      Joi.object({
        id: Joi.string().trim().min(1).max(80).optional(),
        label: Joi.string().trim().min(1).max(80).required().messages({
          "string.empty": "Label varian wajib diisi.",
          "any.required": "Label varian wajib diisi.",
        }),
        stock: Joi.number().integer().min(0).max(1000).required(),
        maintenance: Joi.number().integer().min(0).max(1000).optional().default(0),
      }),
    )
    .min(1)
    .required()
    .messages({
      "array.min": "Minimal harus memiliki 1 varian.",
    }),
});

