import { Router } from 'express';
import { getDepartments, getEmissionFactors, getCategories, getSettings, updateSettings } from '../controllers/master.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/departments', getDepartments);
router.get('/emission-factors', getEmissionFactors);
router.get('/categories', getCategories);

router.get('/settings', getSettings);
router.put('/settings', updateSettings);

export default router;
