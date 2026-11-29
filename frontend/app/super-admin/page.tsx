"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertOctagon,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Server,
  Sparkles,
  Table,
  Terminal,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { apiFetch, AuthUser, FriendlyApiError, getHomeRouteForUser } from "@/lib/api";
import { useUiFeedback } from "@/components/providers";

interface SuperAdminOverview {
  health: {
    apiLatencyMs: number;
    uptimeSeconds: number;
    memoryUsedMb: number;
    cpuLoadPercent: number;
    redis: { mode: string; activeKeys: number; memoryEstimateKb: number };
    queues: { waiting: number; active: number; completed: number; failed: number };
    smsCreditRemaining: number;
  };
  counts: { institutes: number; users: number; reports: number; exams: number; tasksCompleted: number };
  institutes: Array<{
    id: string;
    name: string;
    code: string;
    domain: string;
    plan: string;
    seatLimit: number;
    usedSeats: number;
    counts: { directors: number; consultants: number; students: number };
    hierarchy: {
      directors: Array<{
        id: string;
        fullName: string;
        phone: string;
        username: string;
        credentialPreview: string;
        isAlsoConsultant: boolean;
      }>;
      consultants: Array<{
        id: string;
        fullName: string;
        phone: string;
        username: string;
        credentialPreview: string;
        assignedStudents: Array<{ id: string; fullName: string; phone: string; grade?: string }>;
      }>;
      students: Array<{
        id: string;
        fullName: string;
        phone: string;
        username: string;
        credentialPreview: string;
        grade?: string;
        field?: string;
        consultantName: string;
      }>;
    };
  }>;
  errors: Array<{
    id: string;
    ticketId: string;
    level: string;
    code: string;
    httpMethod: string;
    path: string;
    userMessage: string;
    stackTrace?: string | null;
    resolved: boolean;
    createdAt: string;
  }>;
  tickets: Array<{
    id: string;
    ticketId: string;
    userPhone?: string | null;
    errorCode?: string | null;
    note: string;
    status: string;
    createdAt: string;
  }>;
  leads: Array<{
    id: string;
    directorName: string;
    instituteName: string;
    phone: string;
    estimatedStudents: number;
    status: string;
    notes?: string | null;
  }>;
  liveLogs: Array<{
    id: string;
    timestamp: string;
    level: "INFO" | "WARN" | "ERROR";
    module: string;
    message: string;
  }>;
}

