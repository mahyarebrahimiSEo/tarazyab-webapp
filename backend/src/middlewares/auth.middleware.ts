import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.config";
import { cacheStore } from "../config/redis-adapter";
import { AppError } from "../utils/api-response.util";

export interface AuthUserPayload {
  userId: string;
  username: string;
  phone: string;
  fullName: string;
  role: "SUPER_ADMIN" | "INSTITUTE_DIRECTOR" | "CONSULTANT" | "STUDENT";
  instituteId: string | null;
  isAlsoConsultant: boolean;
  hasCompletedOnboarding: boolean;
  jti: string;
  impersonatedBy?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
      tenantId?: string | null;
    }
  }
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const cookieToken = req.cookies?.tarazyab_access_token;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7)
        : undefined;

    const token = cookieToken || bearerToken;
    if (!token) {
      return next(new AppError("SESSION_EXPIRED"));
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUserPayload;
    const isBlacklisted = await cacheStore.get(`blacklist:jti:${decoded.jti}`);
    if (isBlacklisted) {
      return next(new AppError("SESSION_EXPIRED"));
    }

    req.user = decoded;
    req.tenantId = decoded.instituteId ?? null;
    return next();
  } catch {
    return next(new AppError("SESSION_EXPIRED"));
  }
}
