import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db';
import { updateRoleSchema } from '../validations/auth.schema';
import { successResponse } from '../utils/responseFormat';

export const updateRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const { role } = updateRoleSchema.parse(req.body);

    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, name: true, email: true, role: true }
    });

    return res.status(200).json(successResponse(user));
  } catch (error) {
    next(error);
  }
};
