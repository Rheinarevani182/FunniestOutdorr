import { Router } from "express";
import { requireAdmin } from "../../middleware/auth.js";

export default function routes(handler) {
  const router = Router();
  router.get("/bootstrap", handler.getBootstrapHandler);
  router.get("/availability", handler.getAvailabilityHandler);
  router.post("/quote", handler.postQuoteHandler);
  router.put("/items", requireAdmin, handler.putItemHandler);
  router.patch("/items/:id/active", requireAdmin, handler.patchItemActiveHandler);
  return router;
}

