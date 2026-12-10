import test from "node:test";
import assert from "node:assert/strict";
import {
  AuthenticationError,
  AuthorizationError,
  ClientError,
  ConflictError,
  InvariantError,
  NotFoundError,
} from "../src/exceptions/index.js";
import { AuthValidator } from "../src/validator/auth/index.js";
import { AiValidator } from "../src/validator/ai/index.js";
import { BookingsValidator } from "../src/validator/bookings/index.js";
import { CatalogValidator } from "../src/validator/catalog/index.js";
import { AdminValidator } from "../src/validator/admin/index.js";
import { createApp } from "../src/app.js";

test("Notes-App exception hierarchy maps HTTP status codes properly", () => {
  const inv = new InvariantError("Invalid input");
  const notFound = new NotFoundError("Missing");
  const auth = new AuthenticationError("Unauthorized");
  const authz = new AuthorizationError("Forbidden");
  const conflict = new ConflictError("Duplicate");

  assert.ok(inv instanceof ClientError);
  assert.equal(inv.statusCode, 400);
  assert.equal(notFound.statusCode, 404);
  assert.equal(auth.statusCode, 401);
  assert.equal(authz.statusCode, 403);
  assert.equal(conflict.statusCode, 409);
});

test("Joi validators accept valid payloads and throw InvariantError on invalid payloads", () => {
  const validSearch = AiValidator.validateSearchPayload({ query: "tenda 4 orang" });
  assert.equal(validSearch.query, "tenda 4 orang");

  const validRec = AiValidator.validateRecommendPayload({ item_ids: ["P017"], limit: 4 });
  assert.deepEqual(validRec, { item_ids: ["P017"], limit: 4 });

  assert.throws(
    () => AuthValidator.validateRegisterPayload({ name: "A", email: "bad", password: "123" }),
    InvariantError,
  );

  assert.throws(
    () => CatalogValidator.validateQuotePayload({ items: [], start_at: "", end_at: "" }),
    InvariantError,
  );

  assert.throws(
    () => BookingsValidator.validatePaymentPayload({ amount: 0, method: "cash" }),
    InvariantError,
  );

  const validSettings = AdminValidator.validateSettingsPayload({
    name: "Funniest Outdoor",
    tiers: [{ min_days: 1, factor: 1 }],
  });
  assert.equal(validSettings.name, "Funniest Outdoor");
});

test("createApp builds Express application with Notes-App modules", () => {
  const app = createApp();
  assert.equal(typeof app, "function");
});

