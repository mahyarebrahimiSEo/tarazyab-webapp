"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Clock,
  LogOut,
  Megaphone,
  Send,
  Star,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ConsultantWorkspace } from "@/components/consultant-workspace";
import { apiFetch, AuthUser, FriendlyApiError } from "@/lib/api";
import { useUiFeedback } from "@/components/providers";

interface DirectorOverviewData {
  institute: {
    id: string;
    name: string;
    code: string;
    domain: string;
    plan: string;
    seatLimit: number;
    activeStudentsCount: number;
  };
  kpis: {
    activeStudents: number;
    seatLimit: number;
    avgExecutionRate: number;
    avgDailyStudyHours: number;
    npsSatisfaction: number;
  };
  advisorMatrix: Array<{
    id: string;
    fullName: string;
    isDirectorHybrid: boolean;
    studentCount: number;
    executionRate: number;
    avgResponseMins: number;
    avgWeeklyHours: number;
    rating: number;
  }>;
  cohorts: Array<{ id: string; name: string; grade: string; field: string; studentCount: number }>;
  studentsAllocation: Array<{
    id: string;
    fullName: string;
    phone: string;
    grade?: string;
    field?: string;
    cohortName: string;
    consultantId: string | null;
    consultantName: string;
  }>;
  polls: Array<{
    id: string;
    rating: number;
    npsScore: number;
    comment?: string;
    monthLabel: string;
    student: { fullName: string };
    consultant: { fullName: string };
  }>;
  announcements: Array<{ id: string; title: string; message: string; channel: string; createdAt: string }>;
}

