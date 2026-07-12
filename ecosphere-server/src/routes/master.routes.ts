import { Router } from 'express';
import { getDepartments, getEmissionFactors, getCategories } from '../controllers/master.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/departments', getDepartments);
router.get('/emission-factors', getEmissionFactors);
router.get('/categories', getCategories);

export default router;
