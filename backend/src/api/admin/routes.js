import { Router } from "express";
import { requireAdmin, requireStaff } from "../../middleware/auth.js";

export default function routes(handler) {
  const router = Router();
  router.get("/analytics", requireStaff, handler.getAnalyticsHandler);
  router.put("/settings", requireAdmin, handler.putSettingsHandler);
  return router;
}

