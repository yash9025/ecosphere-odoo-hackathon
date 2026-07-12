import { Router } from 'express';
import { getDepartmentNarrative } from '../controllers/reports.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/narrative/:departmentId', getDepartmentNarrative);

export default router;
