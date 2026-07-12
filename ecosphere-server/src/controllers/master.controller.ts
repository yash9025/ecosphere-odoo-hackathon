import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

export const getDepartments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const departments = await prisma.department.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
    res.status(200).json(successResponse(departments));
  } catch (error) {
    next(error);
  }
};

export const getEmissionFactors = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const factors = await prisma.emissionFactor.findMany({
      orderBy: { name: 'asc' },
    });
    res.status(200).json(successResponse(factors));
  } catch (error) {
    next(error);
  }
};

export const getCategories = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
    res.status(200).json(successResponse(categories));
  } catch (error) {
    next(error);
  }
};
