import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { attachUser } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

// Services (PostgreSQL + AI Gateway)
import { AuthService } from "./services/postgres/AuthService.js";
import { CatalogService } from "./services/postgres/CatalogService.js";
import { AiService } from "./services/postgres/AiService.js";
import { BookingsService } from "./services/postgres/BookingsService.js";
import { AdminService } from "./services/postgres/AdminService.js";

// Joi Validators
import { AuthValidator } from "./validator/auth/index.js";
import { CatalogValidator } from "./validator/catalog/index.js";
import { AiValidator } from "./validator/ai/index.js";
import { BookingsValidator } from "./validator/bookings/index.js";
import { AdminValidator } from "./validator/admin/index.js";

// Notes-App Style API Modules (handler + routes + index)
import { createHealthRouter } from "./api/health/index.js";
import { createAuthRouter } from "./api/auth/index.js";
import { createCatalogRouter } from "./api/catalog/index.js";
import { createAiRouter } from "./api/ai/index.js";
import { createBookingsRouter } from "./api/bookings/index.js";
import { createAdminRouter } from "./api/admin/index.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use("/api", (_req,res,next)=>{res.set("Cache-Control","no-store");next();});
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  // Allow base64 compressed product photos up to 1MB
  app.use(express.json({ limit: "1mb" }));

  // Instantiate services
  const authService = new AuthService();
  const catalogService = new CatalogService();
  const aiService = new AiService();
  const bookingsService = new BookingsService();
  const adminService = new AdminService();

  // Build versioned API router (/api/v1)
  const v1Router = express.Router();
  v1Router.use(attachUser);
  v1Router.use(createHealthRouter());
  v1Router.use(createAuthRouter({ service: authService, validator: AuthValidator }));
  v1Router.use(createCatalogRouter({ service: catalogService, validator: CatalogValidator }));
  v1Router.use(createAiRouter({ service: aiService, validator: AiValidator }));
  v1Router.use(createBookingsRouter({ service: bookingsService, validator: BookingsValidator }));
  v1Router.use(createAdminRouter({ service: adminService, validator: AdminValidator }));

  // Primary RESTful convention: /api/v1/*
  app.use("/api/v1", v1Router);
  // Backward-compatible alias for legacy /api/* callers & CI smoke tests
  app.use("/api", v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
