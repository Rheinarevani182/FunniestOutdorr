import { Router } from "express";

export default function routes(handler) {
  const router = Router();
  router.get("/health", handler.getHealthHandler);
  router.get("/openapi.json", handler.getOpenApiHandler);
  return router;
}

