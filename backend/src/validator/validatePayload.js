import { InvariantError } from "../exceptions/index.js";

export function validateWithJoi(schema, payload) {
  const { error, value } = schema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join("."),
      message: d.message,
    }));
    throw new InvariantError(
      error.details[0]?.message || "Data permintaan tidak valid.",
      details,
    );
  }

  return value;
}
