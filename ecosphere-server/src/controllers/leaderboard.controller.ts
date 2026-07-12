import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

interface LeaderboardEntry {
  id: string;
  name: string;
  email: string;
  xp: number;
  departmentName: string;
  badgeCount: number;
}

export const getLeaderboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const departmentId = req.query.departmentId as string;
    const timeRange = (req.query.timeRange as string) || 'all-time';

    // Base query for users
    const userWhere: any = {};
    if (departmentId) {
      userWhere.departmentId = departmentId;
    }

    // 1. All-time rankings (uses User.xp directly)
    if (timeRange === 'all-time') {
      const users = await prisma.user.findMany({
        where: userWhere,
        select: {
          id: true,
          name: true,
          email: true,
          xp: true,
          department: { select: { name: true } },
          _count: { select: { badges: true } }
        },
        orderBy: { xp: 'desc' }
      });

      const rankings: LeaderboardEntry[] = users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        xp: user.xp,
        departmentName: user.department?.name || 'Unassigned',
        badgeCount: user._count.badges
      }));

      res.status(200).json(successResponse(rankings));
      return;
    }

    // 2. Time-gated rankings (weekly/monthly)
    const limitDate = new Date();
    if (timeRange === 'weekly') {
      limitDate.setDate(limitDate.getDate() - 7);
    } else if (timeRange === 'monthly') {
      limitDate.setDate(limitDate.getDate() - 30);
    }

    // Fetch CSR points
    const csrPoints = await prisma.employeeParticipation.groupBy({
      by: ['employeeId'],
      where: {
        approvalStatus: 'APPROVED',
        completionDate: { gte: limitDate },
        employee: departmentId ? { departmentId } : undefined
      },
      _sum: { pointsEarned: true }
    });

    // Fetch Challenge points
    const challengePoints = await prisma.challengeParticipation.groupBy({
      by: ['employeeId'],
      where: {
        approvalStatus: 'APPROVED',
        updatedAt: { gte: limitDate },
        employee: departmentId ? { departmentId } : undefined
      },
      _sum: { xpAwarded: true }
    });

    // Aggregate points in memory
    const pointsMap: Record<string, number> = {};

    csrPoints.forEach((entry) => {
      pointsMap[entry.employeeId] = (pointsMap[entry.employeeId] || 0) + (entry._sum.pointsEarned || 0);
    });

    challengePoints.forEach((entry) => {
      pointsMap[entry.employeeId] = (pointsMap[entry.employeeId] || 0) + (entry._sum.xpAwarded || 0);
    });

    // Fetch all user metadata
    const users = await prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { name: true } },
        _count: { select: { badges: true } }
      }
    });

    const rankings: LeaderboardEntry[] = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      xp: pointsMap[user.id] || 0,
      departmentName: user.department?.name || 'Unassigned',
      badgeCount: user._count.badges
    }));

    // Sort by timeframe XP descending
    rankings.sort((a, b) => b.xp - a.xp);

    res.status(200).json(successResponse(rankings));
  } catch (error) {
    next(error);
  }
};
