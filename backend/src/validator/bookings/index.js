import { validateWithJoi } from "../validatePayload.js";
import {
  CreateBookingPayloadSchema,
  PatchBookingPayloadSchema,
  PaymentPayloadSchema,
  ReturnPayloadSchema,
} from "./schema.js";

export const BookingsValidator = {
  validateCreateBookingPayload: (payload) => validateWithJoi(CreateBookingPayloadSchema, payload),
  validatePatchBookingPayload: (payload) => validateWithJoi(PatchBookingPayloadSchema, payload),
  validatePaymentPayload: (payload) => validateWithJoi(PaymentPayloadSchema, payload),
  validateReturnPayload: (payload) => validateWithJoi(ReturnPayloadSchema, payload),
};

