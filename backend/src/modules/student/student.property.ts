import { prisma } from "../../config/prisma.config";

export const studentProperty = {
  async getStudentWithConsultant(studentId: string, instituteId: string) {
    return prisma.user.findFirst({
      where: { id: studentId, instituteId, role: "STUDENT" },
      include: {
        institute: { select: { id: true, name: true, code: true } },
        cohort: { select: { id: true, name: true, grade: true, field: true } },
        studentRoster: {
          where: { isActive: true },
          include: {
            consultant: {
              select: { id: true, fullName: true, phone: true, avatarUrl: true, role: true },
            },
          },
          take: 1,
        },
      },
    });
  },

  async getLatestStudyPlan(studentId: string, instituteId: string) {
    return prisma.studyPlan.findFirst({
      where: { studentId, instituteId },
      orderBy: { createdAt: "desc" },
      include: {
        tasks: {
          orderBy: [{ dayOfWeek: "asc" }, { orderIndex: "asc" }],
        },
      },
    });
  },

  async findTaskForStudent(taskId: string, studentId: string, instituteId: string) {
    return prisma.studyTask.findFirst({
      where: {
        id: taskId,
        plan: { studentId, instituteId },
      },
      include: { plan: true },
    });
  },

  async updateTaskAndSyncReport(data: {
    taskId: string;
    studentId: string;
    instituteId: string;
    dateStr: string;
    status: string;
    completedMins: number;
    completedTests: number;
    studentNotes?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const updatedTask = await tx.studyTask.update({
        where: { id: data.taskId },
        data: {
          status: data.status,
          completedMins: data.completedMins,
          completedTests: data.completedTests,
          ...(data.studentNotes !== undefined ? { studentNotes: data.studentNotes } : {}),
        },
      });

      const allTasks = await tx.studyTask.findMany({
        where: { planId: updatedTask.planId, dayOfWeek: updatedTask.dayOfWeek },
      });

      const totalStudyMins = allTasks.reduce((sum, t) => sum + t.completedMins, 0);
      const totalTests = allTasks.reduce((sum, t) => sum + t.completedTests, 0);

      const report = await tx.dailyReport.upsert({
        where: {
          studentId_dateStr: { studentId: data.studentId, dateStr: data.dateStr },
        },
        update: {
          totalStudyMins,
          totalTests,
        },
        create: {
          instituteId: data.instituteId,
          studentId: data.studentId,
          dateStr: data.dateStr,
          totalStudyMins,
          totalTests,
        },
      });

      return { task: updatedTask, report };
    });
  },

  async createPersonalTask(data: {
    planId: string;
    dayOfWeek: number;
    dateStr: string;
    subject: string;
    topic: string;
    targetMins: number;
    targetTests: number;
  }) {
    return prisma.studyTask.create({
      data: {
        planId: data.planId,
        dayOfWeek: data.dayOfWeek,
        dateStr: data.dateStr,
        subject: data.subject,
        topic: data.topic,
        targetMins: data.targetMins,
        targetTests: data.targetTests,
        status: "NOT_STARTED",
      },
    });
  },

  async getHabits(studentId: string, instituteId: string) {
    return prisma.habitTracker.findMany({
      where: { studentId, instituteId },
      orderBy: { createdAt: "asc" },
    });
  },

  async createHabit(studentId: string, instituteId: string, title: string) {
    return prisma.habitTracker.create({
      data: { studentId, instituteId, title },
    });
  },

  async toggleHabit(habitId: string, studentId: string, instituteId: string, todayStr: string) {
    const habit = await prisma.habitTracker.findFirst({
      where: { id: habitId, studentId, instituteId },
    });
    if (!habit) return null;

    const nextCompleted = !habit.completedToday;
    const nextStreak = nextCompleted
      ? habit.currentStreak + 1
      : Math.max(0, habit.currentStreak - 1);
    const bestStreak = Math.max(habit.bestStreak, nextStreak);

    return prisma.habitTracker.update({
      where: { id: habit.id },
      data: {
        completedToday: nextCompleted,
        currentStreak: nextStreak,
        bestStreak,
        lastCheckedDate: nextCompleted ? todayStr : habit.lastCheckedDate,
      },
    });
  },

  async logPomodoro(data: {
    instituteId: string;
    studentId: string;
    taskId?: string;
    durationMins: number;
    soundscape: string;
    dateStr: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const session = await tx.pomodoroSession.create({
        data: {
          instituteId: data.instituteId,
          studentId: data.studentId,
          taskId: data.taskId || null,
          durationMins: data.durationMins,
          soundscape: data.soundscape,
        },
      });

      await tx.dailyReport.upsert({
        where: {
          studentId_dateStr: { studentId: data.studentId, dateStr: data.dateStr },
        },
        update: {
          totalStudyMins: { increment: data.durationMins },
        },
        create: {
          instituteId: data.instituteId,
          studentId: data.studentId,
          dateStr: data.dateStr,
          totalStudyMins: data.durationMins,
        },
      });

      return session;
    });
  },

  async getExamScores(studentId: string, instituteId: string) {
    return prisma.examScore.findMany({
      where: { studentId, instituteId },
      orderBy: { examDate: "asc" },
    });
  },

  async getPendingScheduledExams(studentId: string, instituteId: string) {
    return prisma.scheduledExam.findMany({
      where: { studentId, instituteId, isCompleted: false },
      orderBy: { examDate: "asc" },
    });
  },

  async submitExamScore(data: {
    instituteId: string;
    studentId: string;
    scheduledExamId?: string;
    examProvider: string;
    examTitle: string;
    examDate: string;
    overallTaraz: number;
    regionalRank?: number;
    nationalRank?: number;
    subjectBreakdownJson: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const score = await tx.examScore.create({
        data: {
          instituteId: data.instituteId,
          studentId: data.studentId,
          scheduledExamId: data.scheduledExamId || null,
          examProvider: data.examProvider,
          examTitle: data.examTitle,
          examDate: data.examDate,
          overallTaraz: data.overallTaraz,
          regionalRank: data.regionalRank ?? null,
          nationalRank: data.nationalRank ?? null,
          subjectBreakdownJson: data.subjectBreakdownJson,
        },
      });

      if (data.scheduledExamId) {
        await tx.scheduledExam.updateMany({
          where: { id: data.scheduledExamId, studentId: data.studentId, instituteId: data.instituteId },
          data: { isCompleted: true },
        });
      }

      return score;
    });
  },

  async snoozeScheduledExam(scheduledExamId: string, studentId: string, instituteId: string) {
    const remindAfter = new Date(Date.now() + 2 * 60 * 60 * 1000);
    return prisma.scheduledExam.updateMany({
      where: { id: scheduledExamId, studentId, instituteId },
      data: { remindAfter },
    });
  },

  async getRecentReportsWithFeedback(studentId: string, instituteId: string) {
    return prisma.dailyReport.findMany({
      where: { studentId, instituteId },
      orderBy: { dateStr: "desc" },
      take: 14,
    });
  },

  async getInstituteAnnouncements(instituteId: string) {
    return prisma.announcement.findMany({
      where: {
        instituteId,
        OR: [{ targetRole: "ALL" }, { targetRole: "STUDENT" }],
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
  },
};
