import { Request, Response, Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../utils/api-response.util";
import { curriculumService } from "./curriculum.service";

const router = Router();
router.use(authMiddleware);

router.get("/textbooks", (req: Request, res: Response) => {
  const grade = req.query.grade ? Number(req.query.grade) : undefined;
  const stream = req.query.stream ? String(req.query.stream) : undefined;
  const q = req.query.q ? String(req.query.q) : undefined;
  const textbooks = curriculumService.getTextbooks({ grade, stream, q });
  return sendSuccess(res, { total: textbooks.length, textbooks });
});

router.get("/resources", (req: Request, res: Response) => {
  const grade = req.query.grade ? Number(req.query.grade) : undefined;
  const stream = req.query.stream ? String(req.query.stream) : undefined;
  const publisher = req.query.publisher ? String(req.query.publisher) : undefined;
  const q = req.query.q ? String(req.query.q) : undefined;
  const resources = curriculumService.getResources({ grade, stream, publisher, q });
  return sendSuccess(res, { total: resources.length, resources: resources.slice(0, 100) });
});

export const curriculumController = router;
