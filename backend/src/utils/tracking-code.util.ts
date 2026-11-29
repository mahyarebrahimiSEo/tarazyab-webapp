import crypto from "crypto";

export function generateTrackingCode(): string {
  const num = crypto.randomInt(1000, 9999);
  return `#TRZ-${num}`;
}

export function getTodayDateStr(): string {
  // Always compute date relative to Asia/Tehran (+03:30) with 03:00 AM grace period per Doc 05
  const now = new Date();
  const tehranOffsetMs = 3.5 * 60 * 60 * 1000;
  const tehranTime = new Date(now.getTime() + tehranOffsetMs);
  // 3 AM grace period: if 00:00..02:59 Tehran time, treat as previous study day
  if (tehranTime.getUTCHours() < 3) {
    tehranTime.setUTCDate(tehranTime.getUTCDate() - 1);
  }
  const y = tehranTime.getUTCFullYear();
  const m = String(tehranTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tehranTime.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayDayOfWeek(): number {
  // Saturday = 0, Sunday = 1, ..., Friday = 6 (Iranian calendar week)
  const now = new Date();
  const tehranOffsetMs = 3.5 * 60 * 60 * 1000;
  const tehranTime = new Date(now.getTime() + tehranOffsetMs);
  const jsDay = tehranTime.getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7;
}
