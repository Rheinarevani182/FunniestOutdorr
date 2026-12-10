import { validateWithJoi } from "../validatePayload.js";
import {
  ChangePasswordPayloadSchema,
  CreateStaffPayloadSchema,
  LoginPayloadSchema,
  RegisterPayloadSchema,
} from "./schema.js";

export const AuthValidator = {
  validateRegisterPayload: (payload) => validateWithJoi(RegisterPayloadSchema, payload),
  validateLoginPayload: (payload) => validateWithJoi(LoginPayloadSchema, payload),
  validateCreateStaffPayload: (payload) => validateWithJoi(CreateStaffPayloadSchema, payload),
  validateChangePasswordPayload: (payload) => validateWithJoi(ChangePasswordPayloadSchema, payload),
};

