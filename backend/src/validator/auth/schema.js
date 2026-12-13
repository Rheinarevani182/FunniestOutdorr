import Joi from "joi";

const usernameRule = Joi.string()
  .trim()
  .lowercase()
  .min(3)
  .max(30)
  .pattern(/^[a-z0-9._-]+$/)
  .required()
  .messages({
    "string.min": "Username minimal 3 karakter.",
    "string.max": "Username maksimal 30 karakter.",
    "string.pattern.base": "Username hanya boleh huruf, angka, titik, garis bawah, dan strip.",
    "string.empty": "Username wajib diisi.",
    "any.required": "Username wajib diisi.",
  });

export const RegisterPayloadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.min": "Nama minimal 2 karakter.",
    "string.max": "Nama maksimal 100 karakter.",
    "any.required": "Nama wajib diisi.",
  }),
  email: Joi.string().trim().email().max(160).required().messages({
    "string.email": "Format email tidak valid.",
    "any.required": "Email wajib diisi.",
  }),
  password: Joi.string().min(10).max(128).required().messages({
    "string.min": "Kata sandi minimal 10 karakter.",
    "string.max": "Kata sandi maksimal 128 karakter.",
    "any.required": "Kata sandi wajib diisi.",
  }),
});

export const LoginPayloadSchema = Joi.object({
  username: Joi.string().trim().lowercase().min(1).required().messages({
    "string.empty": "Username wajib diisi.",
    "any.required": "Username wajib diisi.",
  }),
  password: Joi.string().min(1).required().messages({
    "string.empty": "Kata sandi wajib diisi.",
    "any.required": "Kata sandi wajib diisi.",
  }),
});

export const CreateStaffPayloadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.min": "Nama staf minimal 2 karakter.",
    "any.required": "Nama staf wajib diisi.",
  }),
  username: usernameRule,
  password: Joi.string().min(10).max(128).required().messages({
    "string.min": "Kata sandi minimal 10 karakter.",
    "any.required": "Kata sandi wajib diisi.",
  }),
  role: Joi.string().valid("cashier", "admin").default("cashier"),
});

export const ChangePasswordPayloadSchema = Joi.object({
  current: Joi.string().min(1).required().messages({
    "string.empty": "Kata sandi saat ini wajib diisi.",
    "any.required": "Kata sandi saat ini wajib diisi.",
  }),
  next: Joi.string().min(10).max(128).required().messages({
    "string.min": "Kata sandi baru minimal 10 karakter.",
    "any.required": "Kata sandi baru wajib diisi.",
  }),
});