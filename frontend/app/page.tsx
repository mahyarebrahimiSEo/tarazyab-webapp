"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, AuthUser, getHomeRouteForUser } from "@/lib/api";

export default function RootRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(({ user }) => {
        if (active) router.replace(getHomeRouteForUser(user));
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-light-surface dark:bg-dark-surface">
      <img src="/logo.png" alt="تراز‌یاب" className="w-16 h-16 object-contain animate-pulse" />
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        در حال بارگذاری محیط کاری تراز‌یاب...
      </p>
    </main>
  );
}
