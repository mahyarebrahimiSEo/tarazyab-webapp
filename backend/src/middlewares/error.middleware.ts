import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { ERROR_DICTIONARY } from "../constants/error-codes";
import { AppError } from "../utils/api-response.util";
import { generateTrackingCode } from "../utils/tracking-code.util";
import { prisma } from "../config/prisma.config";
import { pushLiveLog } from "../queues/event.workers";

/**
 * Doc 06: Global Friendly Error Handler + Live Super-Admin Telemetry Recorder
 */
export async function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const ticketId = generateTrackingCode();
  let spec = ERROR_DICTIONARY.INTERNAL_ERROR;
  let customMessage: string | undefined;
  let customHint: string | undefined;
  let stackTrace: string | undefined;

  if (err instanceof AppError) {
    spec = ERROR_DICTIONARY[err.code] || ERROR_DICTIONARY.INTERNAL_ERROR;
    customMessage = err.customMessage;
    customHint = err.customHint;
    stackTrace = err.stack;
  } else if (err instanceof ZodError) {
    spec = ERROR_DICTIONARY.VALIDATION_ERROR;
    const firstIssue = err.issues[0];
    if (firstIssue?.message) customHint = firstIssue.message;
    stackTrace = JSON.stringify(err.issues);
  } else if (err instanceof Error) {
    stackTrace = err.stack || err.message;
  }

  const level = spec.httpStatus >= 500 ? "ERROR" : "WARN";
  pushLiveLog(level, "HTTP", `${req.method} ${req.originalUrl} -> ${spec.code} (${ticketId})`, {
    userId: req.user?.userId,
    status: spec.httpStatus,
  });

  // Persist non-trivial errors into ErrorTelemetryLog for Super Admin Console
  if (spec.httpStatus >= 400 && spec.code !== "SESSION_EXPIRED") {
    try {
      await prisma.errorTelemetryLog.create({
        data: {
          ticketId,
          level,
          code: spec.code,
          httpMethod: req.method,
          path: req.originalUrl,
          userId: req.user?.userId || null,
          instituteId: req.tenantId || null,
          userMessage: customMessage || spec.message,
          stackTrace: stackTrace?.slice(0, 2000) || null,
        },
      });
    } catch {
      // Avoid cascading failure if logging fails
    }
  }

  return res.status(spec.httpStatus).json({
    success: false,
    code: spec.code,
    ticketId,
    message: customMessage || spec.message,
    hint: customHint || spec.hint,
    action: spec.action,
    supportAvailable: true,
  });
}
