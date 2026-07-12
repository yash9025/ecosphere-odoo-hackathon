import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { createTransactionSchema } from '../validations/carbon.schema';
import { createCarbonTransaction } from '../services/carbon.service';
import { calculateEnvironmentalScore } from '../services/scoring.service';
import { successResponse, errorResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

export const createTransaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedBody = createTransactionSchema.parse(req.body);
    const transaction = await createCarbonTransaction(validatedBody);
    res.status(201).json(successResponse(transaction));
  } catch (error: any) {
    next(error);
  }
};

export const getTransactions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { departmentId, sourceType, startDate, endDate } = req.query;

    const whereClause: any = {};

    if (departmentId && typeof departmentId === 'string') {
      whereClause.departmentId = departmentId;
    }

    if (sourceType && typeof sourceType === 'string') {
      whereClause.sourceType = sourceType;
    }

    if (startDate || endDate) {
      whereClause.createdAt = {};
      if (startDate && typeof startDate === 'string') {
        whereClause.createdAt.gte = new Date(startDate);
      }
      if (endDate && typeof endDate === 'string') {
        whereClause.createdAt.lte = new Date(endDate);
      }
    }

    const transactions = await prisma.carbonTransaction.findMany({
      where: whereClause,
      include: {
        emissionFactor: true,
        department: {
          select: { name: true, code: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json(successResponse(transactions));
  } catch (error) {
    next(error);
  }
};

export const getGoalProgress = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const departmentId = req.params.departmentId as string;

    const goal = await prisma.environmentalGoal.findFirst({
      where: { departmentId, status: 'ACTIVE' },
      orderBy: { deadline: 'desc' }
    });

    if (!goal) {
      res.status(200).json(successResponse({
        hasGoal: false,
        message: 'No active environmental goals found for this department.'
      }));
      return;
    }

    // actual emissions is goal.currentValue
    const target = goal.targetValue;
    const actual = goal.currentValue;
    const progressPercent = Math.min(100, Number(((actual / target) * 100).toFixed(1)));

    // Linear projection calculation
    const start = new Date(goal.createdAt).getTime();
    const end = new Date(goal.deadline).getTime();
    const now = Date.now();

    const totalDuration = end - start;
    const timeElapsed = now - start;

    let projection = {
      projectedValue: actual,
      percentOfTarget: progressPercent,
      onTrack: true,
      message: 'On track to meet emissions goal.'
    };

    if (totalDuration > 0 && timeElapsed > 0) {
      const timeRatio = timeElapsed / totalDuration;
      // Linear extrapolation: projected final emissions if current rate continues
      const projectedValue = Number((actual / timeRatio).toFixed(2));
      const percentOfTarget = Number(((projectedValue / target) * 100).toFixed(1));
      const onTrack = projectedValue <= target;

      let message = '';
      if (onTrack) {
        message = `On track. Projected final emissions (${projectedValue} kg) is within the budget target of ${target} kg.`;
      } else {
        const excess = Number((projectedValue - target).toFixed(2));
        message = `Off track warning: At the current pace, the department will exceed the carbon limit by ${excess} kg (${percentOfTarget}% of budget).`;
      }

      projection = {
        projectedValue,
        percentOfTarget,
        onTrack,
        message
      };
    }

    res.status(200).json(successResponse({
      hasGoal: true,
      goalId: goal.id,
      metric: goal.metric,
      targetValue: target,
      currentValue: actual,
      progressPercent,
      deadline: goal.deadline,
      projection
    }));
  } catch (error) {
    next(error);
  }
};

export const updateGoalTarget = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const departmentId = req.params.departmentId as string;
    const { targetValue } = req.body;

    if (!targetValue || typeof targetValue !== 'number') {
      res.status(400).json(errorResponse('targetValue is required and must be a number'));
      return;
    }

    const goal = await prisma.environmentalGoal.findFirst({
      where: { departmentId, status: 'ACTIVE' },
      orderBy: { deadline: 'desc' }
    });

    if (!goal) {
      await prisma.environmentalGoal.create({
        data: {
          departmentId,
          metric: 'Total Carbon Emissions (kg CO2e)',
          targetValue,
          currentValue: 0,
          deadline: new Date('2026-12-31'),
        }
      });
    } else {
      await prisma.environmentalGoal.update({
        where: { id: goal.id },
        data: { targetValue }
      });
    }

    await calculateEnvironmentalScore(departmentId);
    res.status(200).json(successResponse({ message: 'Goal target updated successfully.' }));
  } catch (error) {
    next(error);
  }
};
