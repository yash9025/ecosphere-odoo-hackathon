import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse, errorResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

export const getRewards = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rewards = await prisma.reward.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(successResponse(rewards));
  } catch (error) {
    next(error);
  }
};

export const createReward = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, description, pointsRequired, stock } = req.body;
    const reward = await prisma.reward.create({
      data: {
        name,
        description,
        pointsRequired: Number(pointsRequired),
        stock: Number(stock)
      }
    });
    res.status(201).json(successResponse(reward));
  } catch (error) {
    next(error);
  }
};

export const updateReward = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, description, pointsRequired, stock, status } = req.body;

    const reward = await prisma.reward.update({
      where: { id },
      data: {
        name,
        description,
        pointsRequired: pointsRequired ? Number(pointsRequired) : undefined,
        stock: stock !== undefined ? Number(stock) : undefined,
        status
      }
    });

    res.status(200).json(successResponse(reward));
  } catch (error) {
    next(error);
  }
};

export const redeemReward = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const employeeId = req.user?.userId;

    if (!employeeId) {
      res.status(401).json(errorResponse('Unauthorized'));
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: employeeId }
      });
      if (!user) {
        throw new Error('User not found.');
      }

      const reward = await tx.reward.findUnique({
        where: { id }
      });
      if (!reward) {
        throw new Error('Reward not found.');
      }

      if (reward.status !== 'ACTIVE') {
        throw new Error('Reward is currently unavailable.');
      }

      if (reward.stock <= 0) {
        throw new Error('This reward is out of stock.');
      }

      if (user.points < reward.pointsRequired) {
        throw new Error('Insufficient points balance.');
      }

      const updatedUser = await tx.user.update({
        where: { id: employeeId },
        data: {
          points: { decrement: reward.pointsRequired }
        }
      });

      const updatedReward = await tx.reward.update({
        where: { id },
        data: {
          stock: { decrement: 1 }
        }
      });

      const redemption = await tx.rewardRedemption.create({
        data: {
          employeeId,
          rewardId: id
        }
      });

      return { updatedUser, updatedReward, redemption };
    });

    res.status(200).json(successResponse({
      message: 'Reward redeemed successfully!',
      pointsBalance: result.updatedUser.points,
      stockRemaining: result.updatedReward.stock
    }));
  } catch (error: any) {
    res.status(400).json(errorResponse(error.message || 'An error occurred during redemption.'));
  }
};
