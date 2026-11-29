import { Request, Response, NextFunction, Router } from "express";
import { onboardingSubmitSchema } from "../../dtos/schemas.dto";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireRoles, requireTenantScope } from "../../middlewares/rbac.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { onboardingService } from "./onboarding.service";

const router = Router();

router.use(authMiddleware, requireTenantScope);

router.get("/me", requireRoles("STUDENT"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const survey = await onboardingService.getStudentSurvey(req.user!.userId);
    return sendSuccess(res, { survey });
  } catch (err) {
    return next(err);
  }
});

router.post(
  "/submit",
  requireRoles("STUDENT"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = onboardingSubmitSchema.parse(req.body);
      const { survey, tokens } = await onboardingService.submitStudentSurvey(
        req.user!.userId,
        req.tenantId!,
        dto.answers
      );

      // Refresh HttpOnly cookie with hasCompletedOnboarding: true
      const isProd = process.env.NODE_ENV === "production";
      res.cookie("tarazyab_access_token", tokens.accessToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        maxAge: 4 * 60 * 60 * 1000,
        path: "/",
      });

      return sendSuccess(res, { survey, user: tokens.user }, 201);
    } catch (err) {
      return next(err);
    }
  }
);

export const onboardingController = router;
