import { AppError } from "../../utils/api-response.util";
import { generateSecurePassword, hashPassword } from "../../utils/password-hasher.util";
import { getTodayDateStr, getTodayDayOfWeek } from "../../utils/tracking-code.util";
import { enqueueBackgroundJob, pushLiveLog } from "../../queues/event.workers";
import { consultantProperty } from "./consultant.property";

export const consultantService = {
  async getRoster(consultantId: string, instituteId: string) {
    const todayDow = getTodayDayOfWeek();
    const assignments = await consultantProperty.getAssignedStudents(consultantId, instituteId);

    const students = assignments.map(({ student }) => {
      const plan = student.studyPlans[0];
      const allTasks = plan?.tasks || [];
      let todayTasks = allTasks.filter((t) => t.dayOfWeek === todayDow);
      if (todayTasks.length === 0) todayTasks = allTasks.filter((t) => t.dayOfWeek === 0);

      const total = todayTasks.length;
      const done = todayTasks.filter((t) => t.status === "COMPLETED").length;
      const executionRate = total > 0 ? Math.round((done / total) * 100) : 0;

      let dailyStatus: "COMPLETED" | "IN_PROGRESS" | "MISSING" = "MISSING";
      if (total > 0 && done === total) dailyStatus = "COMPLETED";
      else if (done > 0) dailyStatus = "IN_PROGRESS";

      const weeklyMins = student.dailyReports.reduce((s, r) => s + r.totalStudyMins, 0);
      const latestTaraz = student.examScores[0]?.overallTaraz || 0;

      return {
        id: student.id,
        fullName: student.fullName,
        phone: student.phone,
        grade: student.grade || "دوازدهم",
        field: student.field || "تجربی",
        cohortName: student.cohort?.name || null,
        targetTaraz: student.targetTaraz || 7000,
        latestTaraz,
        weeklyHours: Number((weeklyMins / 60).toFixed(1)),
        currentStreak: student.currentStreak,
        dailyStatus,
        executionRate,
        hasCompletedOnboarding: student.hasCompletedOnboarding,
        hasUnreviewedSurvey: Boolean(student.studentSurvey && !student.studentSurvey.isReviewed),
      };
    });

    const summary = {
      totalStudents: students.length,
      completedToday: students.filter((s) => s.dailyStatus === "COMPLETED").length,
      inProgressToday: students.filter((s) => s.dailyStatus === "IN_PROGRESS").length,
      missingToday: students.filter((s) => s.dailyStatus === "MISSING").length,
    };

    return { summary, students };
  },

  async getStudentWorkspace(consultantId: string, studentId: string, instituteId: string, isSuperAdmin = false) {
    if (!isSuperAdmin) {
      const assigned = await consultantProperty.verifyStudentAssignment(
        consultantId,
        studentId,
        instituteId
      );
      if (!assigned) throw new AppError("FORBIDDEN");
    }

    const detail = await consultantProperty.getStudentFullDetail(studentId, instituteId);
    if (!detail) throw new AppError("NOT_FOUND");

    const surveyAnswers = detail.studentSurvey
      ? JSON.parse(detail.studentSurvey.answersJson)
      : null;

    // Resource conflict diagnostic warning (Doc 08 Section 3)
    const warnings: string[] = [];
    const latestExam = detail.examScores[detail.examScores.length - 1];
    if (surveyAnswers?.resources?.existingBooks && latestExam && latestExam.overallTaraz < 5200) {
      const hardBooks = (surveyAnswers.resources.existingBooks as Array<{ title: string }>).filter(
        (b) => /IQ|نردبام|آی‌کیو/i.test(b.title)
      );
      if (hardBooks.length > 0) {
        warnings.push("سطح منبع تستی دانش‌آموز (IQ/نردبام) بالاتر از تراز پایه فعلی است؛ منبع سطح ۱ پیشنهاد شود.");
      }
    }

    const parsedExams = detail.examScores.map((e) => ({
      ...e,
      subjectBreakdown: JSON.parse(e.subjectBreakdownJson || "[]") as Array<{
        subject: string;
        percent: number;
      }>,
    }));

    // Detect 2+ consecutive drops in a subject
    const weakSubjects: string[] = [];
    if (parsedExams.length >= 2) {
      const last = parsedExams[parsedExams.length - 1];
      const prev = parsedExams[parsedExams.length - 2];
      for (const s of last.subjectBreakdown) {
        const p = prev.subjectBreakdown.find((x) => x.subject === s.subject);
        if (s.percent < 50 || (p && s.percent < p.percent - 5)) {
          weakSubjects.push(s.subject);
        }
      }
    }

    const weeklyMins = detail.dailyReports.slice(0, 7).reduce((acc, r) => acc + r.totalStudyMins, 0);
    const weeklyTests = detail.dailyReports.slice(0, 7).reduce((acc, r) => acc + r.totalTests, 0);

    return {
      student: {
        id: detail.id,
        fullName: detail.fullName,
        phone: detail.phone,
        parentPhone: detail.parentPhone,
        grade: detail.grade,
        field: detail.field,
        targetTaraz: detail.targetTaraz,
        currentStreak: detail.currentStreak,
        hasCompletedOnboarding: detail.hasCompletedOnboarding,
        weeklyHours: Number((weeklyMins / 60).toFixed(1)),
        weeklyTests,
        latestTaraz: latestExam?.overallTaraz || 0,
      },
      onboardingSurvey: detail.studentSurvey
        ? {
            id: detail.studentSurvey.id,
            isReviewed: detail.studentSurvey.isReviewed,
            completedAt: detail.studentSurvey.completedAt,
            answers: surveyAnswers,
          }
        : null,
      warnings,
      weakSubjects,
      activePlan: detail.studyPlans[0] || null,
      dailyReports: detail.dailyReports,
      examScores: parsedExams,
      scheduledExams: detail.scheduledExams,
      habits: detail.habitTrackers,
    };
  },

  async registerStudent(
    consultantId: string,
    instituteId: string,
    dto: {
      fullName: string;
      phone: string;
      parentPhone?: string;
      grade: string;
      field: string;
      cohortId?: string;
      password?: string;
      targetTaraz: number;
    }
  ) {
    const rawPassword = dto.password || generateSecurePassword(8);
    const passwordHash = await hashPassword(rawPassword);
    const username = `st_${dto.phone.slice(-6)}_${Math.floor(10 + Math.random() * 89)}`;

    try {
      const student = await consultantProperty.createStudentAndAssign({
        instituteId,
        consultantId,
        fullName: dto.fullName,
        phone: dto.phone,
        username,
        parentPhone: dto.parentPhone,
        passwordHash,
        credentialPreview: rawPassword,
        grade: dto.grade,
        field: dto.field,
        cohortId: dto.cohortId,
        targetTaraz: dto.targetTaraz,
      });

      enqueueBackgroundJob(
        "sms-otp",
        `Welcome SMS sent to ${dto.phone} | username: ${dto.phone} | tempPassword: ${rawPassword}`
      );
      pushLiveLog("INFO", "Consultant", `Provisioned new student ${dto.fullName} (${dto.phone})`);

      return {
        student: {
          id: student.id,
          fullName: student.fullName,
          phone: student.phone,
          username: student.username,
          grade: student.grade,
          field: student.field,
        },
        issuedCredentials: {
          phone: student.phone,
          username: student.username,
          password: rawPassword,
          smsPreview: `داوطلب عزیز ${student.fullName}، حساب کاربری شما در تراز‌یاب ساخته شد. نام کاربری: ${student.phone} | رمز عبور: ${rawPassword}`,
        },
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "P2002") {
        throw new AppError("DUPLICATE_USER");
      }
      throw err;
    }
  },

  async addPlanTask(
    consultantId: string,
    instituteId: string,
    dto: {
      studentId: string;
      dayOfWeek: number;
      subject: string;
      topic: string;
      resourceTitle?: string;
      targetMins: number;
      targetTests: number;
    }
  ) {
    const plan = await consultantProperty.ensureActivePlan(dto.studentId, consultantId, instituteId);
    return consultantProperty.addTaskToPlan({
      planId: plan.id,
      dayOfWeek: dto.dayOfWeek,
      dateStr: getTodayDateStr(),
      subject: dto.subject,
      topic: dto.topic,
      resourceTitle: dto.resourceTitle,
      targetMins: dto.targetMins,
      targetTests: dto.targetTests,
    });
  },

  async updatePlanTask(
    taskId: string,
    instituteId: string,
    dto: {
      dayOfWeek?: number;
      subject?: string;
      topic?: string;
      resourceTitle?: string;
      targetMins?: number;
      targetTests?: number;
    }
  ) {
    const updated = await consultantProperty.updateTask(taskId, instituteId, dto);
    if (!updated) throw new AppError("NOT_FOUND");
    return updated;
  },

  async deletePlanTask(taskId: string, instituteId: string) {
    const deleted = await consultantProperty.deleteTask(taskId, instituteId);
    if (!deleted) throw new AppError("NOT_FOUND");
    return { deleted: true, id: taskId };
  },

  async clonePreviousWeek(consultantId: string, studentId: string, instituteId: string) {
    const cloned = await consultantProperty.cloneLatestPlan(
      studentId,
      consultantId,
      instituteId,
      getTodayDateStr()
    );
    if (!cloned) throw new AppError("NOT_FOUND", "برنامه قبلی برای کپی کردن یافت نشد.");
    return cloned;
  },

  async sendFeedback(
    instituteId: string,
    dto: { studentId: string; dateStr?: string; feedbackText?: string; feedbackAudioUrl?: string }
  ) {
    const report = await consultantProperty.saveFeedback({
      instituteId,
      studentId: dto.studentId,
      dateStr: dto.dateStr || getTodayDateStr(),
      feedbackText: dto.feedbackText,
      feedbackAudioUrl: dto.feedbackAudioUrl,
    });
    enqueueBackgroundJob(
      "notification",
      `Dual feedback dispatched to student ${dto.studentId.slice(0, 8)} (voice=${Boolean(dto.feedbackAudioUrl)})`
    );
    return report;
  },

  async scheduleExam(
    consultantId: string,
    instituteId: string,
    dto: { studentId: string; examProvider: string; examTitle: string; examDate: string }
  ) {
    const exam = await consultantProperty.scheduleExam({
      instituteId,
      studentId: dto.studentId,
      consultantId,
      examProvider: dto.examProvider,
      examTitle: dto.examTitle,
      examDate: dto.examDate,
    });
    enqueueBackgroundJob(
      "notification",
      `Scheduled exam "${dto.examTitle}" for student ${dto.studentId.slice(0, 8)}`
    );
    return exam;
  },

  async markSurveyReviewed(studentId: string, instituteId: string) {
    await consultantProperty.markSurveyReviewed(studentId, instituteId);
    return { reviewed: true };
  },
};