export default function DirectorDashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showError, showToast } = useUiFeedback();

  const [user, setUser] = useState<AuthUser | null>(null);
  // Hybrid Role Switcher: Macro Governance vs My Personal Counseling Desk
  const [mode, setMode] = useState<"director" | "consultant">("director");

  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annChannel, setAnnChannel] = useState<"BOTH" | "IN_APP" | "SMS">("BOTH");

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(({ user: me }) => {
        if (me.role !== "INSTITUTE_DIRECTOR" && me.role !== "SUPER_ADMIN") {
          router.replace("/login");
          return;
        }
        setUser(me);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const { data, isLoading } = useQuery<DirectorOverviewData>({
    queryKey: ["director-overview"],
    queryFn: () => apiFetch("/director/overview"),
    enabled: Boolean(user),
  });

  async function handleBroadcast(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/director/announcements", {
        method: "POST",
        body: JSON.stringify({
          title: annTitle,
          message: annMessage,
          channel: annChannel,
          targetRole: "ALL",
        }),
      });
      setAnnTitle("");
      setAnnMessage("");
      showToast("اطلاعیه سراسری با موفقیت ثبت و به صف ارسال پیامک سپرده شد.");
      queryClient.invalidateQueries({ queryKey: ["director-overview"] });
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleReassign(studentId: string, newConsultantId: string) {
    try {
      await apiFetch("/director/reassign", {
        method: "POST",
        body: JSON.stringify({ studentId, newConsultantId }),
      });
      showToast("تخصیص مشاور دانش‌آموز با موفقیت بروزرسانی شد.");
      queryClient.invalidateQueries({ queryKey: ["director-overview"] });
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleLogout() {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  return (
    <div
      className={`min-h-dvh flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface ${
        mode === "consultant" ? "lg:h-dvh lg:overflow-hidden" : ""
      }`}
    >
      {/* Top Header with Prominent Hybrid Role Pill Switcher (Stitch Screen 5) */}
      <header className="shrink-0 sticky top-0 z-30 px-4 lg:px-6 py-3 bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain" />
            <div>
              <h1 className="font-headline text-title-lg">
                {data?.institute.name || "پنل مدیریت موسسه"}
              </h1>
              <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {user?.fullName} • پلن {data?.institute.plan || "Enterprise"}
              </span>
            </div>
          </div>

          {/* Prominent Pill-Shaped Hybrid Switcher */}
          {user?.isAlsoConsultant && (
            <div
              role="tablist"
              aria-label="تغییر حالت مدیریت و مشاوره"
              className="inline-flex p-1 rounded-full bg-light-surface dark:bg-dark-surface border border-electric-cyan/40 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "director"}
                onClick={() => setMode("director")}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-label-sm font-label inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  mode === "director"
                    ? "bg-electric-cyan text-on-electric-cyan"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                }`}
              >
                <Building2 className="w-4 h-4" />
                مدیریت کلان موسسه
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "consultant"}
                onClick={() => setMode("consultant")}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-label-sm font-label inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  mode === "consultant"
                    ? "bg-electric-cyan text-on-electric-cyan"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                }`}
              >
                <UserCheck className="w-4 h-4" />
                میز مشاوره من
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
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

      {/* Main Content */}
      <main
        className={`flex-1 min-h-0 max-w-[1440px] w-full mx-auto p-3 sm:p-4 lg:p-5 ${
          mode === "consultant" ? "flex flex-col lg:overflow-hidden" : ""
        }`}
      >
        {mode === "consultant" ? (
          /* Seamless Hybrid Consultant Mode in Same Session! */
          <div className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="shrink-0 px-4 py-2.5 rounded-md bg-light-primary-container/50 dark:bg-dark-primary-container/40 border border-electric-cyan/40 text-body-sm flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-electric-cyan shrink-0" />
              <span>
                حالت هیبریدی فعال است: شما در حال مدیریت مستقیم داوطلبان VIP اختصاصی خود هستید (بدون نیاز به تعویض حساب).
              </span>
            </div>
            <ConsultantWorkspace embedded />
          </div>
        ) : isLoading || !data ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-lg bg-light-surface-container dark:bg-dark-surface-container" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* 4 KPI Cards (Stitch Grid 2x2 Mobile -> 4x1 Desktop) */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <article className="p-4 sm:p-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="text-label-sm">دانش‌آموزان فعال</span>
                  <Users className="w-4 h-4 text-electric-cyan" />
                </div>
                <div className="mt-2 font-mono text-headline-md tabular-nums" dir="ltr">
                  {data.kpis.activeStudents} / {data.kpis.seatLimit}
                </div>
              </article>

              <article className="p-4 sm:p-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="text-label-sm">میانگین اجرای برنامه</span>
                  <TrendingUp className="w-4 h-4 text-electric-cyan" />
                </div>
                <div className="mt-2 font-mono text-headline-md tabular-nums text-light-primary dark:text-electric-cyan" dir="ltr">
                  {data.kpis.avgExecutionRate}%
                </div>
              </article>

              <article className="p-4 sm:p-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="text-label-sm">میانگین مطالعه روزانه</span>
                  <Clock className="w-4 h-4 text-electric-cyan" />
                </div>
                <div className="mt-2 font-mono text-headline-md tabular-nums" dir="ltr">
                  {data.kpis.avgDailyStudyHours}h
                </div>
              </article>

              <article className="p-4 sm:p-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="text-label-sm">رضایت کل (NPS)</span>
                  <Star className="w-4 h-4 text-electric-cyan" />
                </div>
                <div className="mt-2 font-mono text-headline-md tabular-nums" dir="ltr">
                  {data.kpis.npsSatisfaction}%
                </div>
              </article>
            </section>

            {/* Advisor Performance Matrix + Broadcast & Polls */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Advisor Performance Matrix (7 cols) */}
              <article className="lg:col-span-7 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                <h2 className="font-title text-title-lg">ماتریس عملکرد مشاوران موسسه</h2>
                <div className="flex flex-col gap-3">
                  {data.advisorMatrix.map((adv) => (
                    <div
                      key={adv.id}
                      className="p-4 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-label text-label-lg">{adv.fullName}</span>
                          {adv.isDirectorHybrid && (
                            <span className="px-2 py-0.5 rounded-full bg-electric-cyan/15 text-electric-cyan text-[11px]">
                              مدیر (هیبریدی)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <span>{adv.studentCount} دانش‌آموز</span>
                          <span>پاسخگویی: {adv.avgResponseMins} دقیقه</span>
                          <span className="font-mono text-electric-cyan">★ {adv.rating}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant overflow-hidden">
                          <div
                            className="h-full bg-electric-cyan rounded-full"
                            style={{ width: `${adv.executionRate}%` }}
                          />
                        </div>
                        <span className="font-mono text-label-sm tabular-nums w-10 text-left" dir="ltr">
                          {adv.executionRate}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Student Reassignment Allocation */}
                <div className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5">
                  <h3 className="font-label text-label-lg">تخصیص و جابجایی دانش‌آموزان بین مشاوران</h3>
                  <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
                    {data.studentsAllocation.map((st) => (
                      <div
                        key={st.id}
                        className="p-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2 text-body-sm"
                      >
                        <div>
                          <span className="font-label">{st.fullName}</span>
                          <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-2">
                            ({st.field} • {st.cohortName})
                          </span>
                        </div>
                        <select
                          value={st.consultantId || ""}
                          onChange={(e) => handleReassign(st.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-label-sm"
                        >
                          {data.advisorMatrix.map((c) => (
                            <option key={c.id} value={c.id}>
                              مشاور: {c.fullName}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              </article>

              {/* Broadcast & NPS Polls (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3.5">
                  <h2 className="font-title text-title-lg inline-flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-electric-cyan" />
                    اطلاعیه سراسری و پیامک اولیا
                  </h2>
                  <form onSubmit={handleBroadcast} className="flex flex-col gap-3">
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="عنوان اطلاعیه (مثلاً زمان آزمون جمعه)"
                      className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                    />
                    <textarea
                      rows={3}
                      required
                      value={annMessage}
                      onChange={(e) => setAnnMessage(e.target.value)}
                      placeholder="متن پیام سراسری برای دانش‌آموزان و والدین..."
                      className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={annChannel}
                        onChange={(e) => setAnnChannel(e.target.value as "BOTH" | "IN_APP" | "SMS")}
                        className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-label-sm"
                      >
                        <option value="BOTH">اپلیکیشن + پیامک</option>
                        <option value="IN_APP">فقط درون‌برنامه‌ای</option>
                        <option value="SMS">فقط پیامک</option>
                      </select>
                      <button
                        type="submit"
                        className="flex-1 min-h-[42px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        ارسال فوری
                      </button>
                    </div>
                  </form>
                </article>

                <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3">
                  <h2 className="font-title text-title-lg">نتایج نظرسنجی ماهانه</h2>
                  <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto">
                    {data.polls.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                      >
                        <div className="flex items-center justify-between text-label-sm">
                          <span className="font-label">{p.student.fullName}</span>
                          <span className="font-mono text-electric-cyan">NPS: {p.npsScore}/10</span>
                        </div>
                        <p className="mt-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {p.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
