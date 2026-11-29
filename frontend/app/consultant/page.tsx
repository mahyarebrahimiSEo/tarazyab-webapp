"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ConsultantWorkspace } from "@/components/consultant-workspace";
import { apiFetch, AuthUser } from "@/lib/api";

export default function ConsultantPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(({ user: me }) => {
        if (me.role !== "CONSULTANT" && me.role !== "SUPER_ADMIN" && !(me.role === "INSTITUTE_DIRECTOR" && me.isAlsoConsultant)) {
          router.replace("/login");
          return;
        }
        setUser(me);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  async function handleLogout() {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-light-surface dark:bg-dark-surface">
      <header className="shrink-0 sticky top-0 z-30 h-16 px-4 lg:px-6 bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center">
        <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain" />
            <div>
              <h1 className="font-headline text-title-lg">
                میز کار مشاور تحصیلی
              </h1>
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {user ? `${user.fullName} • ${user.instituteName || ""}` : "در حال بارگذاری..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3 rounded border border-light-outline-variant dark:border-dark-outline-variant text-error hover:bg-error/10 inline-flex items-center gap-1.5 text-label-sm cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto p-3 sm:p-4 flex flex-col lg:overflow-hidden">
        <ConsultantWorkspace />
      </main>
    </div>
  );
}
