import { Router } from 'express';
import { startSimulator, stopSimulator, getSimulatorStatus } from '../controllers/simulator.controller';

const router = Router();

router.post('/start', startSimulator);
router.post('/stop', stopSimulator);
router.get('/status', getSimulatorStatus);

export default router;
