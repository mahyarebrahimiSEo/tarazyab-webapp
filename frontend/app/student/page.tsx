"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarCheck,
  Check,
  CheckCircle2,
  CloudRain,
  Edit3,
  Flame,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Timer,
  TrendingUp,
  Volume2,
  Wifi,
  WifiOff,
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
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { apiFetch, FriendlyApiError } from "@/lib/api";
import { ambientAudio } from "@/lib/ambient-audio";
import { useUiFeedback } from "@/components/providers";

interface StudyTask {
  id: string;
  dayOfWeek: number;
  subject: string;
  topic: string;
  resourceTitle?: string | null;
  targetMins: number;
  targetTests: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED";
  completedMins: number;
  completedTests: number;
  studentNotes?: string | null;
}

interface HabitItem {
  id: string;
  title: string;
  currentStreak: number;
  bestStreak: number;
  completedToday: boolean;
}

interface ExamScoreItem {
  id: string;
  examProvider: string;
  examTitle: string;
  examDate: string;
  overallTaraz: number;
  regionalRank?: number | null;
  subjectBreakdown: Array<{ subject: string; percent: number }>;
}

interface StudentDashboardData {
  student: {
    id: string;
    fullName: string;
    grade?: string;
    field?: string;
    targetTaraz?: number;
    currentStreak: number;
    instituteName?: string;
    cohortName?: string;
  };
  consultant: { id: string; fullName: string; phone: string } | null;
  todayDateStr: string;
  progressPercent: number;
  todayTasks: StudyTask[];
  habits: HabitItem[];
  examScores: ExamScoreItem[];
  subjectInsights: Array<{
    subject: string;
    avgPercent: number;
    latestPercent: number;
    trend: number;
    status: "WEAK" | "STRONG";
  }>;
  activeExamPrompt: {
    id: string;
    examProvider: string;
    examTitle: string;
    examDate: string;
  } | null;
  latestFeedback: {
    id: string;
    dateStr: string;
    feedbackText?: string | null;
    feedbackAudioUrl?: string | null;
  } | null;
  recentReports: Array<{
    id: string;
    dateStr: string;
    totalStudyMins: number;
    totalTests: number;
    feedbackText?: string | null;
    feedbackAudioUrl?: string | null;
  }>;
  announcements: Array<{ id: string; title: string; message: string; createdAt: string }>;
}

type NavTab = "today" | "focus" | "habits" | "exams" | "feedback";

