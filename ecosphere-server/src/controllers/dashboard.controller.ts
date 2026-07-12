import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';
import { calculateOrgScore } from '../services/scoring.service';

const prisma = new PrismaClient();

export const getDashboardSummary = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. Calculate overall Organization Score and weights
    const orgScore = await calculateOrgScore();

    // 2. Fetch the latest score for each department
    const departments = await prisma.department.findMany({
      where: { status: 'ACTIVE' },
      include: {
        scores: {
          orderBy: { calculatedAt: 'desc' },
          take: 2, // Take 2 to calculate trend if needed
        },
      },
    });

    const departmentScores = departments.map((dept) => {
      const latest = dept.scores[0];
      const previous = dept.scores[1];
      const trend = latest && previous ? Number((latest.totalScore - previous.totalScore).toFixed(1)) : 0;
      
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        departmentCode: dept.code,
        environmentalScore: latest ? latest.environmentalScore : 75.0,
        socialScore: latest ? latest.socialScore : 75.0,
        governanceScore: latest ? latest.governanceScore : 80.0,
        totalScore: latest ? latest.totalScore : 76.7,
        trend,
      };
    });

    // 3. Fetch Recent Activities (union of CarbonTransactions, ComplianceIssues, BadgeUnlocks, CSR participations)
    const [transactions, issues, badges, participations] = await Promise.all([
      prisma.carbonTransaction.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { department: true, emissionFactor: true },
      }),
      prisma.complianceIssue.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { owner: true, audit: true },
      }),
      prisma.employeeBadge.findMany({
        take: 10,
        orderBy: { earnedAt: 'desc' },
        include: { employee: true, badge: true },
      }),
      prisma.employeeParticipation.findMany({
        where: { approvalStatus: 'APPROVED' },
        take: 10,
        orderBy: { updatedAt: 'desc' },
        include: { employee: true, activity: true },
      }),
    ]);

    const activities: any[] = [];

    transactions.forEach((tx) => {
      activities.push({
        id: tx.id,
        type: 'CARBON_TRANSACTION',
        message: `${tx.department.name} logged ${tx.co2eCalculated.toFixed(1)} kg CO2e of carbon (${tx.sourceType}).`,
        createdAt: tx.createdAt,
      });
    });

    issues.forEach((issue) => {
      activities.push({
        id: issue.id,
        type: 'COMPLIANCE_ISSUE',
        message: `New compliance issue flagged: "${issue.description}" (Severity: ${issue.severity}).`,
        createdAt: issue.createdAt,
      });
    });

    badges.forEach((eb) => {
      activities.push({
        id: eb.id,
        type: 'BADGE_UNLOCKED',
        message: `${eb.employee.name} unlocked the badge: "${eb.badge.name}"!`,
        createdAt: eb.earnedAt,
      });
    });

    participations.forEach((ep) => {
      activities.push({
        id: ep.id,
        type: 'CSR_PARTICIPATION',
        message: `${ep.employee.name} completed CSR activity: "${ep.activity.title}" (+${ep.pointsEarned} XP).`,
        createdAt: ep.updatedAt,
      });
    });

    // Sort combined activities by date descending and take top 10
    const sortedActivities = activities
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);

    res.status(200).json(
      successResponse({
        orgScore,
        departmentScores,
        recentActivities: sortedActivities,
      })
    );
  } catch (error) {
    next(error);
  }
};
