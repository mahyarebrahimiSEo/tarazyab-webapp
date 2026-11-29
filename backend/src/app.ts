import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.config";
import { prisma } from "./config/prisma.config";
import { cacheStore } from "./config/redis-adapter";
import { errorMiddleware } from "./middlewares/error.middleware";
import { pushLiveLog } from "./queues/event.workers";

import { authController } from "./modules/auth/auth.controller";
import { onboardingController } from "./modules/onboarding/onboarding.controller";
import { studentController } from "./modules/student/student.controller";
import { consultantController } from "./modules/consultant/consultant.controller";
import { directorController } from "./modules/director/director.controller";
import { superAdminController } from "./modules/super-admin/super-admin.controller";
import { curriculumController } from "./modules/curriculum/curriculum.controller";

export function createApp() {
  const app = express();

  // Security headers (Doc 04 Section 6.1) — removes X-Powered-By
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "same-site" },
    })
  );

  app.use(
    cors({
      origin: [env.FRONTEND_ORIGIN, "http://127.0.0.1:3000", "http://localhost:3001"],
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: "6mb" }));

  // Request telemetry middleware
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const ms = Date.now() - start;
      if (!req.originalUrl.includes("/health")) {
        pushLiveLog("INFO", "API", `${req.method} ${req.originalUrl} ${res.statusCode} (${ms}ms)`);
      }
    });
    next();
  });

  // Health Check endpoint (Doc 09 Zero-Downtime Readiness Probe)
  app.get("/api/v1/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({
        success: true,
        status: "healthy",
        service: "tarazyab-backend",
        cache: cacheStore.getStats(),
        timestamp: new Date().toISOString(),
      });
    } catch {
      return res.status(503).json({ success: false, status: "degraded" });
    }
  });

  // Layered Domain Modules
  app.use("/api/v1/auth", authController);
  app.use("/api/v1/onboarding", onboardingController);
  app.use("/api/v1/student", studentController);
  app.use("/api/v1/consultant", consultantController);
  app.use("/api/v1/director", directorController);
  app.use("/api/v1/super-admin", superAdminController);
  app.use("/api/v1/curriculum", curriculumController);

  // Global Friendly Error Handler (Doc 06)
  app.use(errorMiddleware);

  return app;
}
