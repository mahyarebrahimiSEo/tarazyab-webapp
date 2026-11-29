"use client";

import React, { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  FileText,
  KeyRound,
  Mic,
  Plus,
  Printer,
  Search,
  Send,
  Square,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, FriendlyApiError } from "@/lib/api";
import { useUiFeedback } from "@/components/providers";

const DAYS_FA = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
const QUICK_SNIPPETS = [
  "عالی بود، همین نظم را حفظ کن!",
  "تست‌های زمان‌دار فیزیک را بیشتر کن.",
  "لطفاً تحلیل غلط‌های امروز را یادداشت کن.",
  "فردا یک پارت جبرانی برای ریاضی اضافه کردم.",
];

interface RosterStudent {
  id: string;
  fullName: string;
  phone: string;
  grade: string;
  field: string;
  targetTaraz: number;
  latestTaraz: number;
  weeklyHours: number;
  currentStreak: number;
  dailyStatus: "COMPLETED" | "IN_PROGRESS" | "MISSING";
  executionRate: number;
  hasCompletedOnboarding: boolean;
  hasUnreviewedSurvey: boolean;
}

interface StudentWorkspaceDetail {
  student: {
    id: string;
    fullName: string;
    phone: string;
    parentPhone?: string | null;
    grade?: string;
    field?: string;
    targetTaraz?: number;
    currentStreak: number;
    hasCompletedOnboarding: boolean;
    weeklyHours: number;
    weeklyTests: number;
    latestTaraz: number;
  };
  onboardingSurvey: {
    id: string;
    isReviewed: boolean;
    completedAt: string;
    answers: Record<string, unknown>;
  } | null;
  warnings: string[];
  weakSubjects: string[];
  activePlan: {
    id: string;
    weekLabel: string;
    tasks: Array<{
      id: string;
      dayOfWeek: number;
      subject: string;
      topic: string;
      resourceTitle?: string | null;
      targetMins: number;
      targetTests: number;
      status: string;
      studentNotes?: string | null;
    }>;
  } | null;
  dailyReports: Array<{
    id: string;
    dateStr: string;
    totalStudyMins: number;
    totalTests: number;
    feedbackText?: string | null;
    feedbackAudioUrl?: string | null;
  }>;
  examScores: Array<{
    id: string;
    examProvider: string;
    examTitle: string;
    examDate: string;
    overallTaraz: number;
    subjectBreakdown: Array<{ subject: string; percent: number }>;
  }>;
  scheduledExams: Array<{
    id: string;
    examProvider: string;
    examTitle: string;
    examDate: string;
    isCompleted: boolean;
  }>;
}

