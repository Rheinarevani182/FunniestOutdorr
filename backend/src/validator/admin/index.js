import { validateWithJoi } from "../validatePayload.js";
import { SettingsPayloadSchema } from "./schema.js";

export const AdminValidator = {
  validateSettingsPayload: (payload) => validateWithJoi(SettingsPayloadSchema, payload),
};

