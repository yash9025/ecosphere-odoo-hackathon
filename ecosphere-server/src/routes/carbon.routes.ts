import { Router } from 'express';
import { createTransaction, getTransactions, getGoalProgress, updateGoalTarget } from '../controllers/carbon.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

// Protect all routes with auth middleware
router.use(authenticate);

router.post('/', createTransaction);
router.get('/', getTransactions);
router.get('/goals/:departmentId/progress', getGoalProgress);
router.put('/goals/:departmentId', updateGoalTarget);

export default router;
