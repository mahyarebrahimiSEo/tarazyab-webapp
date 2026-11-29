import { AppError } from "../../utils/api-response.util";
import { enqueueBackgroundJob, pushLiveLog } from "../../queues/event.workers";
import { onboardingProperty } from "./onboarding.property";
import { issueAuthTokens } from "../auth/auth.service";

export const onboardingService = {
  async getStudentSurvey(studentId: string) {
    const survey = await onboardingProperty.findByStudentId(studentId);
    if (!survey) return null;
    return {
      ...survey,
      answers: JSON.parse(survey.answersJson),
    };
  },

  async submitStudentSurvey(
    studentId: string,
    instituteId: string,
    answers: Record<string, unknown>
  ) {
    const relation = await onboardingProperty.findStudentConsultant(studentId);
    if (!relation) {
      throw new AppError("NOT_FOUND", "مشاور تخصیص‌یافته برای شما یافت نشد.");
    }

    const goals = (answers.goals || {}) as Record<string, unknown>;
    const targetTaraz = typeof goals.targetTaraz === "number" ? goals.targetTaraz : undefined;

    const { survey, user } = await onboardingProperty.saveSurveyAndUnlockUser({
      instituteId,
      studentId,
      consultantId: relation.consultantId,
      answersJson: JSON.stringify(answers),
      targetTaraz,
    });

    enqueueBackgroundJob(
      "notification",
      `Diagnostic onboarding survey completed by ${user.fullName} -> notified consultant ${relation.consultantId}`
    );
    pushLiveLog("INFO", "Onboarding", `Student ${user.fullName} completed 6-axis diagnostic wizard`);

    const tokens = issueAuthTokens(user);
    return {
      survey: { ...survey, answers },
      tokens,
    };
  },
};
