import { Router } from "express";
import { requireStaff } from "../../middleware/auth.js";

export default function routes(handler) {
  const router = Router();
  router.post("/search", handler.postSearchHandler);
  router.post("/recommend", handler.postRecommendHandler);
  router.post("/advise", handler.postAdviseHandler);
  router.post("/chat", handler.postChatHandler);
  router.get("/ai/history", requireStaff, handler.getHistoryHandler);
  return router;
}

