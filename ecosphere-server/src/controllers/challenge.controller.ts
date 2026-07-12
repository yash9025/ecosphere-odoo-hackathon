import { Request, Response, NextFunction } from 'express';
import { PrismaClient, ChallengeStatus, ApprovalStatus } from '@prisma/client';
import { successResponse, errorResponse } from '../utils/responseFormat';
import { awardXP } from '../services/gamification.service';
import fs from 'fs';

const prisma = new PrismaClient();

const ALLOWED_TRANSITIONS: Record<ChallengeStatus, ChallengeStatus[]> = {
  [ChallengeStatus.DRAFT]: [ChallengeStatus.ACTIVE, ChallengeStatus.ARCHIVED],
  [ChallengeStatus.ACTIVE]: [ChallengeStatus.UNDER_REVIEW, ChallengeStatus.COMPLETED, ChallengeStatus.ARCHIVED],
  [ChallengeStatus.UNDER_REVIEW]: [ChallengeStatus.ACTIVE, ChallengeStatus.COMPLETED, ChallengeStatus.ARCHIVED],
  [ChallengeStatus.COMPLETED]: [ChallengeStatus.ARCHIVED],
  [ChallengeStatus.ARCHIVED]: [] // Terminal state
};

export const getChallenges = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;

    let challenges;
    if (role === 'Admin' || role === 'ESGManager') {
      challenges = await prisma.challenge.findMany({
        include: {
          category: true,
          participations: {
            include: {
              employee: { select: { id: true, name: true, email: true } }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
    } else {
      challenges = await prisma.challenge.findMany({
        where: {
          status: { in: [ChallengeStatus.ACTIVE, ChallengeStatus.UNDER_REVIEW, ChallengeStatus.COMPLETED] }
        },
        include: {
          category: true,
          participations: {
            where: { employeeId: userId },
            include: {
              employee: { select: { id: true, name: true } }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
    }

    res.status(200).json(successResponse(challenges));
  } catch (error) {
    next(error);
  }
};

export const createChallenge = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, categoryId, description, xp, difficulty, evidenceRequired, deadline } = req.body;
    
    const challenge = await prisma.challenge.create({
      data: {
        title,
        categoryId,
        description,
        xp: Number(xp),
        difficulty,
        evidenceRequired: Boolean(evidenceRequired),
        deadline: deadline ? new Date(deadline) : null,
        status: ChallengeStatus.DRAFT
      },
      include: { category: true }
    });

    res.status(201).json(successResponse(challenge));
  } catch (error) {
    next(error);
  }
};

export const updateChallenge = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, description, xp, difficulty, evidenceRequired, deadline } = req.body;

    const challenge = await prisma.challenge.update({
      where: { id },
      data: {
        title,
        description,
        xp: xp ? Number(xp) : undefined,
        difficulty,
        evidenceRequired: evidenceRequired !== undefined ? Boolean(evidenceRequired) : undefined,
        deadline: deadline ? new Date(deadline) : deadline === null ? null : undefined
      }
    });

    res.status(200).json(successResponse(challenge));
  } catch (error) {
    next(error);
  }
};

export const transitionChallenge = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    const targetStatus = status as ChallengeStatus;
    if (!Object.values(ChallengeStatus).includes(targetStatus)) {
      res.status(400).json(errorResponse('Invalid challenge status.'));
      return;
    }

    const challenge = await prisma.challenge.findUnique({ where: { id } });
    if (!challenge) {
      res.status(404).json(errorResponse('Challenge not found.'));
      return;
    }

    const allowed = ALLOWED_TRANSITIONS[challenge.status].includes(targetStatus);
    if (!allowed && targetStatus !== ChallengeStatus.ARCHIVED) {
      res.status(400).json(errorResponse(`Invalid status transition from ${challenge.status} to ${targetStatus}.`));
      return;
    }

    const updatedChallenge = await prisma.challenge.update({
      where: { id },
      data: { status: targetStatus }
    });

    res.status(200).json(successResponse(updatedChallenge));
  } catch (error) {
    next(error);
  }
};

export const participate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { challengeId } = req.body;
    const employeeId = req.user?.userId;

    if (!employeeId) {
      res.status(401).json(errorResponse('Unauthorized'));
      return;
    }

    const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) {
      res.status(404).json(errorResponse('Challenge not found.'));
      return;
    }

    if (challenge.status !== ChallengeStatus.ACTIVE) {
      res.status(400).json(errorResponse('Cannot join a challenge that is not active.'));
      return;
    }

    const existingParticipation = await prisma.challengeParticipation.findFirst({
      where: { challengeId, employeeId }
    });

    if (existingParticipation) {
      res.status(400).json(errorResponse('You have already joined this challenge.'));
      return;
    }

    const participation = await prisma.challengeParticipation.create({
      data: {
        challengeId,
        employeeId,
        progress: 0,
        approvalStatus: ApprovalStatus.PENDING
      }
    });

    res.status(201).json(successResponse(participation));
  } catch (error) {
    next(error);
  }
};

export const updateParticipation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { progress } = req.body;
    const employeeId = req.user?.userId;

    const participation = await prisma.challengeParticipation.findUnique({
      where: { id },
      include: { challenge: true }
    });

    if (!participation) {
      res.status(404).json(errorResponse('Participation record not found.'));
      return;
    }

    if (participation.employeeId !== employeeId) {
      res.status(403).json(errorResponse('Forbidden: You can only update your own participation.'));
      return;
    }

    let proofUrl = participation.proofUrl;
    const file = (req as any).file;
    if (file) {
      proofUrl = `/api/challenges/uploads/${file.filename}`;
    }

    const newProgress = Number(progress);
    const updated = await prisma.challengeParticipation.update({
      where: { id },
      data: {
        progress: newProgress,
        proofUrl
      }
    });

    res.status(200).json(successResponse(updated));
  } catch (error) {
    const file = (req as any).file;
    if (file) fs.unlinkSync(file.path);
    next(error);
  }
};

export const getPendingApprovals = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const queue = await prisma.challengeParticipation.findMany({
      where: {
        progress: 100,
        approvalStatus: ApprovalStatus.PENDING
      },
      include: {
        employee: { select: { id: true, name: true, email: true, departmentId: true } },
        challenge: { select: { id: true, title: true, xp: true, evidenceRequired: true } }
      }
    });

    res.status(200).json(successResponse(queue));
  } catch (error) {
    next(error);
  }
};

export const approveParticipation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { approved } = req.body;

    const participation = await prisma.challengeParticipation.findUnique({
      where: { id },
      include: { challenge: true, employee: true }
    });

    if (!participation) {
      res.status(404).json(errorResponse('Participation record not found.'));
      return;
    }

    if (approved) {
      if (participation.challenge.evidenceRequired && !participation.proofUrl) {
        res.status(400).json(errorResponse('Evidence proof is required to approve this challenge.'));
        return;
      }

      const updated = await prisma.challengeParticipation.update({
        where: { id },
        data: {
          approvalStatus: ApprovalStatus.APPROVED,
          xpAwarded: participation.challenge.xp
        }
      });

      await awardXP(participation.employeeId, participation.challenge.xp);

      res.status(200).json(successResponse(updated));
    } else {
      const updated = await prisma.challengeParticipation.update({
        where: { id },
        data: {
          approvalStatus: ApprovalStatus.REJECTED,
          progress: 90
        }
      });
      res.status(200).json(successResponse(updated));
    }
  } catch (error) {
    next(error);
  }
};
