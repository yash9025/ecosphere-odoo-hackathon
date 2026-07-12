import { Router } from 'express';
import { getPassport } from '../controllers/employee.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/:id/passport', getPassport);

export default router;
