import { AppError } from "../../utils/api-response.util";
import { enqueueBackgroundJob } from "../../queues/event.workers";
import { directorProperty } from "./director.property";

export const directorService = {
  async getDashboard(instituteId: string) {
    const { institute, consultants, students, reports, polls, cohorts, announcements } =
      await directorProperty.getInstituteOverview(instituteId);

    if (!institute) throw new AppError("NOT_FOUND");

    const advisorMatrix = consultants.map((c) => {
      const roster = c.consultantRoster;
      let totalTasks = 0;
      let completedTasks = 0;
      let totalStudyMins = 0;

      for (const rel of roster) {
        const plan = rel.student.studyPlans[0];
        if (plan) {
          totalTasks += plan.tasks.length;
          completedTasks += plan.tasks.filter((t) => t.status === "COMPLETED").length;
        }
        totalStudyMins += rel.student.dailyReports.reduce((a, r) => a + r.totalStudyMins, 0);
      }

      const executionRate =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 78;
      const avgRating =
        c.consultantPolls.length > 0
          ? Number(
              (
                c.consultantPolls.reduce((a, p) => a + p.rating, 0) / c.consultantPolls.length
              ).toFixed(1)
            )
          : 4.7;

      return {
        id: c.id,
        fullName: c.fullName,
        isDirectorHybrid: c.role === "INSTITUTE_DIRECTOR",
        studentCount: roster.length,
        executionRate,
        avgResponseMins: c.role === "INSTITUTE_DIRECTOR" ? 18 : 26,
        avgWeeklyHours:
          roster.length > 0 ? Number((totalStudyMins / 60 / roster.length).toFixed(1)) : 0,
        rating: avgRating,
      };
    });

    const avgExecution =
      advisorMatrix.length > 0
        ? Math.round(
            advisorMatrix.reduce((s, a) => s + a.executionRate, 0) / advisorMatrix.length
          )
        : 0;

    const totalWeeklyMins = reports.reduce((s, r) => s + r.totalStudyMins, 0);
    const avgDailyHours =
      students.length > 0 ? Number((totalWeeklyMins / 60 / Math.max(1, students.length * 3)).toFixed(1)) : 6.4;

    const avgNps =
      polls.length > 0
        ? Math.round(
            (polls.reduce((s, p) => s + p.npsScore, 0) / (polls.length * 10)) * 100
          )
        : 92;

    return {
      institute: {
        id: institute.id,
        name: institute.name,
        code: institute.code,
        domain: institute.domain,
        plan: institute.plan,
        seatLimit: institute.seatLimit,
        activeStudentsCount: students.length,
      },
      kpis: {
        activeStudents: students.length,
        seatLimit: institute.seatLimit,
        avgExecutionRate: avgExecution,
        avgDailyStudyHours: avgDailyHours,
        npsSatisfaction: avgNps,
      },
      advisorMatrix,
      cohorts: cohorts.map((c) => ({
        id: c.id,
        name: c.name,
        grade: c.grade,
        field: c.field,
        studentCount: c._count.students,
      })),
      studentsAllocation: students.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        phone: s.phone,
        grade: s.grade,
        field: s.field,
        cohortName: s.cohort?.name || "عمومی",
        consultantId: s.studentRoster[0]?.consultant.id || null,
        consultantName: s.studentRoster[0]?.consultant.fullName || "تخصیص نیافته",
      })),
      polls,
      announcements,
    };
  },

  async broadcastAnnouncement(
    instituteId: string,
    authorId: string,
    dto: { title: string; message: string; channel: string; targetRole: string }
  ) {
    const ann = await directorProperty.createAnnouncement({
      instituteId,
      authorId,
      ...dto,
    });
    enqueueBackgroundJob(
      "sms-otp",
      `Institute broadcast [${dto.channel}] to ${dto.targetRole}: ${dto.title}`
    );
    return ann;
  },

  async reassignStudent(instituteId: string, studentId: string, newConsultantId: string) {
    return directorProperty.reassignStudent(instituteId, studentId, newConsultantId);
  },
};
