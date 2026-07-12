import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getChallenges,
  createChallenge,
  updateChallenge,
  transitionChallenge,
  participate,
  updateParticipation,
  getPendingApprovals,
  approveParticipation
} from '../controllers/challenge.controller';
import { getLeaderboard } from '../controllers/leaderboard.controller';
import {
  getRewards,
  createReward,
  updateReward,
  redeemReward
} from '../controllers/reward.controller';
import { getBadges } from '../controllers/badge.controller';

const router = Router();

// Configure Multer for local storage of challenge proof files
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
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

// All routes require authentication
router.use(authenticate);

// --- Challenges ---
router.get('/challenges', getChallenges);
router.post('/challenges', requireRole(['Admin', 'ESGManager']), createChallenge);
router.put('/challenges/:id', requireRole(['Admin', 'ESGManager']), updateChallenge);
router.patch('/challenges/:id/transition', requireRole(['Admin', 'ESGManager']), transitionChallenge);

// --- Challenge Participations ---
router.post('/challenges/participate', participate);
router.patch('/challenges/participation/:id', upload.single('proof'), updateParticipation);
router.get('/challenges/participation/queue', requireRole(['Admin', 'ESGManager', 'DeptHead']), getPendingApprovals);
router.patch('/challenges/participation/:id/approve', requireRole(['Admin', 'ESGManager', 'DeptHead']), approveParticipation);

// --- Leaderboard ---
router.get('/leaderboard', getLeaderboard);

// --- Rewards ---
router.get('/rewards', getRewards);
router.post('/rewards', requireRole(['Admin', 'ESGManager']), createReward);
router.put('/rewards/:id', requireRole(['Admin', 'ESGManager']), updateReward);
router.post('/rewards/:id/redeem', redeemReward);

// --- Badges ---
router.get('/badges', getBadges);

export default router;
