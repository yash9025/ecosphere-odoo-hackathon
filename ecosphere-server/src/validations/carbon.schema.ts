import { z } from 'zod';
import { CarbonSourceType } from '@prisma/client';

export const createTransactionSchema = z.object({
  departmentId: z.string().uuid('Invalid Department ID'),
  sourceType: z.nativeEnum(CarbonSourceType),
  sourceRefId: z.string().optional(),
  emissionFactorId: z.string().uuid('Invalid Emission Factor ID'),
  quantity: z.number().positive('Quantity must be greater than 0'),
});