export default function SuperAdminConsolePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showError, showToast } = useUiFeedback();

  const [selectedInstId, setSelectedInstId] = useState<string>("");
  const [roleTab, setRoleTab] = useState<"director" | "consultant" | "student">("student");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [logsPaused, setLogsPaused] = useState(false);

  // Add Institute Modal
  const [addInstOpen, setAddInstOpen] = useState(false);
  const [instName, setInstName] = useState("");
  const [instCode, setInstCode] = useState("");
  const [instDomain, setInstDomain] = useState("");
  const [instPlan, setInstPlan] = useState<"Starter" | "Pro" | "Enterprise">("Pro");
  const [instSeats, setInstSeats] = useState(250);
  const [dirName, setDirName] = useState("");
  const [dirPhone, setDirPhone] = useState("");
  const [dirPass, setDirPass] = useState("");

  // Add Manual User Modal
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState<"INSTITUTE_DIRECTOR" | "CONSULTANT" | "STUDENT">("STUDENT");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserConsultantId, setNewUserConsultantId] = useState("");

  // Excel Upload & Dry-Run State
  const [excelPreview, setExcelPreview] = useState<{
    fileBase64: string;
    totalRows: number;
    validCount: number;
    invalidCount: number;
    invalidRows: Array<{ rowNumber: number; phone: string; reason: string }>;
    preview: Array<{ rowNumber: number; fullName: string; role: string; phone: string }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(({ user }) => {
        if (user.role !== "SUPER_ADMIN") router.replace("/login");
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const { data, refetch } = useQuery<SuperAdminOverview>({
    queryKey: ["super-admin-overview"],
    queryFn: () => apiFetch("/super-admin/overview"),
    refetchInterval: logsPaused ? false : 6000,
  });

  useEffect(() => {
    if (!selectedInstId && data?.institutes?.length) {
      setSelectedInstId(data.institutes[0].id);
    }
  }, [data, selectedInstId]);

  const currentInst = data?.institutes.find((i) => i.id === selectedInstId) || data?.institutes[0];

  async function handleCreateInstitute(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/super-admin/institutes", {
        method: "POST",
        body: JSON.stringify({
          name: instName,
          code: instCode,
          domain: instDomain,
          plan: instPlan,
          seatLimit: Number(instSeats) || 250,
          directorName: dirName,
          directorPhone: dirPhone,
          directorPassword: dirPass.trim() || undefined,
          isAlsoConsultant: true,
        }),
      });
      setAddInstOpen(false);
      setInstName("");
      setInstCode("");
      setInstDomain("");
      setDirName("");
      setDirPhone("");
      setDirPass("");
      showToast("موسسه جدید و حساب رئیس موسسه با موفقیت ایجاد شدند.");
      refetch();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleCreateManualUser(e: React.FormEvent) {
    e.preventDefault();
    if (!currentInst) return;
    try {
      const res = await apiFetch<{ user: { username: string; password: string } }>("/super-admin/users", {
        method: "POST",
        body: JSON.stringify({
          instituteId: currentInst.id,
          role: newUserRole,
          fullName: newUserName,
          phone: newUserPhone,
          password: newUserPass.trim() || undefined,
          consultantId: newUserConsultantId || undefined,
        }),
      });
      setAddUserOpen(false);
      setNewUserName("");
      setNewUserPhone("");
      setNewUserPass("");
      showToast(`کاربر ساخته شد | رمز: ${res.user.password}`);
      refetch();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleResetPassword(userId: string) {
    try {
      const res = await apiFetch<{ username: string; newPassword: string }>(
        `/super-admin/users/${userId}/reset-password`,
        { method: "POST" }
      );
      showToast(`رمز جدید برای ${res.username}: ${res.newPassword}`);
      refetch();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleBatchGenerateCredentials() {
    if (!currentInst) return;
    try {
      const res = await apiFetch<{ totalUsers: number; generatedCount: number }>(
        `/super-admin/institutes/${currentInst.id}/generate-credentials`,
        { method: "POST" }
      );
      showToast(`بررسی انجام شد (${res.totalUsers} کاربر، ${res.generatedCount} رمز جدید تولید شد).`);
      refetch();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleExcelFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !currentInst) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const fileBase64 = String(reader.result);
      try {
        const res = await apiFetch<NonNullable<typeof excelPreview>>(
          `/super-admin/institutes/${currentInst.id}/excel/import`,
          {
            method: "POST",
            body: JSON.stringify({ fileBase64, dryRun: true }),
          }
        );
        setExcelPreview({ ...res, fileBase64 });
      } catch (err) {
        if (err instanceof FriendlyApiError) showError(err.details);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleCommitExcelImport() {
    if (!excelPreview || !currentInst) return;
    try {
      const res = await apiFetch<{ importedCount: number }>(
        `/super-admin/institutes/${currentInst.id}/excel/import`,
        {
          method: "POST",
          body: JSON.stringify({ fileBase64: excelPreview.fileBase64, dryRun: false }),
        }
      );
      setExcelPreview(null);
      showToast(`${res.importedCount} کاربر با موفقیت از فایل اکسل ایمپورت شدند!`);
      refetch();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleImpersonate(userId: string) {
    try {
      const { user } = await apiFetch<{ user: AuthUser }>(`/super-admin/impersonate/${userId}`, {
        method: "POST",
      });
      showToast(`ورود مستقیم به پنل ${user.fullName}...`);
      queryClient.clear();
      router.push(getHomeRouteForUser(user));
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleLogout() {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  const activeCredRows =
    roleTab === "director"
      ? currentInst?.hierarchy.directors.map((d) => ({ ...d, roleLabel: "رئیس موسسه", extra: d.isAlsoConsultant ? "هیبریدی" : "-" })) || []
      : roleTab === "consultant"
      ? currentInst?.hierarchy.consultants.map((c) => ({
          ...c,
          roleLabel: "مشاور",
          extra: `${c.assignedStudents.length} دانش‌آموز`,
        })) || []
      : currentInst?.hierarchy.students.map((s) => ({
          ...s,
          roleLabel: "دانش‌آموز",
          extra: `مشاور: ${s.consultantName}`,
        })) || [];

  return (
    <div className="min-h-dvh bg-[#0F0F0F] text-[#F3F0EF] flex flex-col">
      {/* Cyberpunk Terminal Top Header */}
      <header className="sticky top-0 z-30 px-4 lg:px-6 py-3 bg-[#181818] border-b border-[#27272A]">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain" />
            <div>
              <h1 className="font-headline text-title-lg flex items-center gap-2">
                کنسول سوپرادمین و توسعه‌دهنده
                <span className="px-2 py-0.5 rounded-full bg-electric-cyan/15 text-electric-cyan font-mono text-[11px]">
                  LIVE
                </span>
              </h1>
              <span className="text-[11px] text-[#ADABAA]">
                پایش زیرساخت، مدیریت موسسات، ایمپورت اکسل و ترمینال لاگ‌ها
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[38px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-electric-cyan" />
              بروزرسانی زنده
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[38px] px-3 rounded border border-error/40 text-error hover:bg-error/10 text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              خروج
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto p-3 sm:p-5 lg:p-6 flex flex-col gap-5">
        {/* Infrastructure Health Status Strip (Stitch Screen 6) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-lg bg-[#181818] border border-[#27272A]">
            <div className="flex items-center justify-between text-[#ADABAA] text-label-sm">
              <span>تأخیر API سرور</span>
              <Activity className="w-4 h-4 text-electric-cyan" />
            </div>
            <div className="mt-1.5 font-mono text-headline-md text-electric-cyan" dir="ltr">
              {data?.health.apiLatencyMs ?? 24}ms
            </div>
            <div className="text-[11px] text-[#ADABAA] mt-0.5">
              رم مصرفی: {data?.health.memoryUsedMb ?? 0}MB • CPU: {data?.health.cpuLoadPercent ?? 12}%
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#181818] border border-[#27272A]">
            <div className="flex items-center justify-between text-[#ADABAA] text-label-sm">
              <span>صف‌های BullMQ / Redis</span>
              <Server className="w-4 h-4 text-electric-cyan" />
            </div>
            <div className="mt-1.5 font-mono text-headline-md" dir="ltr">
              {data?.health.queues.completed ?? 0} OK
            </div>
            <div className="text-[11px] text-[#ADABAA] mt-0.5">
              خطای صف: {data?.health.queues.failed ?? 0} • کلید فعال کش: {data?.health.redis.activeKeys ?? 0}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#181818] border border-[#27272A]">
            <div className="flex items-center justify-between text-[#ADABAA] text-label-sm">
              <span>کل کاربران و گزارش‌ها</span>
              <Users className="w-4 h-4 text-electric-cyan" />
            </div>
            <div className="mt-1.5 font-mono text-headline-md" dir="ltr">
              {data?.counts.users ?? 0} / {data?.counts.reports ?? 0}
            </div>
            <div className="text-[11px] text-[#ADABAA] mt-0.5">
              موسسات فعال: {data?.counts.institutes ?? 0} • تیک تکمیل‌شده: {data?.counts.tasksCompleted ?? 0}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#181818] border border-[#27272A]">
            <div className="flex items-center justify-between text-[#ADABAA] text-label-sm">
              <span>لیدهای دمو و خطاها</span>
              <AlertOctagon className="w-4 h-4 text-electric-cyan" />
            </div>
            <div className="mt-1.5 font-mono text-headline-md" dir="ltr">
              {data?.leads.length ?? 0} Leads • {data?.errors.filter((e) => !e.resolved).length ?? 0} Err
            </div>
            <div className="text-[11px] text-[#ADABAA] mt-0.5">
              شارژ پیامک OTP: {data?.health.smsCreditRemaining.toLocaleString()} عدد
            </div>
          </div>
        </section>

        {/* Institute & Excel Management Toolbar */}
        <section className="rounded-lg bg-[#181818] border border-[#27272A] p-4 sm:p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] pb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-electric-cyan" />
              <h2 className="font-title text-title-lg">مدیریت موسسات، ایمپورت اکسل و خزانه رمزها</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAddInstOpen(true)}
                className="min-h-[40px] px-4 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                افزودن موسسه جدید
              </button>

              <a
                href="/api/v1/super-admin/excel/sample"
                className="min-h-[40px] px-3.5 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan text-label-sm inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4 text-electric-cyan" />
                دانلود فایل نمونه اکسل
              </a>

              <label className="min-h-[40px] px-3.5 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan text-label-sm inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-electric-cyan" />
                آپلود اکسل اطلاعات
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleExcelFileSelected}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Excel Dry-Run Preview Box */}
          {excelPreview && (
            <div className="p-4 rounded-md bg-[#0F0F0F] border border-electric-cyan/50 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-body-sm">
                  پیش‌نمایش فایل اکسل ({excelPreview.totalRows} ردیف):{" "}
                  <strong className="text-electric-cyan">{excelPreview.validCount} سالم</strong> •{" "}
                  <strong className="text-error">{excelPreview.invalidCount} خطادار</strong>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCommitExcelImport}
                    disabled={excelPreview.validCount === 0}
                    className="px-4 py-1.5 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer disabled:opacity-40"
                  >
                    تایید و ثبت نهایی در {currentInst?.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExcelPreview(null)}
                    className="px-3 py-1.5 rounded border border-[#27272A] text-label-sm cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              </div>
              {excelPreview.invalidRows.length > 0 && (
                <div className="text-[12px] text-error flex flex-col gap-1">
                  {excelPreview.invalidRows.map((r) => (
                    <div key={r.rowNumber}>
                      ردیف {r.rowNumber} ({r.phone || "خالی"}): {r.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Institute Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {(data?.institutes || []).map((inst) => {
              const selected = currentInst?.id === inst.id;
              return (
                <div
                  key={inst.id}
                  onClick={() => setSelectedInstId(inst.id)}
                  className={`p-4 rounded-md border transition-colors cursor-pointer flex flex-col gap-2.5 ${
                    selected
                      ? "bg-[#0F0F0F] border-electric-cyan"
                      : "bg-[#121212] border-[#27272A] hover:border-[#3F3F46]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-label text-label-lg">{inst.name}</div>
                      <div className="font-mono text-[11px] text-[#ADABAA]" dir="ltr">
                        {inst.domain}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-dark-primary-container text-dark-on-primary-container font-mono text-[11px]">
                      {inst.plan}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#ADABAA]">
                    <span>مدیر: {inst.counts.directors} • مشاور: {inst.counts.consultants} • دانش‌آموز: {inst.counts.students}</span>
                    <span className="font-mono" dir="ltr">{inst.usedSeats}/{inst.seatLimit}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Categorized Credential Vault for Selected Institute (Exact Stitch Screen 6) */}
          {currentInst && (
            <div className="rounded-lg bg-[#0F0F0F] border border-electric-cyan/35 p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-electric-cyan" />
                  <div>
                    <h3 className="font-label text-label-lg">مدیریت دسته‌بندی‌شده رمزهای عبور موسسه</h3>
                    <span className="text-label-sm text-electric-cyan">
                      موسسه انتخاب‌شده: {currentInst.name}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddUserOpen(true)}
                    className="min-h-[38px] px-3 rounded border border-[#27272A] bg-[#181818] hover:border-electric-cyan text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-electric-cyan" />
                    ساخت کاربر جدید
                  </button>
                  <button
                    type="button"
                    onClick={handleBatchGenerateCredentials}
                    className="min-h-[38px] px-3.5 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    تولید خودکار نام کاربری و رمز
                  </button>
                  <a
                    href={`/api/v1/super-admin/institutes/${currentInst.id}/excel/export-credentials`}
                    className="min-h-[38px] px-3.5 rounded border border-[#27272A] bg-[#181818] hover:border-electric-cyan text-label-sm inline-flex items-center gap-1.5"
                  >
                    <Table className="w-4 h-4 text-electric-cyan" />
                    خروجی اکسل رمزها (الفبایی)
                  </a>
                </div>
              </div>

              {/* Role Category Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded bg-[#181818] border border-[#27272A] gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setRoleTab("director")}
                    className={`px-3.5 py-1.5 rounded-sm text-label-sm font-label cursor-pointer whitespace-nowrap ${
                      roleTab === "director" ? "bg-electric-cyan text-on-electric-cyan" : "text-[#ADABAA]"
                    }`}
                  >
                    رئیس موسسه ({currentInst.counts.directors})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleTab("consultant")}
                    className={`px-3.5 py-1.5 rounded-sm text-label-sm font-label cursor-pointer whitespace-nowrap ${
                      roleTab === "consultant" ? "bg-electric-cyan text-on-electric-cyan" : "text-[#ADABAA]"
                    }`}
                  >
                    مشاوران ({currentInst.counts.consultants})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleTab("student")}
                    className={`px-3.5 py-1.5 rounded-sm text-label-sm font-label cursor-pointer whitespace-nowrap ${
                      roleTab === "student" ? "bg-electric-cyan text-on-electric-cyan" : "text-[#ADABAA]"
                    }`}
                  >
                    دانش‌آموزان ({currentInst.counts.students})
                  </button>
                </div>
                <span className="font-mono text-[11px] text-[#ADABAA]" dir="ltr">
                  Sorted: Persian A-Z
                </span>
              </div>

              {/* Alphabetical Credential Rows */}
              <div className="flex flex-col gap-2">
                {activeCredRows.map((row) => (
                  <div
                    key={row.id}
                    className="p-3 rounded bg-[#181818] border border-[#27272A] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <span className="font-label text-label-sm">{row.fullName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-dark-primary-container text-dark-on-primary-container text-[11px]">
                        {row.roleLabel}
                      </span>
                      <span className="text-[11px] text-[#ADABAA]">{row.extra}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-label-sm text-[#F3F0EF]" dir="ltr">
                        {row.phone} ({row.username})
                      </span>
                      <span className="font-mono text-label-sm text-electric-cyan min-w-[90px]" dir="ltr">
                        {revealedIds[row.id] ? row.credentialPreview : "••••••••"}
                      </span>

                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                          }
                          title="نمایش یا مخفی رمز"
                          className="w-8 h-8 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan flex items-center justify-center cursor-pointer"
                        >
                          {revealedIds[row.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `${row.fullName} | موبایل: ${row.phone} | رمز: ${row.credentialPreview}`
                            );
                            showToast("نام کاربری و رمز کپی شد.");
                          }}
                          title="کپی اطلاعات"
                          className="w-8 h-8 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan flex items-center justify-center cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetPassword(row.id)}
                          title="تولید رمز جدید"
                          className="w-8 h-8 rounded bg-[#0F0F0F] border border-[#27272A] hover:border-electric-cyan flex items-center justify-center cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleImpersonate(row.id)}
                          title="ورود مستقیم به پنل کاربر"
                          className="px-2.5 h-8 rounded bg-[#0F0F0F] border border-electric-cyan/40 text-electric-cyan hover:bg-electric-cyan hover:text-on-electric-cyan text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          ورود
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Bottom 2-Column Developer Grid: Live Pino Logs + Inbound Leads & Errors */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Pino Logs Terminal (7 cols) */}
          <article className="lg:col-span-7 rounded-lg bg-[#181818] border border-[#27272A] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg inline-flex items-center gap-2">
                <Terminal className="w-5 h-5 text-electric-cyan" />
                ترمینال لاگ‌های زنده سرور (Pino Live Stream)
              </h2>
              <button
                type="button"
                onClick={() => setLogsPaused((p) => !p)}
                className="px-3 py-1.5 rounded bg-[#0F0F0F] border border-[#27272A] text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                {logsPaused ? <Play className="w-3.5 h-3.5 text-electric-cyan" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                {logsPaused ? "ادامه استریم" : "توقف موقت"}
              </button>
            </div>

            <div
              dir="ltr"
              className="h-64 overflow-y-auto rounded bg-[#0A0A0A] border border-[#27272A] p-3 font-mono text-[11px] sm:text-xs flex flex-col gap-1.5 text-left"
            >
              {(data?.liveLogs || []).map((log) => (
                <div key={log.id} className="leading-relaxed">
                  <span className="text-[#71717A]">{log.timestamp.slice(11, 19)}</span>{" "}
                  <span
                    className={
                      log.level === "ERROR"
                        ? "text-error font-bold"
                        : log.level === "WARN"
                        ? "text-amber-400"
                        : "text-electric-cyan"
                    }
                  >
                    [{log.level}]
                  </span>{" "}
                  <span className="text-[#A1A1AA]">[{log.module}]</span>{" "}
                  <span className="text-[#F3F0EF]">{log.message}</span>
                </div>
              ))}
            </div>

            {/* Persistent Error Telemetry Tickets */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[#27272A]">
              <span className="text-label-sm text-[#ADABAA]">تیکت‌های خطای ثبت‌شده (#TRZ-XXXX)</span>
              {(data?.errors || []).slice(0, 5).map((e) => (
                <div
                  key={e.id}
                  className="p-2.5 rounded bg-[#0F0F0F] border border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-error mr-2" dir="ltr">{e.ticketId}</span>
                    <span className="font-mono text-[#ADABAA] mr-2" dir="ltr">{e.httpMethod} {e.path}</span>
                    <span>{e.userMessage}</span>
                  </div>
                  {!e.resolved ? (
                    <button
                      type="button"
                      onClick={() =>
                        apiFetch(`/super-admin/errors/${e.id}/resolve`, { method: "PATCH" }).then(() => refetch())
                      }
                      className="px-2.5 py-1 rounded bg-electric-cyan/15 text-electric-cyan cursor-pointer"
                    >
                      حل شد
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-success">
                      <CheckCircle2 className="w-3.5 h-3.5" /> حل‌شده
                    </span>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* Inbound Demo Leads & Support Tickets (5 cols) */}
          <article className="lg:col-span-5 rounded-lg bg-[#181818] border border-[#27272A] p-4 flex flex-col gap-4">
            <h2 className="font-title text-title-lg">لیدهای ورودی دمو از سایت معرفی</h2>
            <div className="flex flex-col gap-2.5">
              {(data?.leads || []).map((lead) => (
                <div
                  key={lead.id}
                  className="p-3 rounded bg-[#0F0F0F] border border-[#27272A] flex flex-col gap-1.5 text-body-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label">{lead.instituteName}</span>
                    <select
                      value={lead.status}
                      onChange={(e) =>
                        apiFetch(`/super-admin/leads/${lead.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ status: e.target.value }),
                        }).then(() => refetch())
                      }
                      className="px-2 py-1 rounded bg-[#181818] border border-[#27272A] text-[11px]"
                    >
                      <option value="NEW">جدید</option>
                      <option value="CONTACTED">در حال مذاکره</option>
                      <option value="CONVERTED">تبدیل به مشتری</option>
                      <option value="REJECTED">منصرف‌شده</option>
                    </select>
                  </div>
                  <div className="text-[12px] text-[#ADABAA]">
                    {lead.directorName} • <span className="font-mono" dir="ltr">{lead.phone}</span> • ظرفیت: {lead.estimatedStudents}
                  </div>
                </div>
              ))}
            </div>

            {data && data.tickets.length > 0 && (
              <div className="pt-3 border-t border-[#27272A] flex flex-col gap-2">
                <h3 className="font-label text-label-sm text-electric-cyan">تیکت‌های پشتیبانی سریع کاربران</h3>
                {data.tickets.map((t) => (
                  <div key={t.id} className="p-2.5 rounded bg-[#0F0F0F] border border-[#27272A] text-xs">
                    <span className="font-mono text-electric-cyan ml-2" dir="ltr">{t.ticketId}</span>
                    <span>{t.note}</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      </main>

      {/* Add Institute Modal */}
      {addInstOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-[#181818] border border-[#27272A] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-lg">افزودن موسسه آموزشی جدید</h3>
              <button type="button" onClick={() => setAddInstOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateInstitute} className="flex flex-col gap-3">
              <input type="text" required value={instName} onChange={(e) => setInstName(e.target.value)} placeholder="نام موسسه (مثلاً آکادمی شریف)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]" />
              <div className="grid grid-cols-2 gap-2.5">
                <input type="text" dir="ltr" required value={instCode} onChange={(e) => setInstCode(e.target.value)} placeholder="Code (SHARIF)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
                <input type="text" dir="ltr" required value={instDomain} onChange={(e) => setInstDomain(e.target.value)} placeholder="sharif.tarazyab.ir" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={instPlan} onChange={(e) => setInstPlan(e.target.value as "Starter" | "Pro" | "Enterprise")} className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]">
                  <option value="Starter">Starter</option>
                  <option value="Pro">Pro</option>
                  <option value="Enterprise">Enterprise</option>
                </select>
                <input type="number" dir="ltr" value={instSeats} onChange={(e) => setInstSeats(Number(e.target.value))} placeholder="ظرفیت" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              </div>
              <input type="text" required value={dirName} onChange={(e) => setDirName(e.target.value)} placeholder="نام و نام خانوادگی مدیر موسسه" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]" />
              <input type="tel" dir="ltr" required value={dirPhone} onChange={(e) => setDirPhone(e.target.value)} placeholder="شماره موبایل مدیر (09...)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              <input type="text" dir="ltr" value={dirPass} onChange={(e) => setDirPass(e.target.value)} placeholder="رمز عبور مدیر (خالی = تصادفی)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              <button type="submit" className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer">
                ثبت موسسه و ساخت حساب مدیر
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manual User Provisioning Modal */}
      {addUserOpen && currentInst && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-[#181818] border border-[#27272A] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-lg">ساخت کاربر در {currentInst.name}</h3>
              <button type="button" onClick={() => setAddUserOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateManualUser} className="flex flex-col gap-3">
              <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as "INSTITUTE_DIRECTOR" | "CONSULTANT" | "STUDENT")} className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]">
                <option value="STUDENT">دانش‌آموز</option>
                <option value="CONSULTANT">مشاور تحصیلی</option>
                <option value="INSTITUTE_DIRECTOR">رئیس موسسه</option>
              </select>
              <input type="text" required value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="نام و نام خانوادگی" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]" />
              <input type="tel" dir="ltr" required value={newUserPhone} onChange={(e) => setNewUserPhone(e.target.value)} placeholder="شماره موبایل (09...)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              {newUserRole === "STUDENT" && (
                <select value={newUserConsultantId} onChange={(e) => setNewUserConsultantId(e.target.value)} className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A]">
                  <option value="">انتخاب مشاور اختصاصی (اختیاری)</option>
                  {currentInst.hierarchy.consultants.map((c) => (
                    <option key={c.id} value={c.id}>{c.fullName}</option>
                  ))}
                </select>
              )}
              <input type="text" dir="ltr" value={newUserPass} onChange={(e) => setNewUserPass(e.target.value)} placeholder="رمز عبور دلخواه (خالی = تولید خودکار امن)" className="min-h-[42px] px-3 rounded bg-[#0F0F0F] border border-[#27272A] font-mono" />
              <button type="submit" className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer">
                ایجاد حساب کاربری
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
