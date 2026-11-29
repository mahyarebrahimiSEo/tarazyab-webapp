/**
 * Doc 06: User-Friendly Error Dictionary
 * Zero technical jargon, 1-line simple Persian explanation, simple actionable hint, and support fallback.
 */

export interface FriendlyErrorSpec {
  httpStatus: number;
  code: string;
  message: string;
  hint: string;
  action: "RETRY" | "RELOGIN" | "GO_HOME" | "WAIT" | "RE_RECORD" | "SUPPORT";
}

export const ERROR_DICTIONARY: Record<string, FriendlyErrorSpec> = {
  INVALID_CREDENTIALS: {
    httpStatus: 401,
    code: "INVALID_CREDENTIALS",
    message: "اطلاعات ورود شما اشتباه است.",
    hint: "شماره موبایل یا رمز عبور را با دقت بررسی کنید و دوباره تلاش کنید.",
    action: "RETRY",
  },
  ACCOUNT_LOCKED: {
    httpStatus: 429,
    code: "ACCOUNT_LOCKED",
    message: "به دلیل تلاش‌های ناموفق متعدد، حساب شما موقتاً برای ۱۵ دقیقه قفل شد.",
    hint: "کمی صبر کنید یا از گزینه «ورود با کد یکبار مصرف» استفاده کنید.",
    action: "WAIT",
  },
  OTP_INVALID_OR_EXPIRED: {
    httpStatus: 400,
    code: "OTP_INVALID_OR_EXPIRED",
    message: "کد واردشده اشتباه است یا زمان آن به پایان رسیده است.",
    hint: "دکمه «ارسال مجدد کد» را بزنید و کد جدید پیامک‌شده را وارد کنید.",
    action: "RETRY",
  },
  RATE_LIMITED: {
    httpStatus: 429,
    code: "RATE_LIMITED",
    message: "تعداد درخواست‌های شما در این لحظه کمی زیاد بوده است.",
    hint: "لطفاً ۱ دقیقه صبر کنید و دوباره امتحان کنید.",
    action: "WAIT",
  },
  SESSION_EXPIRED: {
    httpStatus: 401,
    code: "SESSION_EXPIRED",
    message: "مدت زمان زیادی از ورود شما گذشته و برای امنیت، باید دوباره وارد شوید.",
    hint: "دکمه زیر را بزنید و مجدداً وارد حساب خود شوید.",
    action: "RELOGIN",
  },
  FORBIDDEN: {
    httpStatus: 403,
    code: "FORBIDDEN",
    message: "شما دسترسی مشاهده این بخش یا اطلاعات را ندارید.",
    hint: "اگر فکر می‌کنید این دسترسی باید فعال باشد، با مدیر موسسه یا پشتیبانی تماس بگیرید.",
    action: "GO_HOME",
  },
  NOT_FOUND: {
    httpStatus: 404,
    code: "NOT_FOUND",
    message: "اطلاعات مورد نظر شما پیدا نشد.",
    hint: "به صفحه اصلی پنل برگردید و دوباره انتخاب کنید.",
    action: "GO_HOME",
  },
  VALIDATION_ERROR: {
    httpStatus: 400,
    code: "VALIDATION_ERROR",
    message: "برخی از فیلدها کامل یا درست وارد نشده‌اند.",
    hint: "اطلاعات فرم را یک‌بار بررسی کنید و موارد ناقص را تکمیل نمایید.",
    action: "RETRY",
  },
  DUPLICATE_USER: {
    httpStatus: 409,
    code: "DUPLICATE_USER",
    message: "این شماره موبایل یا نام کاربری قبلاً در سامانه ثبت شده است.",
    hint: "از شماره یا نام کاربری دیگری استفاده کنید یا کاربر موجود را ویرایش نمایید.",
    action: "RETRY",
  },
  VOICE_TOO_LARGE: {
    httpStatus: 413,
    code: "VOICE_TOO_LARGE",
    message: "فایل صوتی ارسال نشد؛ به نظر می‌رسد زمان ویس طولانی‌تر از حد مجاز است.",
    hint: "ویس خود را در بازه‌های کوتاه‌تر (حداکثر ۵ دقیقه) ضبط و ارسال کنید.",
    action: "RE_RECORD",
  },
  EXCEL_INVALID: {
    httpStatus: 400,
    code: "EXCEL_INVALID",
    message: "ساختار فایل اکسل با قالب استاندارد هماهنگ نیست.",
    hint: "ابتدا فایل نمونه اکسل را دانلود کرده و اطلاعات را مطابق ستون‌های آن وارد کنید.",
    action: "RETRY",
  },
  SERVER_BUSY: {
    httpStatus: 503,
    code: "SERVER_BUSY",
    message: "تعداد کاربران هم‌زمان زیاد است و سیستم کمی شلوغ شده است.",
    hint: "اطلاعات شما محفوظ مانده است؛ لطفاً ۱ دقیقه صبر کنید و دوباره امتحان کنید.",
    action: "WAIT",
  },
  INTERNAL_ERROR: {
    httpStatus: 500,
    code: "INTERNAL_ERROR",
    message: "یک اختلال غیرمنتظره در سیستم رخ داده و تیم فنی در حال بررسی است.",
    hint: "یک‌بار صفحه را تازه کنید؛ اگر درست نشد با یک لمس به پشتیبانی اطلاع دهید.",
    action: "SUPPORT",
  },
};
