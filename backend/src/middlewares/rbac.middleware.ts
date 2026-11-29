import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/api-response.util";
import { AuthUserPayload } from "./auth.middleware";

type RoleType = AuthUserPayload["role"];

export function requireRoles(...allowedRoles: RoleType[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) return next(new AppError("SESSION_EXPIRED"));
    if (allowedRoles.includes(user.role)) return next();
    return next(new AppError("FORBIDDEN"));
  };
}

/**
 * Hybrid Director-Consultant Assertion (Doc 04 Section 2.2)
 * Allows active Consultants AND Directors who have isAlsoConsultant = true
 */
export function requireConsultantOrHybridDirector(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const user = req.user;
  if (!user) return next(new AppError("SESSION_EXPIRED"));

  const isAuthorized =
    user.role === "CONSULTANT" ||
    (user.role === "INSTITUTE_DIRECTOR" && user.isAlsoConsultant) ||
    user.role === "SUPER_ADMIN";

  if (!isAuthorized) {
    return next(new AppError("FORBIDDEN"));
  }
  return next();
}

export function requireTenantScope(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  if (!req.user) return next(new AppError("SESSION_EXPIRED"));
  if (req.user.role !== "SUPER_ADMIN" && !req.tenantId) {
    return next(new AppError("FORBIDDEN"));
  }
  return next();
}
