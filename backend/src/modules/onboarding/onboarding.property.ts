import { prisma } from "../../config/prisma.config";

export const onboardingProperty = {
  async findByStudentId(studentId: string) {
    return prisma.onboardingSurvey.findUnique({
      where: { studentId },
    });
  },

  async findStudentConsultant(studentId: string) {
    return prisma.consultantStudent.findFirst({
      where: { studentId, isActive: true },
    });
  },

  async saveSurveyAndUnlockUser(data: {
    instituteId: string;
    studentId: string;
    consultantId: string;
    answersJson: string;
    targetTaraz?: number;
  }) {
    return prisma.$transaction(async (tx) => {
      const survey = await tx.onboardingSurvey.upsert({
        where: { studentId: data.studentId },
        update: {
          answersJson: data.answersJson,
          completedAt: new Date(),
          isReviewed: false,
        },
        create: {
          instituteId: data.instituteId,
          studentId: data.studentId,
          consultantId: data.consultantId,
          answersJson: data.answersJson,
        },
      });

      const user = await tx.user.update({
        where: { id: data.studentId },
        data: {
          hasCompletedOnboarding: true,
          currentStreak: { increment: 1 },
          ...(data.targetTaraz ? { targetTaraz: data.targetTaraz } : {}),
        },
        include: { institute: true },
      });

      return { survey, user };
    });
  },
};
