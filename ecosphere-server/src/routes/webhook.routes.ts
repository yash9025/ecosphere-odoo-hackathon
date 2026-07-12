import { Router } from 'express';
import { handleSensorFeed } from '../controllers/webhook.controller';

const router = Router();

router.post('/sensor-feed', handleSensorFeed);

export default router;
