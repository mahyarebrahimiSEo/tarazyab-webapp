"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Headphones, Phone, RefreshCw, Send, X } from "lucide-react";
import { apiFetch, FriendlyApiErrorShape } from "@/lib/api";

interface Props {
  error: FriendlyApiErrorShape | null;
  onClose: () => void;
  onRetry?: () => void;
}

/**
 * Doc 06: 3-Step Friendly Error Dialog (1-Line Plain FA Message -> Simple Action -> 1-Click Support)
 */
export function FriendlyErrorModal({ error, onClose, onRetry }: Props) {
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [sentTicket, setSentTicket] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (!error) return null;

  async function handleSendSupport(e: React.FormEvent) {
    e.preventDefault();
    if (!error) return;
    setSending(true);
    try {
      const res = await apiFetch<{ ticket: { ticketId: string } }>("/auth/support-ticket", {
        method: "POST",
        body: JSON.stringify({
          ticketId: error.ticketId,
          errorCode: error.code,
          userPhone: phone || undefined,
          note: note.trim() || `گزارش خودکار خطا: ${error.message}`,
        }),
      });
      setSentTicket(res.ticket.ticketId);
    } catch {
      setSentTicket(error.ticketId);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-error/15 text-error flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                مشکل کوچکی پیش آمد
              </h3>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant" dir="ltr">
                کد پیگیری: {error.ticketId}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: 1-line plain Persian message */}
        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
          {error.message}
        </p>

        {/* Step 2: Simple actionable advice */}
        <div className="p-3.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {error.hint}
        </div>

        {sentTicket ? (
          <div className="p-4 rounded-md bg-electric-cyan/10 border border-electric-cyan/30 flex items-center gap-3 text-body-sm text-light-on-surface dark:text-dark-on-surface">
            <CheckCircle2 className="w-5 h-5 text-electric-cyan shrink-0" />
            <span>
              گزارش شما با کد <strong className="font-mono" dir="ltr">{sentTicket}</strong> برای تیم پشتیبانی ثبت شد و به زودی بررسی می‌شود.
            </span>
          </div>
        ) : showSupportForm ? (
          <form onSubmit={handleSendSupport} className="flex flex-col gap-3">
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="شماره تماس شما (اختیاری - 09...)"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-body-md font-mono text-left focus:border-electric-cyan focus:outline-none"
            />
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="در صورت تمایل توضیح کوتاهی بنویسید (اختیاری)..."
              className="w-full px-3.5 py-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-body-md focus:border-electric-cyan focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={sending}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg hover:bg-cyan-glow"
              >
                <Send className="w-4 h-4" />
                {sending ? "در حال ارسال..." : "ارسال خودکار به پشتیبانی"}
              </button>
              <a
                href="tel:02191001405"
                className="min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:border-electric-cyan"
              >
                <Phone className="w-4 h-4" />
                تماس
              </a>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (error.action === "RELOGIN") {
                  window.location.href = "/login";
                } else if (onRetry) {
                  onRetry();
                }
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg hover:bg-cyan-glow transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {error.action === "RELOGIN" ? "ورود دوباره به حساب" : "تلاش مجدد"}
            </button>

            <button
              type="button"
              onClick={() => setShowSupportForm(true)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-electric-cyan hover:text-light-primary dark:hover:text-dark-primary transition-colors"
            >
              <Headphones className="w-4 h-4" />
              مشکل حل نشد؟ ارتباط سریع با پشتیبانی
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
