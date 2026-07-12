import { Request, Response, NextFunction } from 'express';
import { PrismaClient, CarbonSourceType } from '@prisma/client';
import { z } from 'zod';
import { createCarbonTransaction } from '../services/carbon.service';
import { successResponse } from '../utils/responseFormat';

const prisma = new PrismaClient();

const sensorFeedSchema = z.object({
  departmentId: z.string().uuid(),
  sourceType: z.enum(['FLEET', 'MANUFACTURING', 'EXPENSE', 'PURCHASE']),
  deviceId: z.string(),
  quantity: z.number().positive(),
  unit: z.string(),
  timestamp: z.string().datetime().optional()
});

export const handleSensorFeed = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. Validate payload
    const validatedData = sensorFeedSchema.parse(req.body);

    // 2. Respond 202 Accepted immediately (Fire-and-forget)
    res.status(202).json(successResponse({ status: 'Accepted', message: 'Event ingested for processing.' }));

    // 3. Asynchronously process the event
    processImmediate(async () => {
      try {
        // Look up the matching EmissionFactor
        // Try to find one that vaguely matches the source type first, fallback to any available
        let factor = await prisma.emissionFactor.findFirst({
          where: {
            sourceActivity: {
              contains: validatedData.sourceType,
              mode: 'insensitive'
            }
          }
        });

        if (!factor) {
          factor = await prisma.emissionFactor.findFirst();
        }

        if (!factor) {
          console.error('❌ [Webhook] Processing failed: No EmissionFactors available in DB.');
          return;
        }

        // Map payload sourceType to CarbonSourceType enum (though they overlap)
        const sourceTypeEnum = 'IOT_SENSOR' as CarbonSourceType;

        // Create transaction which internally triggers anomaly detection and score recalculation
        await createCarbonTransaction({
          departmentId: validatedData.departmentId,
          sourceType: sourceTypeEnum,
          sourceRefId: validatedData.deviceId,
          emissionFactorId: factor.id,
          quantity: validatedData.quantity
        });
        
        console.log(`⚡ [Webhook] Successfully processed ${validatedData.sourceType} event from ${validatedData.deviceId}`);
      } catch (err) {
        console.error('❌ [Webhook] Async processing failed:', err);
      }
    });
  } catch (error) {
    // If validation fails, respond 400 immediately
    next(error);
  }
};

// Polyfill for processImmediate / setImmediate to decouple
const processImmediate = (fn: () => void) => {
  if (typeof setImmediate !== 'undefined') {
    setImmediate(fn);
  } else {
    setTimeout(fn, 0);
  }
};
