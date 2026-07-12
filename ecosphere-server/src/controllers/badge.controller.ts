import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

export const getBadges = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const employeeId = req.user?.userId;

    const badges = await prisma.badge.findMany({
      orderBy: { name: 'asc' }
    });

    const unlocked = employeeId ? await prisma.employeeBadge.findMany({
      where: { employeeId },
      select: { badgeId: true, earnedAt: true }
    }) : [];

    res.status(200).json(successResponse({
      badges,
      unlocked
    }));
  } catch (error) {
    next(error);
  }
};
