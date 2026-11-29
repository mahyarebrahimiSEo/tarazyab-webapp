import { Request, Response, NextFunction, Router } from "express";
import {
  createStudentByConsultantSchema,
  scheduleExamSchema,
  sendFeedbackSchema,
  updatePlanTaskSchema,
  upsertPlanTaskSchema,
} from "../../dtos/schemas.dto";
import { authMiddleware } from "../../middlewares/auth.middleware";
import {
  requireConsultantOrHybridDirector,
  requireTenantScope,
} from "../../middlewares/rbac.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { consultantService } from "./consultant.service";

const router = Router();

router.use(authMiddleware, requireTenantScope, requireConsultantOrHybridDirector);

router.get("/roster", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await consultantService.getRoster(req.user!.userId, req.tenantId!);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.get("/students/:studentId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await consultantService.getStudentWorkspace(
      req.user!.userId,
      String(req.params.studentId),
      req.tenantId!,
      req.user!.role === "SUPER_ADMIN" || req.user!.role === "INSTITUTE_DIRECTOR"
    );
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.post("/students", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = createStudentByConsultantSchema.parse(req.body);
    const data = await consultantService.registerStudent(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, data, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/plans/tasks", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = upsertPlanTaskSchema.parse(req.body);
    const task = await consultantService.addPlanTask(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, { task }, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch("/plans/tasks/:taskId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = updatePlanTaskSchema.parse(req.body);
    const task = await consultantService.updatePlanTask(
      String(req.params.taskId),
      req.tenantId!,
      dto
    );
    return sendSuccess(res, { task });
  } catch (err) {
    return next(err);
  }
});

router.delete("/plans/tasks/:taskId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await consultantService.deletePlanTask(
      String(req.params.taskId),
      req.tenantId!
    );
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
});

router.post("/plans/:studentId/clone", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const plan = await consultantService.clonePreviousWeek(
      req.user!.userId,
      String(req.params.studentId),
      req.tenantId!
    );
    return sendSuccess(res, { plan }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/feedback", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = sendFeedbackSchema.parse(req.body);
    const report = await consultantService.sendFeedback(req.tenantId!, dto);
    return sendSuccess(res, { report }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/exams/schedule", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = scheduleExamSchema.parse(req.body);
    const exam = await consultantService.scheduleExam(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, { exam }, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch("/surveys/:studentId/reviewed", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resData = await consultantService.markSurveyReviewed(
      String(req.params.studentId),
      req.tenantId!
    );
    return sendSuccess(res, resData);
  } catch (err) {
    return next(err);
  }
});

export const consultantController = router;
