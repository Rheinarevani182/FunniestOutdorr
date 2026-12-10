import { Router } from "express";
import { requireAuth, requireStaff, requireAdmin } from "../../middleware/auth.js";

export default function routes(handler) {
  const router = Router();

  router.get("/bookings", requireStaff, handler.getBookingsHandler);
  router.get("/my-bookings", requireAuth, handler.getMyBookingsHandler);
  router.get("/bookings/:id", requireStaff, handler.getBookingByIdHandler);
  router.post("/bookings", handler.postBookingHandler);
  router.patch("/bookings/:id/overdue", requireAdmin, handler.patchOverdueHandler);
  router.patch("/bookings/:id", requireStaff, handler.patchBookingHandler);
  router.post("/bookings/:id/payment", requireStaff, handler.postPaymentHandler);
  router.post("/bookings/:id/return", requireStaff, handler.postReturnHandler);
  router.get("/booking/:token", handler.getPublicBookingByTokenHandler);
  router.get("/invoice/:token", handler.getPublicInvoiceByTokenHandler);

  return router;
}