export function ConsultantWorkspace({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const { showError, showToast } = useUiFeedback();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "IN_PROGRESS" | "MISSING">("ALL");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [mobileRosterOpen, setMobileRosterOpen] = useState(false);

  const [workTab, setWorkTab] = useState<"plan" | "feedback" | "exams">("plan");
  const [mobileDay, setMobileDay] = useState(0);

  // Add Task Modal
  const [addTaskDay, setAddTaskDay] = useState<number | null>(null);
  const [taskSubject, setTaskSubject] = useState("زیست‌شناسی ۳");
  const [taskTopic, setTaskTopic] = useState("");
  const [taskResource, setTaskResource] = useState("");
  const [taskTests, setTaskTests] = useState(35);
  const [taskMins, setTaskMins] = useState(90);

  // Survey Drawer & Report Card Modal
  const [surveyDrawerOpen, setSurveyDrawerOpen] = useState(false);
  const [reportCardOpen, setReportCardOpen] = useState(false);

  // Direct Student Registration Modal (Doc 08)
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [newStName, setNewStName] = useState("");
  const [newStPhone, setNewStPhone] = useState("");
  const [newStParentPhone, setNewStParentPhone] = useState("");
  const [newStGrade, setNewStGrade] = useState("دوازدهم");
  const [newStField, setNewStField] = useState("تجربی");
  const [newStPassword, setNewStPassword] = useState("");
  const [issuedCreds, setIssuedCreds] = useState<{
    phone: string;
    username: string;
    password: string;
    smsPreview: string;
  } | null>(null);

  // Dual Feedback (Text + Voice Recorder)
  const [feedbackText, setFeedbackText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Exam Scheduler
  const [schedProvider, setSchedProvider] = useState("کانون قلم‌چی");
  const [schedTitle, setSchedTitle] = useState("آزمون جامع آذر");
  const [schedDate, setSchedDate] = useState("1404-09-28");

  const { data: rosterData } = useQuery<{
    summary: { totalStudents: number; completedToday: number; inProgressToday: number; missingToday: number };
    students: RosterStudent[];
  }>({
    queryKey: ["consultant-roster"],
    queryFn: () => apiFetch("/consultant/roster"),
  });

  const { data: textbooksData } = useQuery<{
    textbooks: Array<{ id: string; title: string; stream: string }>;
  }>({
    queryKey: ["curriculum-textbooks"],
    queryFn: () => apiFetch("/curriculum/textbooks"),
  });

  useEffect(() => {
    if (!selectedStudentId && rosterData?.students?.length) {
      setSelectedStudentId(rosterData.students[0].id);
    }
  }, [rosterData, selectedStudentId]);

  const { data: detail, refetch: refetchDetail } = useQuery<StudentWorkspaceDetail>({
    queryKey: ["consultant-student", selectedStudentId],
    queryFn: () => apiFetch(`/consultant/students/${selectedStudentId}`),
    enabled: Boolean(selectedStudentId),
  });

  const filteredStudents = (rosterData?.students || []).filter((s) => {
    const matchesSearch =
      !search.trim() || s.fullName.includes(search.trim()) || s.phone.includes(search.trim());
    const matchesStatus = statusFilter === "ALL" || s.dailyStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  async function handleAddPlanTask(e: React.FormEvent) {
    e.preventDefault();
    if (addTaskDay === null || !selectedStudentId) return;
    try {
      await apiFetch("/consultant/plans/tasks", {
        method: "POST",
        body: JSON.stringify({
          studentId: selectedStudentId,
          dayOfWeek: addTaskDay,
          subject: taskSubject,
          topic: taskTopic,
          resourceTitle: taskResource || undefined,
          targetMins: Number(taskMins) || 90,
          targetTests: Number(taskTests) || 30,
        }),
      });
      setAddTaskDay(null);
      setTaskTopic("");
      showToast("آیتم درسی به برنامه هفتگی اضافه شد.");
      refetchDetail();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleDeleteTask(taskId: string) {
    try {
      await apiFetch(`/consultant/plans/tasks/${taskId}`, { method: "DELETE" });
      showToast("آیتم درسی حذف شد.");
      refetchDetail();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleClonePreviousWeek() {
    if (!selectedStudentId) return;
    try {
      await apiFetch(`/consultant/plans/${selectedStudentId}/clone`, { method: "POST" });
      showToast("برنامه هفته قبل با موفقیت کپی شد.");
      refetchDetail();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleToggleRecording() {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => setRecordedAudioUrl(String(reader.result));
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      setIsRecording(true);
    } catch {
      showError({
        code: "MIC_DENIED",
        ticketId: "#TRZ-5102",
        message: "دسترسی به میکروفون مرورگر مجاز نشده است.",
        hint: "در نوار آدرس مرورگر، دسترسی میکروفون را فعال کنید یا فیدبک را به صورت متنی بفرستید.",
        action: "RETRY",
      });
    }
  }

  async function handleSendFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    try {
      await apiFetch("/consultant/feedback", {
        method: "POST",
        body: JSON.stringify({
          studentId: selectedStudentId,
          feedbackText: feedbackText.trim() || undefined,
          feedbackAudioUrl: recordedAudioUrl || undefined,
        }),
      });
      setFeedbackText("");
      setRecordedAudioUrl(null);
      showToast("بازخورد شما با موفقیت به پنل دانش‌آموز ارسال شد.");
      refetchDetail();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleScheduleExam(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    try {
      await apiFetch("/consultant/exams/schedule", {
        method: "POST",
        body: JSON.stringify({
          studentId: selectedStudentId,
          examProvider: schedProvider,
          examTitle: schedTitle,
          examDate: schedDate,
        }),
      });
      showToast("آزمون زمان‌بندی شد؛ پاپ‌آپ ثبت تراز در پنل دانش‌آموز فعال خواهد شد.");
      refetchDetail();
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleRegisterStudent(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{
        student: { id: string };
        issuedCredentials: { phone: string; username: string; password: string; smsPreview: string };
      }>("/consultant/students", {
        method: "POST",
        body: JSON.stringify({
          fullName: newStName,
          phone: newStPhone,
          parentPhone: newStParentPhone || undefined,
          grade: newStGrade,
          field: newStField,
          password: newStPassword.trim() || undefined,
        }),
      });
      setIssuedCreds(res.issuedCredentials);
      setSelectedStudentId(res.student.id);
      queryClient.invalidateQueries({ queryKey: ["consultant-roster"] });
      showToast("داوطلب جدید ثبت شد و پیامک اطلاعات ورود آماده ارسال است.");
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  function renderStatusDot(status: RosterStudent["dailyStatus"]) {
    if (status === "COMPLETED") return <span className="w-2.5 h-2.5 rounded-full bg-electric-cyan cyan-dot-glow" title="تکمیل‌شده" />;
    if (status === "IN_PROGRESS") return <span className="w-2.5 h-2.5 rounded-full bg-amber-400" title="در حال انجام" />;
    return <span className="w-2.5 h-2.5 rounded-full bg-error" title="بدون گزارش" />;
  }

  const RosterPanel = (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-title text-title-lg">مانیتورینگ زنده</h2>
        <button
          type="button"
          onClick={() => {
            setIssuedCreds(null);
            setNewStName("");
            setNewStPhone("");
            setNewStPassword("");
            setRegisterModalOpen(true);
          }}
          className="px-3 py-1.5 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm inline-flex items-center gap-1 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          داوطلب جدید
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجوی دانش‌آموز..."
          className="w-full min-h-[40px] pr-9 pl-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "ALL", label: `همه (${rosterData?.summary.totalStudents || 0})` },
            { id: "COMPLETED", label: "تکمیل" },
            { id: "IN_PROGRESS", label: "در حال انجام" },
            { id: "MISSING", label: "بدون گزارش" },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-label border cursor-pointer ${
              statusFilter === f.id
                ? "border-electric-cyan bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                : "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pl-1">
        {filteredStudents.map((s) => {
          const active = selectedStudentId === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setSelectedStudentId(s.id);
                  setMobileRosterOpen(false);
                }}
                className={`w-full p-3 rounded-md border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "border-electric-cyan bg-light-primary-container/35 dark:bg-dark-primary-container/35"
                    : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:border-light-outline dark:hover:border-dark-outline"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center font-label text-label-sm shrink-0">
                    {s.fullName.slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-label text-label-sm truncate flex items-center gap-1.5">
                      {s.fullName}
                      {s.hasUnreviewedSurvey && (
                        <span className="w-2 h-2 rounded-full bg-electric-cyan" title="پرسشنامه جدید" />
                      )}
                    </div>
                    <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {s.field} • تراز{" "}
                      <span className="font-mono" dir="ltr">
                        {s.latestTaraz || "---"}
                      </span>
                    </div>
                  </div>
                </div>
                {renderStatusDot(s.dailyStatus)}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div data-embedded={embedded || undefined} className="w-full flex-1 min-h-0 flex flex-col gap-3 lg:h-full">
      {/* Mobile Student Selector Bar */}
      <div className="lg:hidden flex items-center justify-between gap-2 p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
        <button
          type="button"
          onClick={() => setMobileRosterOpen(true)}
          className="inline-flex items-center gap-2 font-label text-label-sm"
        >
          <Users className="w-4 h-4 text-electric-cyan" />
          <span>{detail?.student.fullName || "انتخاب دانش‌آموز"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setIssuedCreds(null);
            setRegisterModalOpen(true);
          }}
          className="px-3 py-1.5 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm"
        >
          + داوطلب جدید
        </button>
      </div>

      {/* Master-Detail Desktop Grid (Independent Column Scrolls, Zero Outer Scroll) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:overflow-hidden">
        {/* Right Column (3 cols): Live Student Roster */}
        <aside className="hidden lg:flex lg:col-span-3 h-full min-h-0 flex-col rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 overflow-hidden">
          {RosterPanel}
        </aside>

        {/* Main Left Column (9 cols): Selected Student Workspace */}
        <section className="lg:col-span-9 h-full min-h-0 min-w-0 flex flex-col gap-4 lg:overflow-y-auto lg:pl-1">
          {!detail ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              یک دانش‌آموز را از لیست انتخاب کنید یا داوطلب جدید ثبت نمایید.
            </div>
          ) : (
            <>
              {/* Top Student Header */}
              <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <h2 className="font-title text-title-lg">{detail.student.fullName}</h2>
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {detail.student.grade} {detail.student.field} • هدف:{" "}
                      <span className="font-mono" dir="ltr">{detail.student.targetTaraz?.toLocaleString()}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSurveyDrawerOpen(true);
                      if (detail.onboardingSurvey && !detail.onboardingSurvey.isReviewed) {
                        apiFetch(`/consultant/surveys/${detail.student.id}/reviewed`, {
                          method: "PATCH",
                        }).then(() => queryClient.invalidateQueries({ queryKey: ["consultant-roster"] }));
                      }
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-cyan inline-flex items-center gap-1.5 text-label-sm cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-electric-cyan" />
                    مشاهده فرم شناخت اولیه
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">تراز فعلی</div>
                      <div className="font-mono text-title-lg tabular-nums" dir="ltr">
                        {detail.student.latestTaraz ? detail.student.latestTaraz.toLocaleString() : "---"}
                      </div>
                    </div>
                    <div className="w-px h-8 bg-light-outline-variant dark:bg-dark-outline-variant" />
                    <div>
                      <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">مطالعه هفته</div>
                      <div className="font-mono text-title-lg tabular-nums text-light-primary dark:text-electric-cyan" dir="ltr">
                        {detail.student.weeklyHours}h
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setReportCardOpen(true)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded border border-electric-cyan text-light-primary dark:text-electric-cyan hover:bg-light-primary-container dark:hover:bg-dark-primary-container inline-flex items-center gap-1.5 text-label-sm cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    صدور کارنامه هفتگی اولیا
                  </button>
                </div>
              </article>

              {/* Automated Diagnostic Warnings */}
              {detail.warnings.length > 0 && (
                <div className="p-3.5 rounded-md bg-amber-500/10 border border-amber-500/40 text-amber-300 flex items-center gap-2.5 text-body-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{detail.warnings[0]}</span>
                </div>
              )}

              {/* Workspace Tabs */}
              <div className="inline-flex flex-wrap p-1 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant gap-1 w-fit">
                {(
                  [
                    { id: "plan", label: "چیدمان و ویرایش برنامه هفتگی" },
                    { id: "feedback", label: "گزارش امروز و فیدبک" },
                    { id: "exams", label: "آزمون‌ها و تحلیل تراز" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkTab(t.id)}
                    className={`px-3.5 py-2 rounded-sm font-label text-label-sm transition-colors cursor-pointer ${
                      workTab === t.id
                        ? "bg-electric-cyan text-on-electric-cyan"
                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: 7-Day Interactive Weekly Plan Builder */}
              {workTab === "plan" && (
                <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-label text-label-lg">
                      برنامه هفتگی (شنبه تا جمعه) — {detail.activePlan?.weekLabel}
                    </h3>
                    <button
                      type="button"
                      onClick={handleClonePreviousWeek}
                      className="px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-label-sm inline-flex items-center gap-1.5 hover:border-electric-cyan cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      کپی از هفته قبل
                    </button>
                  </header>

                  {/* Mobile Day Selector Chips (Stitch Doc 04) */}
                  <div className="flex md:hidden gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {DAYS_FA.map((day, idx) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setMobileDay(idx)}
                        className={`px-3 py-1.5 rounded-full text-label-sm whitespace-nowrap border ${
                          mobileDay === idx
                            ? "border-electric-cyan bg-electric-cyan text-on-electric-cyan"
                            : "border-light-outline-variant dark:border-dark-outline-variant"
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>

                  {/* 7-Day Columns */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-2.5">
                    {DAYS_FA.map((dayName, dayIdx) => {
                      const dayTasks = (detail.activePlan?.tasks || []).filter(
                        (t) => t.dayOfWeek === dayIdx
                      );
                      return (
                        <div
                          key={dayName}
                          className={`${
                            mobileDay === dayIdx ? "flex" : "hidden md:flex"
                          } p-2.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex-col gap-2 min-h-[180px]`}
                        >
                          <div className="text-center font-label text-label-sm pb-1.5 border-b border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-electric-cyan">
                            {dayName}
                          </div>
                          {dayTasks.map((task) => (
                            <div
                              key={task.id}
                              className="p-2 rounded-sm bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-label text-[12px] truncate">{task.subject}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task.id)}
                                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-error cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                                {task.topic}
                              </span>
                              <div className="flex items-center justify-between text-[11px] pt-1">
                                <span className="font-mono text-electric-cyan">{task.targetTests} تست</span>
                                {task.status === "COMPLETED" && (
                                  <Check className="w-3.5 h-3.5 text-electric-cyan" />
                                )}
                              </div>
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() => setAddTaskDay(dayIdx)}
                            className="mt-auto py-1.5 rounded-sm border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-electric-cyan hover:text-electric-cyan inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            افزودن درس
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </article>
              )}

              {/* TAB 2: TODAY REPORT & DUAL FEEDBACK */}
              {workTab === "feedback" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <article className="xl:col-span-6 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3">
                    <h3 className="font-title text-title-lg">وضعیت اجرای برنامه و یادداشت‌های داوطلب</h3>
                    <div className="flex flex-col gap-2">
                      {(detail.activePlan?.tasks || []).slice(0, 6).map((t) => (
                        <div
                          key={t.id}
                          className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-label text-label-sm">{t.subject} • {t.topic}</div>
                            {t.studentNotes && (
                              <div className="text-[11px] text-electric-cyan mt-0.5">یادداشت: {t.studentNotes}</div>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] ${
                              t.status === "COMPLETED"
                                ? "bg-electric-cyan/15 text-electric-cyan"
                                : "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            }`}
                          >
                            {t.status === "COMPLETED" ? "تکمیل" : "مانده"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>

                  <article className="xl:col-span-6 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                    <h3 className="font-title text-title-lg">ارسال بازخورد دوگانه (متنی و صوتی)</h3>

                    {/* Quick Snippets */}
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_SNIPPETS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setFeedbackText((prev) => (prev ? `${prev} ${s}` : s))}
                          className="px-2.5 py-1 rounded-full text-[11px] border border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-cyan cursor-pointer"
                        >
                          + {s}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleSendFeedback} className="flex flex-col gap-3">
                      <textarea
                        rows={4}
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        placeholder="بازخورد تخصصی خود را برای داوطلب بنویسید..."
                        className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                      />

                      {/* Voice Recorder Box */}
                      <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          className={`min-h-[40px] px-4 rounded inline-flex items-center gap-2 font-label text-label-sm cursor-pointer ${
                            isRecording
                              ? "bg-error text-on-error animate-pulse"
                              : "border border-electric-cyan text-light-primary dark:text-electric-cyan"
                          }`}
                        >
                          {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                          {isRecording ? "توقف ضبط ویس" : "ضبط بازخورد صوتی"}
                        </button>
                        {recordedAudioUrl && (
                          <audio controls src={recordedAudioUrl} className="h-9 flex-1" />
                        )}
                      </div>

                      <button
                        type="submit"
                        className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        ارسال بازخورد به داوطلب
                      </button>
                    </form>
                  </article>
                </div>
              )}

              {/* TAB 3: EXAMS SCHEDULER & TARAZ ANALYTICS */}
              {workTab === "exams" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <article className="xl:col-span-7 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-title text-title-lg">منحنی روند تراز و هشدار نقاط ضعف</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {detail.weakSubjects.map((w) => (
                          <span key={w} className="px-2.5 py-0.5 rounded-full bg-error/15 text-error text-[11px]">
                            افت/ضعف: {w}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={detail.examScores}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#2C2C2C" />
                          <XAxis dataKey="examTitle" stroke="#ADABAA" fontSize={11} />
                          <YAxis domain={["dataMin - 200", "dataMax + 200"]} stroke="#ADABAA" fontSize={11} />
                          <Tooltip contentStyle={{ backgroundColor: "#1E1E1E", borderColor: "#2C2C2C", borderRadius: 10 }} />
                          <Line type="monotone" dataKey="overallTaraz" stroke="#00E5FF" strokeWidth={2.5} dot={{ fill: "#00E5FF", r: 4 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </article>

                  <article className="xl:col-span-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                    <h3 className="font-title text-title-lg inline-flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-electric-cyan" />
                      زمان‌بندی آزمون آینده (فعال‌سازی پاپ‌آپ)
                    </h3>
                    <form onSubmit={handleScheduleExam} className="flex flex-col gap-3">
                      <select
                        value={schedProvider}
                        onChange={(e) => setSchedProvider(e.target.value)}
                        className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                      >
                        <option>کانون قلم‌چی</option>
                        <option>موسسه ماز</option>
                        <option>گزینه دو</option>
                        <option>گاج</option>
                        <option>سنجش</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={schedTitle}
                        onChange={(e) => setSchedTitle(e.target.value)}
                        placeholder="عنوان آزمون (مثلاً آزمون جامع ۲۸ آذر)"
                        className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        required
                        value={schedDate}
                        onChange={(e) => setSchedDate(e.target.value)}
                        placeholder="1404-09-28"
                        className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                      />
                      <button
                        type="submit"
                        className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer"
                      >
                        ثبت در تقویم دانش‌آموز
                      </button>
                    </form>

                    <div className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        آزمون‌های زمان‌بندی‌شده:
                      </span>
                      {detail.scheduledExams.map((ex) => (
                        <div key={ex.id} className="flex items-center justify-between text-body-sm py-1">
                          <span>{ex.examTitle}</span>
                          <span className="font-mono text-label-sm text-electric-cyan" dir="ltr">
                            {ex.examDate}
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Mobile Roster Drawer */}
      {mobileRosterOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 flex justify-start">
          <div className="w-80 max-w-[90vw] h-full bg-light-surface-container dark:bg-dark-surface-container p-4 flex flex-col gap-3">
            <div className="flex justify-end">
              <button type="button" onClick={() => setMobileRosterOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {RosterPanel}
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {addTaskDay !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-lg">افزودن درس برای {DAYS_FA[addTaskDay]}</h3>
              <button type="button" onClick={() => setAddTaskDay(null)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddPlanTask} className="flex flex-col gap-3">
              <select
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
              >
                {(textbooksData?.textbooks || []).slice(0, 20).map((b) => (
                  <option key={b.id} value={b.title}>{b.title} ({b.stream})</option>
                ))}
                <option value="مرور جامع">مرور جامع و آزمونک</option>
              </select>
              <input
                type="text"
                required
                value={taskTopic}
                onChange={(e) => setTaskTopic(e.target.value)}
                placeholder="مبحث دقیق (مثلاً فصل ۲ • حرکت‌شناسی)"
                className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
              />
              <input
                type="text"
                value={taskResource}
                onChange={(e) => setTaskResource(e.target.value)}
                placeholder="منبع تستی (مثلاً خیلی سبز / میکرو گاج)"
                className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
              />
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm">زمان هدف (دقیقه)</span>
                  <input type="number" dir="ltr" value={taskMins} onChange={(e) => setTaskMins(Number(e.target.value))} className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm">تعداد تست هدف</span>
                  <input type="number" dir="ltr" value={taskTests} onChange={(e) => setTaskTests(Number(e.target.value))} className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
              </div>
              <button type="submit" className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer">
                ذخیره در برنامه
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Direct Student Provisioning Modal (Doc 08) */}
      {registerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-lg">ثبت‌نام مستقیم داوطلب جدید</h3>
              <button type="button" onClick={() => setRegisterModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>

            {issuedCreds ? (
              <div className="flex flex-col gap-3">
                <div className="p-4 rounded-md bg-electric-cyan/10 border border-electric-cyan/40 flex flex-col gap-2">
                  <div className="font-label text-label-lg text-electric-cyan">حساب داوطلب با موفقیت ساخته شد!</div>
                  <div className="text-body-sm flex justify-between">
                    <span>نام کاربری (موبایل):</span>
                    <strong className="font-mono" dir="ltr">{issuedCreds.phone}</strong>
                  </div>
                  <div className="text-body-sm flex justify-between">
                    <span>رمز عبور اولیه:</span>
                    <strong className="font-mono text-electric-cyan" dir="ltr">{issuedCreds.password}</strong>
                  </div>
                </div>
                <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-label-sm">
                  پیش‌نمایش پیامک ارسالی: {issuedCreds.smsPreview}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`نام کاربری: ${issuedCreds.phone}\nرمز عبور: ${issuedCreds.password}`);
                    showToast("اطلاعات ورود کپی شد.");
                  }}
                  className="min-h-[44px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer"
                >
                  کپی اطلاعات ورود و بستن
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterStudent} className="flex flex-col gap-3">
                <input type="text" required value={newStName} onChange={(e) => setNewStName(e.target.value)} placeholder="نام و نام خانوادگی داوطلب" className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant" />
                <input type="tel" dir="ltr" required value={newStPhone} onChange={(e) => setNewStPhone(e.target.value)} placeholder="شماره موبایل داوطلب (09...)" className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left" />
                <input type="tel" dir="ltr" value={newStParentPhone} onChange={(e) => setNewStParentPhone(e.target.value)} placeholder="شماره موبایل اولیا (اختیاری)" className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left" />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={newStGrade} onChange={(e) => setNewStGrade(e.target.value)} className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>دهم</option>
                    <option>یازدهم</option>
                    <option>دوازدهم</option>
                    <option>فارغ‌التحصیل</option>
                  </select>
                  <select value={newStField} onChange={(e) => setNewStField(e.target.value)} className="min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>تجربی</option>
                    <option>ریاضی</option>
                    <option>انسانی</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input type="text" dir="ltr" value={newStPassword} onChange={(e) => setNewStPassword(e.target.value)} placeholder="رمز عبور (خالی = تولید خودکار امن)" className="flex-1 min-h-[42px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left" />
                  <button
                    type="button"
                    onClick={() => setNewStPassword(`Tz#${Math.floor(10000 + Math.random() * 89999)}k`)}
                    className="px-3 rounded border border-electric-cyan text-electric-cyan inline-flex items-center gap-1 text-label-sm cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    تولید
                  </button>
                </div>
                <button type="submit" className="min-h-[44px] mt-1 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg cursor-pointer">
                  ثبت داوطلب و صدور دسترسی
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 6-Axis Diagnostic Survey Slide-Over Drawer */}
      {surveyDrawerOpen && detail && (
        <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
          <div className="w-full max-w-lg h-full overflow-y-auto bg-light-surface-container dark:bg-dark-surface-container border-r border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-3">
              <div>
                <h3 className="font-headline text-headline-md">شناسنامه شناخت اولیه داوطلب</h3>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {detail.student.fullName}
                </span>
              </div>
              <button type="button" onClick={() => setSurveyDrawerOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!detail.onboardingSurvey ? (
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                این داوطلب هنوز در اولین ورود خود فرم ۶ محوره شناخت اولیه را تکمیل نکرده است.
              </p>
            ) : (
              <div className="flex flex-col gap-3 text-body-sm">
                {Object.entries(detail.onboardingSurvey.answers).map(([axis, val]) => (
                  <div key={axis} className="p-3.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="font-label text-label-sm text-light-primary dark:text-electric-cyan mb-1.5">
                      {axis}
                    </div>
                    <pre className="whitespace-pre-wrap font-body text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {JSON.stringify(val, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable / PDF Weekly Parent Report Card Modal */}
      {reportCardOpen && detail && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <article className="w-full max-w-xl rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-electric-cyan/40 p-6 flex flex-col gap-5">
            <header className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-4">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="تراز‌یاب" className="w-11 h-11 object-contain" />
                <div>
                  <h3 className="font-headline text-title-lg">کارنامه تحلیلی هفتگی اولیا</h3>
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    سامانه هوشمند تراز‌یاب • گزارش رسمی عملکرد
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setReportCardOpen(false)} className="no-print cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">نام داوطلب</div>
                <div className="font-label text-label-sm mt-1">{detail.student.fullName}</div>
              </div>
              <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">مطالعه هفته</div>
                <div className="font-mono text-title-lg text-electric-cyan mt-0.5" dir="ltr">{detail.student.weeklyHours}h</div>
              </div>
              <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">تست‌های هفته</div>
                <div className="font-mono text-title-lg mt-0.5" dir="ltr">{detail.student.weeklyTests}</div>
              </div>
              <div className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">آخرین تراز</div>
                <div className="font-mono text-title-lg mt-0.5" dir="ltr">{detail.student.latestTaraz || "---"}</div>
              </div>
            </div>

            <div className="p-4 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm">
              <strong>جمع‌بندی مشاور:</strong>{" "}
              {detail.dailyReports[0]?.feedbackText ||
                "روند اجرای برنامه منظم بوده و تست‌زنی دروس تخصصی مطابق بودجه‌بندی آزمون پیش می‌رود."}
            </div>

            <div className="flex items-center justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[42px] px-5 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                چاپ یا ذخیره PDF رسمی
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
