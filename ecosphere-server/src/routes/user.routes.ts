import { Router } from 'express';
import { updateRole } from '../controllers/user.controller';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.patch('/:id/role', authenticate, requireRole(['Admin', 'ESGManager']), updateRole);

export default router;
