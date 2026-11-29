"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  LogIn,
  Smartphone,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { apiFetch, AuthUser, FriendlyApiError, getHomeRouteForUser } from "@/lib/api";
import { useUiFeedback } from "@/components/providers";

export default function LoginPage() {
  const router = useRouter();
  const { showError, showToast } = useUiFeedback();

  const [tab, setTab] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { user } = await apiFetch<{ user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      showToast(`خوش آمدید، ${user.fullName}`);
      router.replace(getHomeRouteForUser(user));
    } catch (err) {
      if (err instanceof FriendlyApiError) {
        showError(err.details);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestOtp() {
    if (!/^09\d{9}$/.test(otpPhone.trim())) {
      showError({
        code: "VALIDATION_ERROR",
        ticketId: "#TRZ-1001",
        message: "شماره موبایل واردشده معتبر نیست.",
        hint: "شماره موبایل باید ۱۱ رقم و با 09 شروع شود (مثلاً 09123333333).",
        action: "RETRY",
      });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        expiresInSeconds: number;
        devPreviewCode?: string;
        message: string;
      }>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: otpPhone.trim() }),
      });
      setOtpSent(true);
      setCountdown(res.expiresInSeconds);
      if (res.devPreviewCode) {
        setDevOtpHint(res.devPreviewCode);
        showToast(`کد آزمایشی لوکال ارسال شد: ${res.devPreviewCode}`);
      } else {
        showToast("کد ۶ رقمی به شماره شما پیامک شد.");
      }
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { user } = await apiFetch<{ user: AuthUser }>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone: otpPhone.trim(), code: otpCode.trim() }),
      });
      showToast(`خوش آمدید، ${user.fullName}`);
      router.replace(getHomeRouteForUser(user));
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    } finally {
      setLoading(false);
    }
  }

  function openQuickSupport() {
    showError({
      code: "SUPPORT_REQUEST",
      ticketId: `#TRZ-${Math.floor(1000 + Math.random() * 8999)}`,
      message: "نیاز به راهنمایی یا بازیابی اطلاعات ورود دارید؟",
      hint: "کافیست روی دکمه ارتباط با پشتیبانی بزنید تا بدون نیاز به توضیحات فنی مشکل شما پیگیری شود.",
      action: "SUPPORT",
      supportAvailable: true,
    });
  }

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-light-surface dark:bg-dark-surface transition-colors duration-state-change">
      {/* Top Bar */}
      <header className="shrink-0 w-full max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 pb-1 flex items-center justify-between lg:justify-end">
        <div className="inline-flex items-center gap-2.5 lg:hidden">
          <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain" />
          <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            تراز‌<span className="text-electric-cyan">یاب</span>
          </span>
        </div>
        <ThemeToggle />
      </header>

      {/* Main Split Layout (Centered, Zero Outer Scroll on Desktop) */}
      <main className="flex-1 min-h-0 w-full max-w-[960px] mx-auto px-4 sm:px-6 py-4 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Login Card Column */}
          <section className="lg:col-span-6 flex items-center justify-center">
            <article className="w-full max-w-[410px] rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 sm:p-7 flex flex-col gap-5">
              {/* Brand Header */}
              <header className="flex flex-col items-center text-center gap-2">
                <img
                  src="/logo.png"
                  alt="لوگوی تراز‌یاب"
                  className="w-16 h-16 object-contain"
                />
                <div>
                  <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    تراز‌<span className="text-electric-cyan">یاب</span>
                  </h1>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    ورود به پنل هوشمند تحلیل تراز
                  </p>
                </div>
              </header>

            {/* Segmented Login Tabs */}
            <div
              role="tablist"
              aria-label="روش ورود"
              className="grid grid-cols-2 p-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant gap-1"
            >
              <button
                role="tab"
                type="button"
                aria-selected={tab === "password"}
                onClick={() => setTab("password")}
                className={`min-h-[40px] py-2 px-2 rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                  tab === "password"
                    ? "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent"
                }`}
              >
                ورود با رمز عبور
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={tab === "otp"}
                onClick={() => setTab("otp")}
                className={`min-h-[40px] py-2 px-2 rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                  tab === "otp"
                    ? "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent"
                }`}
              >
                ورود با کد یکبار مصرف
              </button>
            </div>

            {tab === "password" ? (
              <form onSubmit={handlePasswordLogin} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    شماره موبایل یا نام کاربری
                  </span>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-light-outline dark:text-dark-outline absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="09123333333"
                      className="w-full min-h-[44px] pr-10 pl-3.5 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-mono-md font-mono tabular-nums text-left text-light-on-surface dark:text-dark-on-surface focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    رمز عبور
                  </span>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-light-outline dark:text-dark-outline absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      dir="ltr"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] pr-10 pl-10 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-mono-md font-mono text-left text-light-on-surface dark:text-dark-on-surface focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label="نمایش یا مخفی کردن رمز عبور"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] mt-1 inline-flex items-center justify-center gap-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg hover:bg-cyan-glow focus-visible:ring-2 focus-visible:ring-electric-cyan transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {loading ? "در حال بررسی اطلاعات..." : "ورود به پنل"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    شماره موبایل
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder="09123333333"
                      className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-mono-md font-mono tabular-nums text-left text-light-on-surface dark:text-dark-on-surface focus:border-electric-cyan focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={loading || countdown > 0}
                      onClick={handleRequestOtp}
                      className="min-h-[44px] px-3.5 rounded border border-electric-cyan text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {countdown > 0 ? `${countdown} ثانیه` : "ارسال کد"}
                    </button>
                  </div>
                </label>

                {otpSent && (
                  <>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        کد تایید ۶ رقمی پیامک‌شده
                      </span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="123456"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-center tracking-[0.4em] text-lg font-mono tabular-nums focus:border-electric-cyan focus:outline-none"
                      />
                    </label>
                    {devOtpHint && (
                      <div className="px-3 py-2 rounded bg-electric-cyan/10 border border-electric-cyan/30 text-label-sm text-electric-cyan flex items-center justify-between">
                        <span>کد آزمایشی لوکال:</span>
                        <span className="font-mono font-bold" dir="ltr">
                          {devOtpHint}
                        </span>
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg hover:bg-cyan-glow transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      {loading ? "در حال تایید..." : "تایید و ورود به پنل"}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* Footer Links */}
            <footer className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 text-label-sm">
              <button
                type="button"
                onClick={() => {
                  setTab("otp");
                  showToast("برای ورود بدون رمز یا بازیابی، از تب کد یکبار مصرف استفاده کنید.", "info");
                }}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
              >
                فراموشی رمز عبور
              </button>
              <button
                type="button"
                onClick={openQuickSupport}
                className="inline-flex items-center gap-1.5 text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <Headphones className="w-4 h-4" />
                پشتیبانی سریع
              </button>
            </footer>
          </article>
        </section>

        {/* Editorial Tagline Column */}
        <section className="lg:col-span-6 flex flex-col items-center lg:items-start justify-center gap-4 text-center lg:text-right px-2">
          <h2 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface leading-tight">
            مسیر تراز،{" "}
            <span className="text-light-primary dark:text-dark-primary">
              بدون حدس و گمان
            </span>
          </h2>

          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md leading-relaxed">
            ثبت گزارش کار روزانه با یک تیک کشسانی، اتاق تمرکز پومودورو با لوفای،
            برنامه‌ریزی هفتگی هوشمند مشاوران و پایش لحظه‌ای تراز آزمون‌های آزمایشی
            در یک فضای آرام و استاندارد.
          </p>
        </section>
        </div>
      </main>

      {/* Bottom Copyright */}
      <footer className="shrink-0 w-full max-w-[1040px] mx-auto text-center py-3 text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        © ۱۴۰۵ سامانه آموزشی تراز‌یاب • تمامی حقوق محفوظ است
      </footer>
    </div>
  );
}
