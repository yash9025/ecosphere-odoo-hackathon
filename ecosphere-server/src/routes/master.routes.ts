import { Router } from 'express';
import { getDepartments, getEmissionFactors } from '../controllers/master.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/departments', getDepartments);
router.get('/emission-factors', getEmissionFactors);

export default router;
