import { prisma } from "../../config/prisma.config";

export const directorProperty = {
  async getInstituteOverview(instituteId: string) {
    const [institute, consultants, students, reports, polls, cohorts, announcements] =
      await Promise.all([
        prisma.institute.findUnique({ where: { id: instituteId } }),
        prisma.user.findMany({
          where: {
            instituteId,
            OR: [{ role: "CONSULTANT" }, { role: "INSTITUTE_DIRECTOR", isAlsoConsultant: true }],
          },
          include: {
            consultantRoster: {
              where: { isActive: true },
              include: {
                student: {
                  include: {
                    dailyReports: { orderBy: { dateStr: "desc" }, take: 7 },
                    studyPlans: {
                      orderBy: { createdAt: "desc" },
                      take: 1,
                      include: { tasks: true },
                    },
                  },
                },
              },
            },
            consultantPolls: true,
          },
        }),
        prisma.user.findMany({
          where: { instituteId, role: "STUDENT" },
          include: {
            cohort: true,
            studentRoster: {
              where: { isActive: true },
              include: { consultant: { select: { id: true, fullName: true } } },
            },
          },
        }),
        prisma.dailyReport.findMany({
          where: { instituteId },
          orderBy: { dateStr: "desc" },
          take: 100,
        }),
        prisma.satisfactionPoll.findMany({
          where: { instituteId },
          include: {
            student: { select: { fullName: true } },
            consultant: { select: { fullName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        prisma.cohort.findMany({
          where: { instituteId },
          include: { _count: { select: { students: true } } },
        }),
        prisma.announcement.findMany({
          where: { instituteId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);

    return { institute, consultants, students, reports, polls, cohorts, announcements };
  },

  async createAnnouncement(data: {
    instituteId: string;
    authorId: string;
    title: string;
    message: string;
    channel: string;
    targetRole: string;
  }) {
    return prisma.announcement.create({ data });
  },

  async reassignStudent(instituteId: string, studentId: string, newConsultantId: string) {
    return prisma.$transaction(async (tx) => {
      await tx.consultantStudent.updateMany({
        where: { instituteId, studentId, isActive: true },
        data: { isActive: false },
      });

      return tx.consultantStudent.upsert({
        where: {
          consultantId_studentId: { consultantId: newConsultantId, studentId },
        },
        update: { isActive: true },
        create: {
          instituteId,
          consultantId: newConsultantId,
          studentId,
          isActive: true,
        },
      });
    });
  },
};
