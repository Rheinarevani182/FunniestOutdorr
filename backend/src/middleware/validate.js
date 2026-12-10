import { InvariantError } from "../exceptions/index.js";

/**
 * Middleware factory for Joi schema validation (Notes-App style).
 * Validates req[source] and throws InvariantError (400) on failure.
 */
export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join("."),
        message: d.message,
      }));
      return next(new InvariantError(error.details[0]?.message || "Data permintaan tidak valid.", details));
    }

    req[source] = value;
    return next();
  };
}
