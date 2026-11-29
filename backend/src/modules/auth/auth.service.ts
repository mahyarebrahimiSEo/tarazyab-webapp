import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.config";
import { cacheStore } from "../../config/redis-adapter";
import { AppError } from "../../utils/api-response.util";
import { generateOtpCode, verifyPassword } from "../../utils/password-hasher.util";
import { generateTrackingCode } from "../../utils/tracking-code.util";
import { enqueueBackgroundJob, pushLiveLog } from "../../queues/event.workers";
import { AuthUserPayload } from "../../middlewares/auth.middleware";
import { authProperty } from "./auth.property";

function sanitizeUser(user: NonNullable<Awaited<ReturnType<typeof authProperty.findById>>>) {
  return {
    id: user.id,
    username: user.username,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    instituteId: user.instituteId,
    instituteName: user.institute?.name || null,
    isAlsoConsultant: user.isAlsoConsultant,
    hasCompletedOnboarding: user.hasCompletedOnboarding,
    grade: user.grade,
    field: user.field,
    targetTaraz: user.targetTaraz,
    currentStreak: user.currentStreak,
    avatarUrl: user.avatarUrl,
  };
}

export function issueAuthTokens(
  user: NonNullable<Awaited<ReturnType<typeof authProperty.findById>>>,
  impersonatedBy?: string
) {
  const jti = crypto.randomUUID();
  const payload: AuthUserPayload = {
    userId: user.id,
    username: user.username,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role as AuthUserPayload["role"],
    instituteId: user.instituteId,
    isAlsoConsultant: user.isAlsoConsultant,
    hasCompletedOnboarding: user.hasCompletedOnboarding,
    jti,
    impersonatedBy,
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: "4h" });
  const refreshToken = jwt.sign({ userId: user.id, jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });

  return { accessToken, refreshToken, jti, user: sanitizeUser(user) };
}

export const authService = {
  async loginWithPassword(identifier: string, password: string) {
    const cleanId = identifier.trim();
    const lockKey = `login_lock:${cleanId}`;
    const attemptsKey = `login_attempts:${cleanId}`;

    const locked = await cacheStore.get(lockKey);
    if (locked) {
      throw new AppError("ACCOUNT_LOCKED");
    }

    const user = await authProperty.findByIdentifier(cleanId);
    const valid = user && user.isActive ? await verifyPassword(user.passwordHash, password) : false;

    if (!user || !valid) {
      const attempts = await cacheStore.incr(attemptsKey, 900);
      if (attempts >= 5) {
        await cacheStore.set(lockKey, "1", 900);
        enqueueBackgroundJob("sms-otp", `Security alert SMS sent for 5 failed attempts on ${cleanId}`);
        throw new AppError("ACCOUNT_LOCKED");
      }
      // Uniform neutral error preventing User Enumeration (Doc 04 Section 1.4)
      throw new AppError("INVALID_CREDENTIALS");
    }

    await cacheStore.del(attemptsKey);
    pushLiveLog("INFO", "Auth", `User logged in: ${user.username} (${user.role})`);
    return issueAuthTokens(user);
  },

  async requestOtp(phone: string) {
    const cleanPhone = phone.trim();
    const limitKey = `otp_req:${cleanPhone}`;
    const count = await cacheStore.incr(limitKey, 600);
    if (count > 5) {
      throw new AppError("RATE_LIMITED");
    }

    const user = await authProperty.findByPhone(cleanPhone);
    const code = generateOtpCode();
    if (user && user.isActive) {
      await cacheStore.set(`otp_code:${cleanPhone}`, code, 120);
      enqueueBackgroundJob("sms-otp", `OTP sent to ${cleanPhone} (dev code: ${code})`);
    }

    return {
      expiresInSeconds: 120,
      // On localhost dev, return demoOtp so the user can test OTP flow immediately without paid SMS gateway
      devPreviewCode: env.NODE_ENV !== "production" && user ? code : undefined,
      message: "کد تایید ۶ رقمی ارسال شد.",
    };
  },

  async verifyOtp(phone: string, code: string) {
    const cleanPhone = phone.trim();
    const saved = await cacheStore.get(`otp_code:${cleanPhone}`);
    if (!saved || saved !== code.trim()) {
      throw new AppError("OTP_INVALID_OR_EXPIRED");
    }
    const user = await authProperty.findByPhone(cleanPhone);
    if (!user || !user.isActive) {
      throw new AppError("INVALID_CREDENTIALS");
    }

    await cacheStore.del(`otp_code:${cleanPhone}`);
    pushLiveLog("INFO", "Auth", `User logged in via OTP: ${user.username} (${user.role})`);
    return issueAuthTokens(user);
  },

  async getCurrentUser(userId: string) {
    const user = await authProperty.findById(userId);
    if (!user || !user.isActive) {
      throw new AppError("SESSION_EXPIRED");
    }
    return sanitizeUser(user);
  },

  async logout(jti: string) {
    await cacheStore.set(`blacklist:jti:${jti}`, "1", 4 * 3600);
    pushLiveLog("INFO", "Auth", `Session revoked (jti=${jti.slice(0, 8)})`);
    return { loggedOut: true };
  },

  async submitSupportTicket(data: {
    userId?: string | null;
    instituteId?: string | null;
    userPhone?: string;
    errorCode?: string;
    ticketId?: string;
    note: string;
  }) {
    const ticketId = data.ticketId || generateTrackingCode();
    const ticket = await authProperty.createSupportTicket({
      ticketId,
      userId: data.userId || null,
      instituteId: data.instituteId || null,
      userPhone: data.userPhone,
      errorCode: data.errorCode,
      note: data.note,
    });
    pushLiveLog("INFO", "Support", `Support ticket created: ${ticket.ticketId}`);
    return ticket;
  },
};
