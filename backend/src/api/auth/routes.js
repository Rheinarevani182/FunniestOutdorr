import { Router } from "express";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";

export default function routes(handler) {
  const router = Router();
  router.post("/register", (_req,res)=>res.status(410).json({error:"Reservasi tidak membutuhkan akun."}));
  router.post("/login", handler.postLoginHandler);
  router.post("/logout", handler.postLogoutHandler);
  router.post("/users", requireAdmin, handler.postStaffUserHandler);
  router.post("/password", requireAuth, handler.postChangePasswordHandler);
  return router;
}

