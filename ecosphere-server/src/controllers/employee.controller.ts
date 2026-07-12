import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

export const getPassport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id as string;

    const user: any = await prisma.user.findUnique({
      where: { id },
      include: {
        badges: { include: { badge: true } },
        participations: true,
        challengeParticipations: true,
      }
    });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    const totalXP = user.xp;
    // Calculate level: level = floor(sqrt(totalXP / 100)) + 1
    const currentLevel = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    const xpNextLevel = 100 * Math.pow(currentLevel, 2);

    const badgesEarned = user.badges.map((b: any) => ({
      id: b.badge.id,
      name: b.badge.name,
      description: b.badge.description,
      icon: b.badge.icon,
      earnedAt: b.earnedAt,
    }));

    const challengesCompleted = user.challengeParticipations.filter(
      (cp: any) => cp.progress === 100 && cp.approvalStatus === 'APPROVED'
    ).length;

    const csrActivitiesDone = user.participations.filter(
      (p: any) => p.approvalStatus === 'APPROVED'
    ).length;

    // Rank in department
    let departmentRank = 1;
    if (user.departmentId) {
      const deptUsers = await prisma.user.findMany({
        where: { departmentId: user.departmentId },
        orderBy: { xp: 'desc' },
      });
      const rankIndex = deptUsers.findIndex(u => u.id === user.id);
      if (rankIndex !== -1) {
        departmentRank = rankIndex + 1;
      }
    }

    res.status(200).json(successResponse({
      totalXP,
      currentLevel,
      xpNextLevel,
      badges: badgesEarned,
      challengesCompleted,
      csrActivitiesDone,
      departmentRank,
    }));
  } catch (error) {
    next(error);
  }
};
