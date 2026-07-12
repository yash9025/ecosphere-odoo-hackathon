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

export const getSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let settings = await prisma.settings.findUnique({
      where: { id: 'default' },
    });
    if (!settings) {
      settings = await prisma.settings.create({
        data: { id: 'default' },
      });
    }
    res.status(200).json(successResponse(settings));
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const settings = await prisma.settings.upsert({
      where: { id: 'default' },
      update: req.body,
      create: { id: 'default', ...req.body },
    });
    res.status(200).json(successResponse(settings));
  } catch (error) {
    next(error);
  }
};
