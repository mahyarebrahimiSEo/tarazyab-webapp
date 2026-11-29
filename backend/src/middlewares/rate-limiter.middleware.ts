import { Request, Response, NextFunction } from "express";
import { cacheStore } from "../config/redis-adapter";
import { AppError } from "../utils/api-response.util";

export function rateLimiter(prefix: string, maxRequests: number, windowSeconds: number) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || "127.0.0.1";
      const key = `rl:${prefix}:${ip}`;
      const count = await cacheStore.incr(key, windowSeconds);
      if (count > maxRequests) {
        return next(new AppError("RATE_LIMITED"));
      }
      return next();
    } catch {
      return next();
    }
  };
}
