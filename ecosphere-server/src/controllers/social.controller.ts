import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse, errorResponse } from '../utils/responseFormat';
import { calculateSocialScore } from '../services/scoring.service';
import { awardXP } from '../services/gamification.service';
import fs from 'fs';

const prisma = new PrismaClient();

export const getDiversityMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const mockedMetrics = {
      gender: {
        Male: 52,
        Female: 45,
        NonBinary: 3,
      },
      ethnicity: {
        Asian: 30,
        Caucasian: 45,
        Hispanic: 15,
        AfricanAmerican: 10,
      },
      ageGroups: {
        '18-25': 15,
        '26-35': 45,
        '36-45': 25,
        '46-55': 10,
        '55+': 5,
      }
    };

    res.status(200).json(successResponse(mockedMetrics));
  } catch (error) {
    next(error);
  }
};

export const getActivities = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const activities = await prisma.cSRActivity.findMany({
      where: { status: 'ACTIVE' },
      include: { category: true, department: true }
    });
    res.status(200).json(successResponse(activities));
  } catch (error) {
    next(error);
  }
};

export const createActivity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, categoryId, description, date, departmentId, xp } = req.body;
    const activity = await prisma.cSRActivity.create({
      data: {
        title,
        categoryId,
        description,
        date: new Date(date),
        departmentId,
        xp: xp ? Number(xp) : 50
      },
      include: { category: true }
    });
    res.status(201).json(successResponse(activity));
  } catch (error) {
    next(error);
  }
};

export const updateActivity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, description, date, xp } = req.body;
    const activity = await prisma.cSRActivity.update({
      where: { id },
      data: {
        title,
        description,
        date: date ? new Date(date) : undefined,
        xp: xp ? Number(xp) : undefined
      }
    });
    res.status(200).json(successResponse(activity));
  } catch (error) {
    next(error);
  }
};

export const deleteActivity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.cSRActivity.update({
      where: { id },
      data: { status: 'ARCHIVED' }
    });
    res.status(200).json(successResponse({ message: 'Activity archived successfully.' }));
  } catch (error) {
    next(error);
  }
};

export const participate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { activityId } = req.body;
    const employeeId = req.user?.userId;
    
    if (!employeeId) {
      res.status(401).json(errorResponse('Unauthorized'));
      return;
    }

    let proofUrl = null;
    const file = (req as any).file;
    if (file) {
      proofUrl = `/api/social/uploads/${file.filename}`;
    }

    const participation = await prisma.employeeParticipation.create({
      data: {
        employeeId,
        activityId,
        proofUrl,
        approvalStatus: 'PENDING'
      }
    });

    res.status(201).json(successResponse(participation));
  } catch (error) {
    const file = (req as any).file;
    if (file) fs.unlinkSync(file.path);
    next(error);
  }
};

export const getParticipationQueue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const queue = await prisma.employeeParticipation.findMany({
      where: { approvalStatus: 'PENDING' },
      include: {
        employee: { select: { id: true, name: true, email: true, departmentId: true } },
        activity: { select: { id: true, title: true, xp: true, departmentId: true } }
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

    const participation = await prisma.employeeParticipation.findUnique({
      where: { id },
      include: { activity: true, employee: true }
    });

    if (!participation) {
      res.status(404).json(errorResponse('Participation record not found.'));
      return;
    }

    if (approved) {
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      if (settings?.evidenceRequired && !participation.proofUrl) {
        res.status(400).json(errorResponse('Proof of evidence is required for approval.'));
        return;
      }

      const xpToAward = participation.activity.xp || 50;

      const updated = await prisma.employeeParticipation.update({
        where: { id },
        data: {
          approvalStatus: 'APPROVED',
          pointsEarned: xpToAward,
          completionDate: new Date()
        },
        include: { employee: true }
      });

      if (participation.employee.departmentId) {
        await calculateSocialScore(participation.employee.departmentId);
      }

      await awardXP(updated.employeeId, xpToAward);

      res.status(200).json(successResponse(updated));
    } else {
      const updated = await prisma.employeeParticipation.update({
        where: { id },
        data: { approvalStatus: 'REJECTED' }
      });
      res.status(200).json(successResponse(updated));
    }
  } catch (error) {
    next(error);
  }
};