export default function StudentDashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showError, showToast } = useUiFeedback();

  const [activeTab, setActiveTab] = useState<NavTab>("today");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Task note editor & add personal task
  const [editingNoteTaskId, setEditingNoteTaskId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskSubject, setNewTaskSubject] = useState("");
  const [newTaskTopic, setNewTaskTopic] = useState("");
  const [newTaskTests, setNewTaskTests] = useState(25);

  // Habit creator
  const [newHabitTitle, setNewHabitTitle] = useState("");

  // Pomodoro Web Worker + Ambient Sound
  const workerRef = useRef<Worker | null>(null);
  const [pomoPresetMins, setPomoPresetMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoFullscreen, setPomoFullscreen] = useState(false);
  const [soundMode, setSoundMode] = useState<"off" | "lofi" | "rain">("off");

  // Voice playback state
  const [playingVoice, setPlayingVoice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Post-Exam Taraz Entry Modal (Stitch Screen 3b)
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [dismissedAutoModal, setDismissedAutoModal] = useState(false);
  const [examTaraz, setExamTaraz] = useState("6980");
  const [examRank, setExamRank] = useState("1180");
  const [examProvider, setExamProvider] = useState("کانون قلم‌چی");
  const [examTitle, setExamTitle] = useState("آزمون جامع آذر");
  const [subjMath, setSubjMath] = useState("66");
  const [subjPhysics, setSubjPhysics] = useState("58");
  const [subjChem, setSubjChem] = useState("78");
  const [subjBio, setSubjBio] = useState("83");

  const { data, isLoading, error, refetch } = useQuery<StudentDashboardData, FriendlyApiError>({
    queryKey: ["student-dashboard"],
    queryFn: () => apiFetch<StudentDashboardData>("/student/dashboard"),
  });

  useEffect(() => {
    if (error) {
      if (error.details.code === "SESSION_EXPIRED") {
        router.replace("/login");
      } else {
        showError(error.details, () => refetch());
      }
    }
  }, [error, router, showError, refetch]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      ambientAudio.stop();
    };
  }, []);

  // Initialize Dedicated Web Worker for Pomodoro (Doc 10)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const worker = new Worker("/pomodoro.worker.js");
    workerRef.current = worker;
    worker.onmessage = (e) => {
      if (e.data?.type === "TICK") {
        setSecondsLeft(e.data.remainingSeconds);
      } else if (e.data?.type === "COMPLETE") {
        setPomoRunning(false);
        showToast("آفرین! یک پارت تمرکز کامل ثبت شد.");
        apiFetch("/student/pomodoro", {
          method: "POST",
          body: JSON.stringify({ durationMins: pomoPresetMins, soundscape: soundMode }),
        }).then(() => queryClient.invalidateQueries({ queryKey: ["student-dashboard"] }));
      }
    };
    return () => worker.terminate();
  }, [pomoPresetMins, soundMode, queryClient, showToast]);

  // Auto-open Post-Exam Modal when consultant scheduled an exam
  useEffect(() => {
    if (data?.activeExamPrompt && !dismissedAutoModal) {
      setExamProvider(data.activeExamPrompt.examProvider);
      setExamTitle(data.activeExamPrompt.examTitle);
    }
  }, [data?.activeExamPrompt, dismissedAutoModal]);

  // Doc 10: Optimistic Update Mutation for Daily Task Ticks (0ms UI latency + Rollback on error)
  const toggleTaskMutation = useMutation({
    mutationFn: ({
      taskId,
      status,
      studentNotes,
    }: {
      taskId: string;
      status: StudyTask["status"];
      studentNotes?: string;
    }) =>
      apiFetch(`/student/tasks/${taskId}`, {
        method: "PATCH",
        idempotencyKey: `task-${taskId}-${status}-${Date.now()}`,
        body: JSON.stringify({ status, studentNotes }),
      }),
    onMutate: async ({ taskId, status, studentNotes }) => {
      await queryClient.cancelQueries({ queryKey: ["student-dashboard"] });
      const prev = queryClient.getQueryData<StudentDashboardData>(["student-dashboard"]);
      if (prev) {
        const updatedTasks = prev.todayTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                studentNotes: studentNotes !== undefined ? studentNotes : t.studentNotes,
              }
            : t
        );
        const done = updatedTasks.filter((t) => t.status === "COMPLETED").length;
        queryClient.setQueryData<StudentDashboardData>(["student-dashboard"], {
          ...prev,
          todayTasks: updatedTasks,
          progressPercent:
            updatedTasks.length > 0 ? Math.round((done / updatedTasks.length) * 100) : 0,
        });
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["student-dashboard"], ctx.prev);
      }
      if (err instanceof FriendlyApiError) showError(err.details);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
  });

  // Optimistic Update for Daily Habits
  const toggleHabitMutation = useMutation({
    mutationFn: (habitId: string) =>
      apiFetch(`/student/habits/${habitId}/toggle`, { method: "PATCH" }),
    onMutate: async (habitId) => {
      await queryClient.cancelQueries({ queryKey: ["student-dashboard"] });
      const prev = queryClient.getQueryData<StudentDashboardData>(["student-dashboard"]);
      if (prev) {
        queryClient.setQueryData<StudentDashboardData>(["student-dashboard"], {
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  completedToday: !h.completedToday,
                  currentStreak: !h.completedToday
                    ? h.currentStreak + 1
                    : Math.max(0, h.currentStreak - 1),
                }
              : h
          ),
        });
      }
      return { prev };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["student-dashboard"], ctx.prev);
      if (err instanceof FriendlyApiError) showError(err.details);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["student-dashboard"] }),
  });

  function handleTogglePomodoro() {
    if (!workerRef.current) return;
    if (pomoRunning) {
      workerRef.current.postMessage({ type: "PAUSE" });
      setPomoRunning(false);
    } else {
      workerRef.current.postMessage({ type: "START", seconds: secondsLeft });
      setPomoRunning(true);
    }
  }

  function handleResetPomodoro(mins = pomoPresetMins) {
    setPomoPresetMins(mins);
    setPomoRunning(false);
    setSecondsLeft(mins * 60);
    workerRef.current?.postMessage({ type: "RESET", seconds: mins * 60 });
  }

  function handleToggleSound(mode: "lofi" | "rain") {
    const next = ambientAudio.play(mode);
    setSoundMode(next);
  }

  async function handleAddPersonalTask(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/student/tasks", {
        method: "POST",
        body: JSON.stringify({
          subject: newTaskSubject,
          topic: newTaskTopic,
          targetTests: Number(newTaskTests) || 20,
          targetMins: 60,
        }),
      });
      setNewTaskSubject("");
      setNewTaskTopic("");
      setShowAddTask(false);
      showToast("تسک مطالعاتی شخصی به برنامه امروز اضافه شد.");
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleAddHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    try {
      await apiFetch("/student/habits", {
        method: "POST",
        body: JSON.stringify({ title: newHabitTitle.trim() }),
      });
      setNewHabitTitle("");
      showToast("عادت جدید به ردیاب اضافه شد.");
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleSubmitExamScore(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/student/exams", {
        method: "POST",
        body: JSON.stringify({
          scheduledExamId: data?.activeExamPrompt?.id,
          examProvider,
          examTitle,
          examDate: data?.activeExamPrompt?.examDate || "1404-09-14",
          overallTaraz: Number(examTaraz),
          regionalRank: Number(examRank) || undefined,
          subjectBreakdown: [
            { subject: "ریاضی", percent: Number(subjMath) || 0 },
            { subject: "فیزیک", percent: Number(subjPhysics) || 0 },
            { subject: "شیمی", percent: Number(subjChem) || 0 },
            { subject: "زیست", percent: Number(subjBio) || 0 },
          ],
        }),
      });
      setExamModalOpen(false);
      setDismissedAutoModal(true);
      showToast("کارنامه و تراز آزمون شما با موفقیت ثبت و به نمودار مشاور ارسال شد!");
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details);
    }
  }

  async function handleLogout() {
    ambientAudio.stop();
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const pomoProgress = 1 - secondsLeft / Math.max(1, pomoPresetMins * 60);
  const circleCircumference = 339.29;
  const latestExam = data?.examScores[data.examScores.length - 1];
  const prevExam = data && data.examScores.length > 1 ? data.examScores[data.examScores.length - 2] : null;
  const tarazDelta = latestExam && prevExam ? latestExam.overallTaraz - prevExam.overallTaraz : 0;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: "today", label: "برنامه امروز", icon: <CalendarCheck className="w-5 h-5" /> },
    { id: "focus", label: "اتاق تمرکز", icon: <Timer className="w-5 h-5" /> },
    { id: "habits", label: "ردیاب عادت‌ها", icon: <CheckCircle2 className="w-5 h-5" /> },
    { id: "exams", label: "نمودار تراز و آزمون‌ها", icon: <TrendingUp className="w-5 h-5" /> },
    { id: "feedback", label: "بازخورد مشاور", icon: <MessageSquare className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Collapsible Right Sidebar (Desktop lg+) */}
      <aside
        className={`hidden lg:flex flex-col justify-between shrink-0 bg-light-surface-container dark:bg-dark-surface-container border-l border-light-outline-variant dark:border-dark-outline-variant p-4 transition-all duration-200 ${
          sidebarCollapsed ? "w-[76px]" : "w-[244px]"
        }`}
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="inline-flex items-center gap-2.5 overflow-hidden">
              <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain shrink-0" />
              {!sidebarCollapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-title-lg truncate">
                    تراز‌<span className="text-electric-cyan">یاب</span>
                  </span>
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    پنل داوطلب کنکور
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label="جمع یا باز کردن منو"
              className="w-8 h-8 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[44px] px-3 rounded-md flex items-center gap-3 font-label text-label-sm transition-colors cursor-pointer ${
                    active
                      ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-electric-cyan/40"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface hover:text-light-on-surface dark:hover:text-dark-on-surface"
                  }`}
                >
                  <span className={active ? "text-light-primary dark:text-electric-cyan" : ""}>
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
          {!sidebarCollapsed && data && (
            <div className="px-2 py-1.5 rounded bg-light-surface dark:bg-dark-surface text-label-sm">
              <div className="font-label truncate">{data.student.fullName}</div>
              <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {data.student.grade} • {data.student.field}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-3 rounded-md flex items-center gap-2.5 text-label-sm text-error hover:bg-error/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>خروج از حساب</span>}
          </button>
        </div>
      </aside>

      {/* Main Scrollable Content Area */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-dvh lg:overflow-hidden">
        {/* Top Glass Header */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-light-surface-container/90 dark:bg-dark-surface-container/90 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منو"
              className="lg:hidden w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-title-lg sm:text-headline-md truncate">
                داشبورد مطالعه
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Offline/Online Sync Pill */}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border ${
                isOnline
                  ? "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-400"
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5 text-electric-cyan" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? "همگام‌سازی زنده" : "حالت آفلاین PWA"}
            </span>

            <button
              type="button"
              onClick={() => setExamModalOpen(true)}
              className="min-h-[40px] px-3 sm:px-4 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>ثبت تراز آزمون</span>
            </button>

            <ThemeToggle />
          </div>
        </header>

        {/* Main Panel Body */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 pb-24 lg:pb-8">
          {isLoading || !data ? (
            /* Zero-CLS Skeleton Loader (Doc 10) */
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
              <div className="lg:col-span-7 h-96 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div className="h-44 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
                <div className="h-64 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
              </div>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto flex flex-col gap-5">
              {/* Scheduled Exam Notification Banner */}
              {data.activeExamPrompt && !dismissedAutoModal && (
                <div className="p-4 rounded-lg bg-light-primary-container/70 dark:bg-dark-primary-container/60 border border-electric-cyan/50 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-light-primary dark:text-electric-cyan shrink-0" />
                    <div className="text-body-sm">
                      <strong>زمان ثبت کارنامه رسید!</strong> {data.activeExamPrompt.examTitle} برای شما زمان‌بندی شده است.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExamModalOpen(true)}
                      className="px-3.5 py-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer"
                    >
                      ثبت تراز اکنون
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedAutoModal(true)}
                      className="px-3 py-2 rounded text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                    >
                      بعداً
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: TODAY (Main Bento Dashboard — Exact Stitch Screen 3) */}
              {activeTab === "today" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Primary Column (7 cols): Interactive Daily Checklist + Counselor Feedback */}
                  <div className="lg:col-span-7 flex flex-col gap-5">
                    {/* Card 1: برنامه امروز */}
                    <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                      <header className="flex items-center justify-between gap-3">
                        <div>
                          <h2 className="font-title text-title-lg">برنامه امروز</h2>
                          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            با یک تیک، گزارش کار خودکار برای مشاور ارسال می‌شود
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-title-lg tabular-nums text-light-primary dark:text-electric-cyan">
                            {data.progressPercent}%
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAddTask((v) => !v)}
                            className="w-9 h-9 rounded-md border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:border-electric-cyan hover:text-electric-cyan cursor-pointer"
                            title="افزودن مطالعه مازاد"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </header>

                      {/* Progress Bar */}
                      <div className="h-2 w-full rounded-full bg-light-surface dark:bg-dark-surface overflow-hidden">
                        <div
                          className="h-full bg-electric-cyan rounded-full transition-all duration-300"
                          style={{ width: `${data.progressPercent}%` }}
                        />
                      </div>

                      {showAddTask && (
                        <form
                          onSubmit={handleAddPersonalTask}
                          className="p-3.5 rounded-md bg-light-surface dark:bg-dark-surface border border-electric-cyan/40 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                        >
                          <input
                            type="text"
                            required
                            value={newTaskSubject}
                            onChange={(e) => setNewTaskSubject(e.target.value)}
                            placeholder="نام درس (مثلاً زیست)"
                            className="px-3 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                          />
                          <input
                            type="text"
                            required
                            value={newTaskTopic}
                            onChange={(e) => setNewTaskTopic(e.target.value)}
                            placeholder="مبحث مطالعه..."
                            className="px-3 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                          />
                          <div className="flex gap-2">
                            <input
                              type="number"
                              dir="ltr"
                              value={newTaskTests}
                              onChange={(e) => setNewTaskTests(Number(e.target.value))}
                              className="w-20 px-2 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-center text-body-sm"
                            />
                            <button
                              type="submit"
                              className="flex-1 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer"
                            >
                              ثبت
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Elastic Task Rows */}
                      <ul className="flex flex-col gap-2.5">
                        {data.todayTasks.map((task) => {
                          const done = task.status === "COMPLETED";
                          return (
                            <li
                              key={task.id}
                              className={`p-3.5 rounded-md border transition-colors ${
                                done
                                  ? "bg-light-surface/60 dark:bg-dark-surface/60 border-electric-cyan/30"
                                  : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleTaskMutation.mutate({
                                        taskId: task.id,
                                        status: done ? "NOT_STARTED" : "COMPLETED",
                                      })
                                    }
                                    aria-label={`تیک ${task.subject}`}
                                    className={`spring-check mt-0.5 w-6 h-6 rounded-sm border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                                      done
                                        ? "bg-electric-cyan border-electric-cyan text-on-electric-cyan"
                                        : "border-light-outline dark:border-dark-outline hover:border-electric-cyan"
                                    }`}
                                  >
                                    {done && <Check className="w-4 h-4 stroke-[3]" />}
                                  </button>
                                  <div className="min-w-0">
                                    <div
                                      className={`font-label text-label-lg ${
                                        done ? "line-through opacity-60" : ""
                                      }`}
                                    >
                                      {task.subject} • {task.topic}
                                    </div>
                                    <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center gap-2 mt-0.5">
                                      {task.resourceTitle && <span>{task.resourceTitle}</span>}
                                      <span className="font-mono text-label-sm" dir="ltr">
                                        {task.targetMins} min
                                      </span>
                                    </div>
                                    {task.studentNotes && (
                                      <p className="mt-1.5 text-label-sm text-light-primary dark:text-electric-cyan">
                                        یادداشت: {task.studentNotes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm tabular-nums">
                                    {task.targetTests} تست
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNoteTaskId(
                                        editingNoteTaskId === task.id ? null : task.id
                                      );
                                      setNoteDraft(task.studentNotes || "");
                                    }}
                                    aria-label="یادداشت اختیاری"
                                    className="w-8 h-8 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
                                  >
                                    <StickyNote className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {editingNoteTaskId === task.id && (
                                <div className="mt-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex gap-2">
                                  <input
                                    type="text"
                                    value={noteDraft}
                                    onChange={(e) => setNoteDraft(e.target.value)}
                                    placeholder="مثلاً: تست‌های حرکت‌شناسی کمی زمان‌بر بود..."
                                    className="flex-1 px-3 py-1.5 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleTaskMutation.mutate({
                                        taskId: task.id,
                                        status: task.status,
                                        studentNotes: noteDraft,
                                      });
                                      setEditingNoteTaskId(null);
                                      showToast("یادداشت برای مشاور ثبت شد.");
                                    }}
                                    className="px-3.5 py-1.5 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer"
                                  >
                                    ذخیره
                                  </button>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </article>

                    {/* Card 4: بازخورد مشاور (Text + Audio Waveform) */}
                    <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                      <header className="flex items-center justify-between">
                        <div>
                          <h2 className="font-title text-title-lg">بازخورد مشاور</h2>
                          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {data.consultant?.fullName || "مشاور اختصاصی شما"}
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-label-sm">
                          تایید شده
                        </span>
                      </header>

                      <p className="text-body-md leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                        {data.latestFeedback?.feedbackText ||
                          "هنوز بازخورد جدیدی ثبت نشده است؛ به محض تکمیل برنامه امروز مشاور برای شما پیام می‌گذارد."}
                      </p>

                      {/* Audio Waveform Player */}
                      <div className="p-3 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (data.latestFeedback?.feedbackAudioUrl && audioRef.current) {
                              if (playingVoice) {
                                audioRef.current.pause();
                                setPlayingVoice(false);
                              } else {
                                audioRef.current.play();
                                setPlayingVoice(true);
                              }
                            } else {
                              setPlayingVoice((p) => !p);
                              showToast("پخش نمونه وویس انگیزشی مشاور", "info");
                            }
                          }}
                          className="w-10 h-10 rounded-full bg-electric-cyan text-on-electric-cyan flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {playingVoice ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        {data.latestFeedback?.feedbackAudioUrl && (
                          <audio
                            ref={audioRef}
                            src={data.latestFeedback.feedbackAudioUrl}
                            onEnded={() => setPlayingVoice(false)}
                            className="hidden"
                          />
                        )}
                        <div className="flex-1 flex items-center gap-1 h-7 overflow-hidden">
                          {[8, 14, 22, 12, 18, 24, 10, 16, 20, 14, 24, 12, 18, 9, 15, 22, 11, 17, 13, 19].map(
                            (h, i) => (
                              <span
                                key={i}
                                className={`flex-1 rounded-full transition-all ${
                                  playingVoice ? "bg-electric-cyan animate-pulse" : "bg-electric-cyan/60"
                                }`}
                                style={{ height: `${h}px` }}
                              />
                            )
                          )}
                        </div>
                        <span className="font-mono text-label-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant" dir="ltr">
                          01:18
                        </span>
                      </div>
                    </article>
                  </div>

                  {/* Secondary Column (5 cols): Streak + Mini Taraz Chart + Pomodoro Widget */}
                  <div className="lg:col-span-5 flex flex-col gap-5">
                    {/* Card 3: زنجیره مطالعه + روند تراز */}
                    <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Flame className="w-6 h-6 text-electric-cyan cyan-flame-glow" />
                          <div>
                            <h2 className="font-label text-label-lg">زنجیره مطالعه</h2>
                            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              رکورد پیوستگی روزانه
                            </span>
                          </div>
                        </div>
                        <span className="font-title text-title-lg tabular-nums px-3.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                          {data.student.currentStreak} روز
                        </span>
                      </div>

                      <div className="p-3.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            روند تراز ۵ آزمون اخیر
                          </span>
                          <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-electric-cyan" dir="ltr">
                            {latestExam ? latestExam.overallTaraz.toLocaleString() : "---"}{" "}
                            {tarazDelta !== 0 ? `(${tarazDelta > 0 ? "+" : ""}${tarazDelta})` : ""}
                          </span>
                        </div>
                        <div className="h-24 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={data.examScores}>
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: "#1E1E1E",
                                  borderColor: "#2C2C2C",
                                  borderRadius: 10,
                                  fontSize: 12,
                                }}
                              />
                              <Line
                                type="monotone"
                                dataKey="overallTaraz"
                                stroke="#00E5FF"
                                strokeWidth={2.5}
                                dot={{ fill: "#00E5FF", r: 3.5 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </article>

                    {/* Card 2: تایمر پومودورو و لوفای */}
                    <article
                      className={`rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4 ${
                        pomoFullscreen ? "fixed inset-4 z-50 justify-center items-center" : ""
                      }`}
                    >
                      <header className="w-full flex items-center justify-between">
                        <h2 className="font-title text-title-lg">تایمر پومودورو و لوفای</h2>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetPomodoro()}
                            aria-label="ریست تایمر"
                            className="w-8 h-8 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPomoFullscreen((f) => !f)}
                            aria-label="حالت تمام‌صفحه"
                            className="w-8 h-8 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
                          >
                            {pomoFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </header>

                      <div className="flex flex-col items-center justify-center py-1">
                        <div className="relative w-36 h-36 flex items-center justify-center">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                            <circle
                              cx="60"
                              cy="60"
                              r="54"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className="text-light-outline-variant dark:text-dark-outline-variant"
                            />
                            <circle
                              cx="60"
                              cy="60"
                              r="54"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              strokeDasharray={circleCircumference}
                              strokeDashoffset={circleCircumference * (1 - pomoProgress)}
                              strokeLinecap="round"
                              className="text-electric-cyan transition-all duration-300"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="font-mono text-headline-md tabular-nums" dir="ltr">
                              {mm}:{ss}
                            </span>
                            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {pomoRunning ? "در حال تمرکز" : "بازه تمرکز"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-full flex flex-col gap-2.5 ${
                          pomoFullscreen ? "max-w-sm mx-auto" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={handleTogglePomodoro}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-lg cursor-pointer"
                        >
                          {pomoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          {pomoRunning ? "توقف موقت" : "شروع تمرکز"}
                        </button>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleSound("lofi")}
                            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded border text-label-sm cursor-pointer transition-colors ${
                              soundMode === "lofi"
                                ? "border-electric-cyan bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                                : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            }`}
                          >
                            <Music className="w-4 h-4" />
                            پخش لوفای
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSound("rain")}
                            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded border text-label-sm cursor-pointer transition-colors ${
                              soundMode === "rain"
                                ? "border-electric-cyan bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                                : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            }`}
                          >
                            <CloudRain className="w-4 h-4" />
                            صدای باران
                          </button>
                        </div>
                      </div>
                    </article>
                  </div>
                </div>
              )}

              {/* TAB: DEEP FOCUS ROOM */}
              {activeTab === "focus" && (
                <article className="max-w-2xl mx-auto w-full rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 sm:p-8 flex flex-col items-center gap-6">
                  <div className="text-center">
                    <h2 className="font-headline text-headline-md">اتاق مطالعه عمیق پومودورو</h2>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      تایمر در Web Worker مجزا اجرا می‌شود و زمان مطالعه به صورت خودکار در کارنامه امروز ثبت می‌گردد
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {[25, 45, 75, 90].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleResetPomodoro(m)}
                        className={`px-3.5 py-2 rounded font-mono text-label-sm border cursor-pointer ${
                          pomoPresetMins === m
                            ? "border-electric-cyan bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                            : "border-light-outline-variant dark:border-dark-outline-variant"
                        }`}
                      >
                        {m} دقیقه
                      </button>
                    ))}
                  </div>

                  <div className="relative w-52 h-52 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-light-outline-variant dark:text-dark-outline-variant" />
                      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="3.5" strokeDasharray={circleCircumference} strokeDashoffset={circleCircumference * (1 - pomoProgress)} strokeLinecap="round" className="text-electric-cyan transition-all duration-300" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-display-lg tabular-nums" dir="ltr">
                        {mm}:{ss}
                      </span>
                      <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {soundMode === "lofi" ? "پخش لوفای فعال" : soundMode === "rain" ? "صدای باران فعال" : "سکوت مطلق"}
                      </span>
                    </div>
                  </div>

                  <div className="w-full max-w-sm mx-auto flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={handleTogglePomodoro}
                      className="w-full min-h-[48px] rounded bg-electric-cyan text-on-electric-cyan font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {pomoRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                      {pomoRunning ? "توقف موقت" : "شروع پارت مطالعه"}
                    </button>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSound("lofi")}
                        className={`min-h-[44px] rounded border inline-flex items-center justify-center gap-2 text-label-sm cursor-pointer ${
                          soundMode === "lofi" ? "border-electric-cyan text-electric-cyan" : "border-light-outline-variant dark:border-dark-outline-variant"
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                        لوفای تمرکز
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSound("rain")}
                        className={`min-h-[44px] rounded border inline-flex items-center justify-center gap-2 text-label-sm cursor-pointer ${
                          soundMode === "rain" ? "border-electric-cyan text-electric-cyan" : "border-light-outline-variant dark:border-dark-outline-variant"
                        }`}
                      >
                        <CloudRain className="w-4 h-4" />
                        باران ملایم
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {/* TAB: HABITS & STREAKS */}
              {activeTab === "habits" && (
                <article className="max-w-3xl mx-auto w-full rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-headline text-headline-md">ردیاب عادت‌ها و زنجیره تداوم</h2>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        عادت‌های کوچک روزانه، تفاوت رتبه‌های تک‌رقمی را می‌سازند
                      </p>
                    </div>
                    <form onSubmit={handleAddHabit} className="flex gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        value={newHabitTitle}
                        onChange={(e) => setNewHabitTitle(e.target.value)}
                        placeholder="عادت جدید (مثلاً مرور لغت)..."
                        className="flex-1 sm:w-56 px-3 py-2 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
                      />
                      <button type="submit" className="px-4 py-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer">
                        افزودن
                      </button>
                    </form>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.habits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => toggleHabitMutation.mutate(h.id)}
                        className={`p-4 rounded-md border text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          h.completedToday
                            ? "border-electric-cyan bg-light-primary-container/40 dark:bg-dark-primary-container/40"
                            : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`spring-check w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                              h.completedToday
                                ? "bg-electric-cyan border-electric-cyan text-on-electric-cyan"
                                : "border-light-outline dark:border-dark-outline"
                            }`}
                          >
                            {h.completedToday && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <div>
                            <div className="font-label text-label-lg">{h.title}</div>
                            <div className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              بهترین رکورد: {h.bestStreak} روز
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-label-lg text-electric-cyan">
                          <Flame className="w-4 h-4 cyan-flame-glow" />
                          {h.currentStreak}
                        </span>
                      </button>
                    ))}
                  </div>
                </article>
              )}

              {/* TAB: TARAZ ANALYTICS & EXAMS */}
              {activeTab === "exams" && (
                <div className="flex flex-col gap-5">
                  <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-headline text-headline-md">نمودار رشد تراز آزمون‌های آزمایشی</h2>
                        <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          تراز هدف شما: <span className="font-mono text-electric-cyan">{data.student.targetTaraz?.toLocaleString()}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExamModalOpen(true)}
                        className="px-4 py-2 rounded bg-electric-cyan text-on-electric-cyan font-label text-label-sm cursor-pointer"
                      >
                        + ثبت کارنامه جدید
                      </button>
                    </div>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data.examScores}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#2C2C2C" />
                          <XAxis dataKey="examTitle" stroke="#ADABAA" fontSize={12} />
                          <YAxis domain={["dataMin - 200", "dataMax + 200"]} stroke="#ADABAA" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#1E1E1E",
                              borderColor: "#2C2C2C",
                              borderRadius: 10,
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="overallTaraz"
                            name="تراز کل"
                            stroke="#00E5FF"
                            strokeWidth={3}
                            dot={{ fill: "#00E5FF", r: 5 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </article>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {data.subjectInsights.map((s) => (
                      <div
                        key={s.subject}
                        className={`p-4 rounded-lg border bg-light-surface-container dark:bg-dark-surface-container ${
                          s.status === "WEAK" ? "border-error/50" : "border-light-outline-variant dark:border-dark-outline-variant"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-lg">{s.subject}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] ${
                              s.status === "WEAK"
                                ? "bg-error/15 text-error"
                                : "bg-electric-cyan/15 text-electric-cyan"
                            }`}
                          >
                            {s.status === "WEAK" ? "نیازمند توجه" : "نقطه قوت"}
                          </span>
                        </div>
                        <div className="mt-3 font-mono text-headline-md tabular-nums" dir="ltr">
                          {s.latestPercent}%
                        </div>
                        <div className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          میانگین کل: {s.avgPercent}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: FEEDBACK TIMELINE & ANNOUNCEMENTS */}
              {activeTab === "feedback" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <article className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
                    <h2 className="font-headline text-headline-md">تایم‌لاین بازخوردهای مشاور</h2>
                    <div className="flex flex-col gap-3">
                      {data.recentReports.filter((r) => r.feedbackText || r.feedbackAudioUrl).map((r) => (
                        <div
                          key={r.id}
                          className="p-4 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span>{data.consultant?.fullName}</span>
                            <span className="font-mono" dir="ltr">{r.dateStr}</span>
                          </div>
                          {r.feedbackText && <p className="text-body-md">{r.feedbackText}</p>}
                          {r.feedbackAudioUrl && (
                            <audio controls src={r.feedbackAudioUrl} className="w-full h-9 mt-1" />
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                  <article className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3">
                    <h3 className="font-title text-title-lg">اطلاعیه‌های موسسه</h3>
                    {data.announcements.map((a) => (
                      <div key={a.id} className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                        <div className="font-label text-label-sm text-light-primary dark:text-electric-cyan">{a.title}</div>
                        <p className="text-body-sm mt-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">{a.message}</p>
                      </div>
                    ))}
                  </article>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (4 Main Tabs — Stitch Doc 04) */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 pb-[env(safe-area-inset-bottom)] bg-light-surface-container/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-4">
          {[
            { id: "today" as NavTab, label: "امروز", icon: <CalendarCheck className="w-5 h-5" /> },
            { id: "focus" as NavTab, label: "پومودورو", icon: <Timer className="w-5 h-5" /> },
            { id: "exams" as NavTab, label: "تراز", icon: <TrendingUp className="w-5 h-5" /> },
            { id: "feedback" as NavTab, label: "مشاور", icon: <MessageSquare className="w-5 h-5" /> },
          ].map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-label ${
                  active ? "text-light-primary dark:text-electric-cyan" : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 flex justify-start">
          <div className="w-72 h-full bg-light-surface-container dark:bg-dark-surface-container p-5 flex flex-col justify-between">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <span className="font-headline text-title-lg">منوی داوطلب</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {navItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(it.id);
                      setMobileMenuOpen(false);
                    }}
                    className="min-h-[44px] px-3 rounded-md flex items-center gap-3 text-label-sm hover:bg-light-surface dark:hover:bg-dark-surface"
                  >
                    {it.icon}
                    {it.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-3 rounded-md flex items-center gap-2 text-error"
            >
              <LogOut className="w-4 h-4" />
              خروج از حساب
            </button>
          </div>
        </div>
      )}

      {/* Post-Exam Taraz Entry Modal (Exact Stitch tarazyab_complete_dashboard_exam_modal) */}
      {examModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <article className="w-full max-w-[540px] max-h-[90dvh] overflow-y-auto rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 sm:p-6 flex flex-col gap-5">
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-label-sm w-fit">
                  {examProvider}
                </span>
                <h2 className="font-headline text-headline-md">ثبت تراز آزمون</h2>
              </div>
              <button
                type="button"
                onClick={() => setExamModalOpen(false)}
                className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <form onSubmit={handleSubmitExamScore} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">مرکز آزمون</span>
                  <select
                    value={examProvider}
                    onChange={(e) => setExamProvider(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <option>کانون قلم‌چی</option>
                    <option>موسسه ماز</option>
                    <option>گزینه دو</option>
                    <option>گاج</option>
                    <option>سنجش</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">عنوان آزمون</span>
                  <input
                    type="text"
                    required
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">تراز کل</span>
                  <input
                    type="number"
                    dir="ltr"
                    required
                    value={examTaraz}
                    onChange={(e) => setExamTaraz(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">رتبه منطقه</span>
                  <input
                    type="number"
                    dir="ltr"
                    value={examRank}
                    onChange={(e) => setExamRank(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  درصد دروس تخصصی
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { label: "ریاضیات", val: subjMath, set: setSubjMath },
                    { label: "فیزیک", val: subjPhysics, set: setSubjPhysics },
                    { label: "شیمی", val: subjChem, set: setSubjChem },
                    { label: "زیست", val: subjBio, set: setSubjBio },
                  ].map((f) => (
                    <label key={f.label} className="flex flex-col gap-1">
                      <span className="text-label-sm">{f.label}</span>
                      <input
                        type="number"
                        dir="ltr"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="min-h-[42px] px-2 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-center"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-col items-center gap-2">
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow font-label text-label-lg cursor-pointer"
                >
                  ثبت و ارسال به مشاور
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExamModalOpen(false);
                    setDismissedAutoModal(true);
                    if (data?.activeExamPrompt) {
                      apiFetch(`/student/exams/${data.activeExamPrompt.id}/remind-later`, {
                        method: "PATCH",
                      }).catch(() => {});
                    }
                  }}
                  className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-electric-cyan cursor-pointer"
                >
                  یادآوری در ساعت دیگر
                </button>
              </div>
            </form>
          </article>
        </div>
      )}
    </div>
  );
}
