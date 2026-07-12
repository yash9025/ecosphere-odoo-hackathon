import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getActivities,
  createActivity,
  updateActivity,
  deleteActivity,
  participate,
  approveParticipation,
  getParticipationQueue,
  getDiversityMetrics
} from '../controllers/social.controller';
import express from 'express';

const router = Router();

// Configure Multer for local storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req: any, file: any, cb: any) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPG, PNG, and PDF are allowed.'), false);
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limit
  fileFilter
});

// Serve the uploads folder publicly for the frontend to access
router.use('/uploads', express.static('uploads'));

router.use(authenticate);

// Diversity metrics
router.get('/diversity-metrics', getDiversityMetrics);

// CSR Activities CRUD
router.get('/activities', getActivities);
router.post('/activities', requireRole(['Admin', 'ESGManager']), createActivity);
router.put('/activities/:id', requireRole(['Admin', 'ESGManager']), updateActivity);
router.delete('/activities/:id', requireRole(['Admin', 'ESGManager']), deleteActivity);

// Participation
router.post('/participation', upload.single('proof'), participate);
router.get('/participation/queue', requireRole(['Admin', 'ESGManager', 'DeptHead']), getParticipationQueue);
router.patch('/participation/:id/approve', requireRole(['Admin', 'ESGManager', 'DeptHead']), approveParticipation);

export default router;
