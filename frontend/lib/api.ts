export interface FriendlyApiErrorShape {
  code: string;
  ticketId: string;
  message: string;
  hint: string;
  action: "RETRY" | "RELOGIN" | "GO_HOME" | "WAIT" | "RE_RECORD" | "SUPPORT";
  supportAvailable?: boolean;
}

export class FriendlyApiError extends Error {
  public readonly details: FriendlyApiErrorShape;

  constructor(details: FriendlyApiErrorShape) {
    super(details.message);
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const { idempotencyKey, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && rest.body && typeof rest.body === "string") {
    reqHeaders.set("Content-Type", "application/json");
  }
  if (idempotencyKey) {
    reqHeaders.set("Idempotency-Key", idempotencyKey);
  }

  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      ...rest,
      headers: reqHeaders,
      credentials: "include",
    });
  } catch {
    throw new FriendlyApiError({
      code: "NETWORK_OFFLINE",
      ticketId: `#TRZ-${Math.floor(1000 + Math.random() * 8999)}`,
      message: "ارتباط اینترنت شما قطع یا خیلی ضعیف شده است.",
      hint: "لطفاً اتصال وای‌فای یا اینترنت گوشی را بررسی کنید و دوباره تلاش کنید.",
      action: "RETRY",
      supportAvailable: true,
    });
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new FriendlyApiError({
      code: json?.code || "INTERNAL_ERROR",
      ticketId: json?.ticketId || `#TRZ-${Math.floor(1000 + Math.random() * 8999)}`,
      message: json?.message || "یک اختلال غیرمنتظره رخ داده است.",
      hint: json?.hint || "یک‌بار صفحه را تازه کنید یا با پشتیبانی تماس بگیرید.",
      action: json?.action || "RETRY",
      supportAvailable: true,
    });
  }

  return json.data as T;
}

export interface AuthUser {
  id: string;
  username: string;
  phone: string;
  fullName: string;
  role: "SUPER_ADMIN" | "INSTITUTE_DIRECTOR" | "CONSULTANT" | "STUDENT";
  instituteId: string | null;
  instituteName: string | null;
  isAlsoConsultant: boolean;
  hasCompletedOnboarding: boolean;
  grade?: string | null;
  field?: string | null;
  targetTaraz?: number | null;
  currentStreak?: number;
}

export function getHomeRouteForUser(user: AuthUser): string {
  if (user.role === "SUPER_ADMIN") return "/super-admin";
  if (user.role === "INSTITUTE_DIRECTOR") return "/director";
  if (user.role === "CONSULTANT") return "/consultant";
  if (!user.hasCompletedOnboarding) return "/onboarding";
  return "/student";
}
