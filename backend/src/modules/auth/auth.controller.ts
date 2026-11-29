import { Request, Response, NextFunction, Router } from "express";
import { loginPasswordSchema, otpRequestSchema, otpVerifySchema, supportTicketSchema } from "../../dtos/schemas.dto";
import { sendSuccess } from "../../utils/api-response.util";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { rateLimiter } from "../../middlewares/rate-limiter.middleware";
import { authService } from "./auth.service";

const router = Router();

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("tarazyab_access_token", accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    maxAge: 4 * 60 * 60 * 1000,
    path: "/",
  });
  res.cookie("tarazyab_refresh_token", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

router.post(
  "/login",
  rateLimiter("auth_login", 30, 60),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = loginPasswordSchema.parse(req.body);
      const result = await authService.loginWithPassword(dto.identifier, dto.password);
      setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(res, { user: result.user });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  "/otp/request",
  rateLimiter("auth_otp", 15, 60),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = otpRequestSchema.parse(req.body);
      const result = await authService.requestOtp(dto.phone);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  "/otp/verify",
  rateLimiter("auth_otp_verify", 20, 60),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = otpVerifySchema.parse(req.body);
      const result = await authService.verifyOtp(dto.phone, dto.code);
      setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(res, { user: result.user });
    } catch (err) {
      return next(err);
    }
  }
);

router.get("/me", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await authService.getCurrentUser(req.user!.userId);
    return sendSuccess(res, {
      user,
      impersonatedBy: req.user?.impersonatedBy || null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/logout", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authService.logout(req.user!.jti);
    res.clearCookie("tarazyab_access_token", { path: "/" });
    res.clearCookie("tarazyab_refresh_token", { path: "/" });
    return sendSuccess(res, { loggedOut: true });
  } catch (err) {
    return next(err);
  }
});

router.post("/support-ticket", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = supportTicketSchema.parse(req.body);
    const ticket = await authService.submitSupportTicket({
      userId: req.user?.userId || null,
      instituteId: req.tenantId || null,
      ...dto,
    });
    return sendSuccess(res, { ticket }, 201);
  } catch (err) {
    return next(err);
  }
});

export const authController = router;
