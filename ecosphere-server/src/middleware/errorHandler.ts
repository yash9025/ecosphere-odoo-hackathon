import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { errorResponse } from '../utils/responseFormat';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error(err);

  if (err instanceof ZodError) {
    const errorMessages = (err as any).errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(', ');
    return res.status(400).json(errorResponse(`Validation Error: ${errorMessages}`));
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json(errorResponse('Unique constraint failed on the database.'));
    }
    if (err.code === 'P2025') {
      return res.status(404).json(errorResponse('Record not found.'));
    }
    return res.status(400).json(errorResponse(`Database error: ${err.message}`));
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return res.status(400).json(errorResponse('Invalid data provided for database operation.'));
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json(errorResponse(message));
};
