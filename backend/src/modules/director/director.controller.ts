import { Request, Response, NextFunction, Router } from "express";
import { broadcastAnnouncementSchema, reassignStudentSchema } from "../../dtos/schemas.dto";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireRoles, requireTenantScope } from "../../middlewares/rbac.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { directorService } from "./director.service";

const router = Router();

router.use(authMiddleware, requireTenantScope, requireRoles("INSTITUTE_DIRECTOR", "SUPER_ADMIN"));

router.get("/overview", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await directorService.getDashboard(req.tenantId!);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.post("/announcements", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = broadcastAnnouncementSchema.parse(req.body);
    const announcement = await directorService.broadcastAnnouncement(
      req.tenantId!,
      req.user!.userId,
      dto
    );
    return sendSuccess(res, { announcement }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/reassign", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = reassignStudentSchema.parse(req.body);
    const mapping = await directorService.reassignStudent(
      req.tenantId!,
      dto.studentId,
      dto.newConsultantId
    );
    return sendSuccess(res, { mapping });
  } catch (err) {
    return next(err);
  }
});

export const directorController = router;
