import { cacheStore } from "../../config/redis-adapter";
import { AppError } from "../../utils/api-response.util";
import { getTodayDateStr, getTodayDayOfWeek } from "../../utils/tracking-code.util";
import { enqueueBackgroundJob, pushLiveLog } from "../../queues/event.workers";
import { studentProperty } from "./student.property";

export const studentService = {
  async getDashboard(studentId: string, instituteId: string) {
    const todayStr = getTodayDateStr();
    const todayDow = getTodayDayOfWeek();

    const [student, plan, habits, examScores, scheduledExams, reports, announcements] =
      await Promise.all([
        studentProperty.getStudentWithConsultant(studentId, instituteId),
        studentProperty.getLatestStudyPlan(studentId, instituteId),
        studentProperty.getHabits(studentId, instituteId),
        studentProperty.getExamScores(studentId, instituteId),
        studentProperty.getPendingScheduledExams(studentId, instituteId),
        studentProperty.getRecentReportsWithFeedback(studentId, instituteId),
        studentProperty.getInstituteAnnouncements(instituteId),
      ]);

    if (!student) throw new AppError("NOT_FOUND");

    const allTasks = plan?.tasks || [];
    // Show today's tasks; if today has none in demo week, gracefully fall back to day 0 tasks so dashboard is always vibrant
    let todayTasks = allTasks.filter((t) => t.dayOfWeek === todayDow);
    if (todayTasks.length === 0 && allTasks.length > 0) {
      todayTasks = allTasks.filter((t) => t.dayOfWeek === 0);
    }

    const completedCount = todayTasks.filter((t) => t.status === "COMPLETED").length;
    const progressPercent =
      todayTasks.length > 0 ? Math.round((completedCount / todayTasks.length) * 100) : 0;

    const parsedExams = examScores.map((e) => ({
      ...e,
      subjectBreakdown: JSON.parse(e.subjectBreakdownJson || "[]") as Array<{
        subject: string;
        percent: number;
        taraz?: number;
      }>,
    }));

    // Detect weak subjects (< 50% average or dropping trend)
    const subjectTotals = new Map<string, number[]>();
    for (const exam of parsedExams) {
      for (const s of exam.subjectBreakdown) {
        const list = subjectTotals.get(s.subject) || [];
        list.push(s.percent);
        subjectTotals.set(s.subject, list);
      }
    }

    const subjectInsights = Array.from(subjectTotals.entries()).map(([subject, percents]) => {
      const avg = Math.round(percents.reduce((a, b) => a + b, 0) / percents.length);
      const latest = percents[percents.length - 1] ?? 0;
      const prev = percents.length > 1 ? percents[percents.length - 2] : latest;
      const trend = latest - prev;
      return {
        subject,
        avgPercent: avg,
        latestPercent: latest,
        trend,
        status: avg < 55 || trend <= -8 ? "WEAK" : "STRONG",
      };
    });

    const latestFeedback = reports.find((r) => r.feedbackText || r.feedbackAudioUrl) || null;
    const now = new Date();
    const activeExamPrompt =
      scheduledExams.find((ex) => !ex.remindAfter || ex.remindAfter <= now) || null;

    const consultant = student.studentRoster[0]?.consultant || null;

    return {
      student: {
        id: student.id,
        fullName: student.fullName,
        grade: student.grade,
        field: student.field,
        targetTaraz: student.targetTaraz,
        currentStreak: student.currentStreak,
        instituteName: student.institute?.name,
        cohortName: student.cohort?.name,
      },
      consultant,
      todayDateStr: todayStr,
      todayDayOfWeek: todayDow,
      progressPercent,
      todayTasks,
      weeklyPlan: plan,
      habits,
      examScores: parsedExams,
      subjectInsights,
      activeExamPrompt,
      latestFeedback,
      recentReports: reports,
      announcements,
    };
  },

  async toggleTask(
    studentId: string,
    instituteId: string,
    taskId: string,
    payload: {
      status: string;
      completedMins?: number;
      completedTests?: number;
      studentNotes?: string;
    },
    idempotencyKey?: string
  ) {
    if (idempotencyKey) {
      const cached = await cacheStore.get(`idem:${studentId}:${idempotencyKey}`);
      if (cached) return JSON.parse(cached);
    }

    const existing = await studentProperty.findTaskForStudent(taskId, studentId, instituteId);
    if (!existing) throw new AppError("NOT_FOUND");

    const completedMins =
      payload.completedMins ??
      (payload.status === "COMPLETED" ? existing.targetMins : 0);
    const completedTests =
      payload.completedTests ??
      (payload.status === "COMPLETED" ? existing.targetTests : 0);

    const result = await studentProperty.updateTaskAndSyncReport({
      taskId,
      studentId,
      instituteId,
      dateStr: getTodayDateStr(),
      status: payload.status,
      completedMins,
      completedTests,
      studentNotes: payload.studentNotes,
    });

    if (idempotencyKey) {
      await cacheStore.set(`idem:${studentId}:${idempotencyKey}`, JSON.stringify(result), 300);
    }

    enqueueBackgroundJob(
      "streak-recalc",
      `Task ${existing.subject} (${payload.status}) synced for student ${studentId.slice(0, 8)}`
    );
    return result;
  },

  async addPersonalTask(
    studentId: string,
    instituteId: string,
    dto: { subject: string; topic: string; targetMins: number; targetTests: number; dayOfWeek?: number }
  ) {
    const plan = await studentProperty.getLatestStudyPlan(studentId, instituteId);
    if (!plan) {
      throw new AppError("NOT_FOUND", "هنوز برنامه هفتگی توسط مشاور برای شما ثبت نشده است.");
    }
    return studentProperty.createPersonalTask({
      planId: plan.id,
      dayOfWeek: dto.dayOfWeek ?? getTodayDayOfWeek(),
      dateStr: getTodayDateStr(),
      subject: dto.subject,
      topic: dto.topic,
      targetMins: dto.targetMins,
      targetTests: dto.targetTests,
    });
  },

  async createHabit(studentId: string, instituteId: string, title: string) {
    return studentProperty.createHabit(studentId, instituteId, title);
  },

  async toggleHabit(studentId: string, instituteId: string, habitId: string) {
    const lockKey = `lock:habit:${studentId}`;
    const locked = await cacheStore.acquireLock(lockKey, 2000);
    if (!locked) {
      throw new AppError("SERVER_BUSY", "لطفاً لحظه‌ای صبر کنید و دوباره لمس کنید.");
    }
    try {
      const updated = await studentProperty.toggleHabit(
        habitId,
        studentId,
        instituteId,
        getTodayDateStr()
      );
      if (!updated) throw new AppError("NOT_FOUND");
      return updated;
    } finally {
      await cacheStore.releaseLock(lockKey);
    }
  },

  async logPomodoro(
    studentId: string,
    instituteId: string,
    dto: { taskId?: string; durationMins: number; soundscape: string }
  ) {
    const session = await studentProperty.logPomodoro({
      instituteId,
      studentId,
      taskId: dto.taskId,
      durationMins: dto.durationMins,
      soundscape: dto.soundscape,
      dateStr: getTodayDateStr(),
    });
    pushLiveLog("INFO", "Pomodoro", `Logged ${dto.durationMins}m focus session for student ${studentId.slice(0, 8)}`);
    return session;
  },

  async submitExamScore(
    studentId: string,
    instituteId: string,
    dto: {
      scheduledExamId?: string;
      examProvider: string;
      examTitle: string;
      examDate: string;
      overallTaraz: number;
      regionalRank?: number;
      nationalRank?: number;
      subjectBreakdown: Array<{ subject: string; percent: number; taraz?: number }>;
    }
  ) {
    const created = await studentProperty.submitExamScore({
      instituteId,
      studentId,
      scheduledExamId: dto.scheduledExamId,
      examProvider: dto.examProvider,
      examTitle: dto.examTitle,
      examDate: dto.examDate,
      overallTaraz: dto.overallTaraz,
      regionalRank: dto.regionalRank,
      nationalRank: dto.nationalRank,
      subjectBreakdownJson: JSON.stringify(dto.subjectBreakdown),
    });
    enqueueBackgroundJob(
      "notification",
      `New exam score (${dto.overallTaraz}) submitted by student ${studentId.slice(0, 8)}`
    );
    return {
      ...created,
      subjectBreakdown: dto.subjectBreakdown,
    };
  },

  async snoozeExamPrompt(studentId: string, instituteId: string, scheduledExamId: string) {
    await studentProperty.snoozeScheduledExam(scheduledExamId, studentId, instituteId);
    return { snoozed: true };
  },
};
