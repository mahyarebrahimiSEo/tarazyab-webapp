import { prisma } from "../../config/prisma.config";

export const superAdminProperty = {
  async getAllInstitutesWithHierarchy() {
    return prisma.institute.findMany({
      include: {
        users: {
          orderBy: { fullName: "asc" },
          include: {
            consultantRoster: {
              where: { isActive: true },
              include: {
                student: {
                  select: {
                    id: true,
                    fullName: true,
                    phone: true,
                    username: true,
                    grade: true,
                    field: true,
                    currentStreak: true,
                  },
                },
              },
            },
            studentRoster: {
              where: { isActive: true },
              include: {
                consultant: { select: { id: true, fullName: true } },
              },
            },
          },
        },
        _count: { select: { users: true, dailyReports: true, examScores: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async getInstituteUsers(instituteId: string) {
    return prisma.user.findMany({
      where: { instituteId },
      include: {
        studentRoster: {
          where: { isActive: true },
          include: { consultant: { select: { id: true, fullName: true } } },
        },
      },
    });
  },

  async getInstituteById(instituteId: string) {
    return prisma.institute.findUnique({ where: { id: instituteId } });
  },

  async createInstituteWithDirector(data: {
    name: string;
    code: string;
    domain: string;
    plan: string;
    seatLimit: number;
    directorName: string;
    directorPhone: string;
    directorUsername: string;
    passwordHash: string;
    credentialPreview: string;
    isAlsoConsultant: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const institute = await tx.institute.create({
        data: {
          name: data.name,
          code: data.code.toUpperCase(),
          domain: data.domain.toLowerCase(),
          plan: data.plan,
          seatLimit: data.seatLimit,
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });

      const director = await tx.user.create({
        data: {
          instituteId: institute.id,
          fullName: data.directorName,
          phone: data.directorPhone,
          username: data.directorUsername,
          passwordHash: data.passwordHash,
          credentialPreview: data.credentialPreview,
          role: "INSTITUTE_DIRECTOR",
          isAlsoConsultant: data.isAlsoConsultant,
          hasCompletedOnboarding: true,
        },
      });

      await tx.cohort.create({
        data: {
          instituteId: institute.id,
          name: "دوره جامع کنکور ۱۴۰۵",
          grade: "دوازدهم",
          field: "تجربی",
        },
      });

      return { institute, director };
    });
  },

  async createUser(data: {
    instituteId: string;
    role: string;
    fullName: string;
    phone: string;
    username: string;
    passwordHash: string;
    credentialPreview: string;
    grade?: string;
    field?: string;
    isAlsoConsultant?: boolean;
    consultantId?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          instituteId: data.instituteId,
          role: data.role,
          fullName: data.fullName,
          phone: data.phone,
          username: data.username,
          passwordHash: data.passwordHash,
          credentialPreview: data.credentialPreview,
          grade: data.grade || (data.role === "STUDENT" ? "دوازدهم" : null),
          field: data.field || (data.role === "STUDENT" ? "تجربی" : null),
          isAlsoConsultant: Boolean(data.isAlsoConsultant),
          hasCompletedOnboarding: data.role !== "STUDENT",
        },
      });

      if (data.role === "STUDENT" && data.consultantId) {
        await tx.consultantStudent.create({
          data: {
            instituteId: data.instituteId,
            consultantId: data.consultantId,
            studentId: user.id,
          },
        });
      }
      return user;
    });
  },

  async updateUserPassword(userId: string, passwordHash: string, credentialPreview: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash, credentialPreview },
    });
  },

  async findUserByIdWithInstitute(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: { institute: true },
    });
  },

  async getTelemetryErrors() {
    return prisma.errorTelemetryLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    });
  },

  async resolveTelemetryError(errorId: string) {
    return prisma.errorTelemetryLog.update({
      where: { id: errorId },
      data: { resolved: true },
    });
  },

  async getSupportTickets() {
    return prisma.supportTicket.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  },

  async getInboundLeads() {
    return prisma.inboundLead.findMany({
      orderBy: { createdAt: "desc" },
    });
  },

  async updateLeadStatus(leadId: string, status: string) {
    return prisma.inboundLead.update({
      where: { id: leadId },
      data: { status },
    });
  },

  async getSystemCounts() {
    const [institutes, users, reports, exams, tasksCompleted] = await Promise.all([
      prisma.institute.count(),
      prisma.user.count(),
      prisma.dailyReport.count(),
      prisma.examScore.count(),
      prisma.studyTask.count({ where: { status: "COMPLETED" } }),
    ]);
    return { institutes, users, reports, exams, tasksCompleted };
  },
};
