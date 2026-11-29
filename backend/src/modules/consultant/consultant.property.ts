import { prisma } from "../../config/prisma.config";

export const consultantProperty = {
  async getAssignedStudents(consultantId: string, instituteId: string) {
    return prisma.consultantStudent.findMany({
      where: { consultantId, instituteId, isActive: true },
      include: {
        student: {
          include: {
            cohort: { select: { id: true, name: true, grade: true, field: true } },
            studentSurvey: true,
            studyPlans: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { tasks: true },
            },
            dailyReports: {
              orderBy: { dateStr: "desc" },
              take: 7,
            },
            examScores: {
              orderBy: { examDate: "desc" },
              take: 5,
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async verifyStudentAssignment(consultantId: string, studentId: string, instituteId: string) {
    return prisma.consultantStudent.findFirst({
      where: { consultantId, studentId, instituteId, isActive: true },
    });
  },

  async getStudentFullDetail(studentId: string, instituteId: string) {
    return prisma.user.findFirst({
      where: { id: studentId, instituteId, role: "STUDENT" },
      include: {
        cohort: true,
        studentSurvey: true,
        studyPlans: {
          orderBy: { createdAt: "desc" },
          take: 2,
          include: {
            tasks: { orderBy: [{ dayOfWeek: "asc" }, { orderIndex: "asc" }] },
          },
        },
        dailyReports: {
          orderBy: { dateStr: "desc" },
          take: 14,
        },
        examScores: {
          orderBy: { examDate: "asc" },
        },
        scheduledExams: {
          orderBy: { examDate: "desc" },
        },
        habitTrackers: true,
      },
    });
  },

  async createStudentAndAssign(data: {
    instituteId: string;
    consultantId: string;
    fullName: string;
    phone: string;
    username: string;
    parentPhone?: string;
    passwordHash: string;
    credentialPreview: string;
    grade: string;
    field: string;
    cohortId?: string;
    targetTaraz: number;
  }) {
    return prisma.$transaction(async (tx) => {
      const student = await tx.user.create({
        data: {
          instituteId: data.instituteId,
          cohortId: data.cohortId || null,
          fullName: data.fullName,
          phone: data.phone,
          username: data.username,
          parentPhone: data.parentPhone || null,
          passwordHash: data.passwordHash,
          credentialPreview: data.credentialPreview,
          role: "STUDENT",
          hasCompletedOnboarding: false,
          grade: data.grade,
          field: data.field,
          targetTaraz: data.targetTaraz,
          currentStreak: 0,
        },
      });

      await tx.consultantStudent.create({
        data: {
          instituteId: data.instituteId,
          consultantId: data.consultantId,
          studentId: student.id,
        },
      });

      // Create starter weekly plan so consultant can add tasks right away
      await tx.studyPlan.create({
        data: {
          instituteId: data.instituteId,
          studentId: student.id,
          consultantId: data.consultantId,
          weekStart: new Date().toISOString().slice(0, 10),
          weekLabel: "برنامه هفته اول",
        },
      });

      // Default Konkur habits
      await tx.habitTracker.createMany({
        data: [
          { instituteId: data.instituteId, studentId: student.id, title: "سحرخیزی قبل از ساعت ۷" },
          { instituteId: data.instituteId, studentId: student.id, title: "مرور لغات و ریدینگ شبانه" },
          { instituteId: data.instituteId, studentId: student.id, title: "تحلیل تست‌های غلط روز" },
        ],
      });

      return student;
    });
  },

  async ensureActivePlan(studentId: string, consultantId: string, instituteId: string) {
    const existing = await prisma.studyPlan.findFirst({
      where: { studentId, instituteId },
      orderBy: { createdAt: "desc" },
    });
    if (existing) return existing;
    return prisma.studyPlan.create({
      data: {
        instituteId,
        studentId,
        consultantId,
        weekStart: new Date().toISOString().slice(0, 10),
        weekLabel: "برنامه هفته جاری",
      },
    });
  },

  async addTaskToPlan(data: {
    planId: string;
    dayOfWeek: number;
    dateStr: string;
    subject: string;
    topic: string;
    resourceTitle?: string;
    targetMins: number;
    targetTests: number;
  }) {
    return prisma.studyTask.create({ data });
  },

  async updateTask(
    taskId: string,
    instituteId: string,
    data: {
      dayOfWeek?: number;
      subject?: string;
      topic?: string;
      resourceTitle?: string;
      targetMins?: number;
      targetTests?: number;
    }
  ) {
    const task = await prisma.studyTask.findFirst({
      where: { id: taskId, plan: { instituteId } },
    });
    if (!task) return null;
    return prisma.studyTask.update({ where: { id: task.id }, data });
  },

  async deleteTask(taskId: string, instituteId: string) {
    const task = await prisma.studyTask.findFirst({
      where: { id: taskId, plan: { instituteId } },
    });
    if (!task) return null;
    return prisma.studyTask.delete({ where: { id: task.id } });
  },

  async cloneLatestPlan(studentId: string, consultantId: string, instituteId: string, weekStart: string) {
    const latest = await prisma.studyPlan.findFirst({
      where: { studentId, instituteId },
      orderBy: { createdAt: "desc" },
      include: { tasks: true },
    });
    if (!latest) return null;

    return prisma.studyPlan.create({
      data: {
        instituteId,
        studentId,
        consultantId,
        weekStart,
        weekLabel: "برنامه هفتگی جدید (کپی‌شده)",
        tasks: {
          create: latest.tasks.map((t, idx) => ({
            dayOfWeek: t.dayOfWeek,
            dateStr: weekStart,
            subject: t.subject,
            topic: t.topic,
            resourceTitle: t.resourceTitle,
            targetMins: t.targetMins,
            targetTests: t.targetTests,
            status: "NOT_STARTED",
            orderIndex: idx,
          })),
        },
      },
      include: { tasks: true },
    });
  },

  async saveFeedback(data: {
    instituteId: string;
    studentId: string;
    dateStr: string;
    feedbackText?: string;
    feedbackAudioUrl?: string;
  }) {
    return prisma.dailyReport.upsert({
      where: {
        studentId_dateStr: { studentId: data.studentId, dateStr: data.dateStr },
      },
      update: {
        ...(data.feedbackText !== undefined ? { feedbackText: data.feedbackText } : {}),
        ...(data.feedbackAudioUrl !== undefined ? { feedbackAudioUrl: data.feedbackAudioUrl } : {}),
        feedbackAt: new Date(),
        verifiedAt: new Date(),
      },
      create: {
        instituteId: data.instituteId,
        studentId: data.studentId,
        dateStr: data.dateStr,
        feedbackText: data.feedbackText || null,
        feedbackAudioUrl: data.feedbackAudioUrl || null,
        feedbackAt: new Date(),
        verifiedAt: new Date(),
      },
    });
  },

  async scheduleExam(data: {
    instituteId: string;
    studentId: string;
    consultantId: string;
    examProvider: string;
    examTitle: string;
    examDate: string;
  }) {
    return prisma.scheduledExam.create({ data });
  },

  async markSurveyReviewed(studentId: string, instituteId: string) {
    return prisma.onboardingSurvey.updateMany({
      where: { studentId, instituteId },
      data: { isReviewed: true },
    });
  },
};
