import { Router } from 'express';
import { getUsers, updateRole } from '../controllers/user.controller';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', authenticate, getUsers);
router.patch('/:id/role', authenticate, requireRole(['Admin', 'ESGManager']), updateRole);

export default router;
