import { Response } from "express";
import { ERROR_DICTIONARY } from "../constants/error-codes";

export class AppError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;
  public readonly customMessage?: string;
  public readonly customHint?: string;

  constructor(
    code: keyof typeof ERROR_DICTIONARY | string,
    customMessage?: string,
    customHint?: string
  ) {
    const spec = ERROR_DICTIONARY[code] || ERROR_DICTIONARY.INTERNAL_ERROR;
    super(customMessage || spec.message);
    this.code = spec.code;
    this.httpStatus = spec.httpStatus;
    this.customMessage = customMessage;
    this.customHint = customHint;
  }
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
  });
}
