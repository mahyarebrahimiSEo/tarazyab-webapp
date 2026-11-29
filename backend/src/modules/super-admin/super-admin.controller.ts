import { Request, Response, NextFunction, Router } from "express";
import { createInstituteSchema, createUserByAdminSchema } from "../../dtos/schemas.dto";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireRoles } from "../../middlewares/rbac.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { superAdminService } from "./super-admin.service";

const router = Router();

router.use(authMiddleware, requireRoles("SUPER_ADMIN"));

router.get("/overview", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await superAdminService.getOverview();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
});

router.post("/institutes", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = createInstituteSchema.parse(req.body);
    const result = await superAdminService.createInstitute(dto);
    return sendSuccess(res, result, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/users", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dto = createUserByAdminSchema.parse(req.body);
    const result = await superAdminService.createUser(dto);
    return sendSuccess(res, { user: result }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post("/users/:userId/reset-password", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await superAdminService.resetUserPassword(String(req.params.userId));
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
});

router.post(
  "/institutes/:instituteId/generate-credentials",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await superAdminService.batchGenerateCredentials(String(req.params.instituteId));
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get("/excel/sample", (_req: Request, res: Response) => {
  const buffer = superAdminService.generateSampleExcelBuffer();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="tarazyab-sample-users.xlsx"'
  );
  return res.send(buffer);
});

router.post(
  "/institutes/:instituteId/excel/import",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileBase64, dryRun = true } = req.body as {
        fileBase64: string;
        dryRun?: boolean;
      };
      const result = await superAdminService.importExcelBase64(
        String(req.params.instituteId),
        fileBase64,
        dryRun
      );
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  "/institutes/:instituteId/excel/export-credentials",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { filename, buffer } = await superAdminService.exportAlphabeticalCredentialsExcel(
        String(req.params.instituteId)
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (err) {
      return next(err);
    }
  }
);

router.post("/impersonate/:userId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await superAdminService.impersonateUser(
      req.user!.userId,
      String(req.params.userId)
    );
    const isProd = process.env.NODE_ENV === "production";
    res.cookie("tarazyab_access_token", result.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      maxAge: 2 * 60 * 60 * 1000,
      path: "/",
    });
    return sendSuccess(res, { user: result.user });
  } catch (err) {
    return next(err);
  }
});

router.patch("/errors/:errorId/resolve", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await superAdminService.resolveError(String(req.params.errorId));
    return sendSuccess(res, { errorLog: updated });
  } catch (err) {
    return next(err);
  }
});

router.patch("/leads/:leadId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body as { status: string };
    const lead = await superAdminService.updateLead(String(req.params.leadId), status);
    return sendSuccess(res, { lead });
  } catch (err) {
    return next(err);
  }
});

export const superAdminController = router;
