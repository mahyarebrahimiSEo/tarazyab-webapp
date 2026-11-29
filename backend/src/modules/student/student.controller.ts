import { Request, Response, NextFunction, Router } from "express";
import {
  addPersonalTaskSchema,
  habitCreateSchema,
  pomodoroSessionSchema,
  submitExamScoreSchema,
  toggleTaskSchema,
} from "../../dtos/schemas.dto";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireRoles, requireTenantScope } from "../../middlewares/rbac.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { studentService } from "./student.service";

const router = Router();

router.use(authMiddleware, requireTenantScope, requireRoles("STUDENT", "SUPER_ADMIN"));

router.get("/dashboard", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await studentService.getDashboard(req.user!.userId, req.tenantId!);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.patch("/tasks/:taskId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = toggleTaskSchema.parse(req.body);
    const idempotencyKey = req.headers["idempotency-key"] as string | undefined;
    const data = await studentService.toggleTask(
      req.user!.userId,
      req.tenantId!,
      String(req.params.taskId),
      dto,
      idempotencyKey
    );
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.post("/tasks", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = addPersonalTaskSchema.parse(req.body);
    const task = await studentService.addPersonalTask(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, { task }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/habits", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = habitCreateSchema.parse(req.body);
    const habit = await studentService.createHabit(req.user!.userId, req.tenantId!, dto.title);
    return sendSuccess(res, { habit }, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch("/habits/:habitId/toggle", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const habit = await studentService.toggleHabit(
      req.user!.userId,
      req.tenantId!,
      String(req.params.habitId)
    );
    return sendSuccess(res, { habit });
  } catch (err) {
    return next(err);
  }
});

router.post("/pomodoro", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = pomodoroSessionSchema.parse(req.body);
    const session = await studentService.logPomodoro(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, { session }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/exams", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = submitExamScoreSchema.parse(req.body);
    const exam = await studentService.submitExamScore(req.user!.userId, req.tenantId!, dto);
    return sendSuccess(res, { exam }, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch("/exams/:scheduledExamId/remind-later", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await studentService.snoozeExamPrompt(
      req.user!.userId,
      req.tenantId!,
      String(req.params.scheduledExamId)
    );
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
});

export const studentController = router;
