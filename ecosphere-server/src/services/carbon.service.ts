import { PrismaClient, CarbonSourceType, CarbonTransaction } from '@prisma/client';
import { calculateEnvironmentalScore } from './scoring.service';
import { getIO } from '../sockets/socket';

const prisma = new PrismaClient();

interface CreateTransactionInput {
  departmentId: string;
  sourceType: CarbonSourceType;
  sourceRefId?: string;
  emissionFactorId: string;
  quantity: number;
}

export const detectAnomaly = async (
  departmentId: string,
  sourceType: CarbonSourceType,
  currentCo2e: number
): Promise<boolean> => {
  // Fetch last 20 transactions of same sourceType for this department
  const historical = await prisma.carbonTransaction.findMany({
    where: {
      departmentId,
      sourceType,
    },
    take: 20,
    orderBy: { createdAt: 'desc' },
    select: { co2eCalculated: true },
  });

  // Need at least 5 sample transactions to perform statistical anomaly detection
  if (historical.length < 5) {
    return false;
  }

  const values = historical.map(tx => tx.co2eCalculated);
  const count = values.length;
  const mean = values.reduce((sum, v) => sum + v, 0) / count;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / count;
  const stdDev = Math.sqrt(variance);

  // Z-Score Division by Zero Guard
  if (stdDev === 0) {
    return false;
  }

  // Calculate Z-Score
  const zScore = Math.abs(currentCo2e - mean) / stdDev;

  // |z| > 2.0 implies an anomaly (outside ~95% confidence interval)
  return zScore > 2.0;
};

export const createCarbonTransaction = async (
  input: CreateTransactionInput
): Promise<CarbonTransaction> => {
  // 1. Fetch emission factor
  const factor = await prisma.emissionFactor.findUnique({
    where: { id: input.emissionFactorId },
  });

  if (!factor) {
    throw new Error('Emission factor not found');
  }

  // 2. Fetch settings
  const settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  }) || { autoEmissionCalculation: true };

  // 3. Calculate CO2e
  let co2eCalculated = 0;
  let isAutoCalculated = false;

  if (settings.autoEmissionCalculation) {
    co2eCalculated = input.quantity * factor.co2eFactor;
    isAutoCalculated = true;
  } else {
    // If autoEmissionCalculation is off, default calculated to zero or handle manually
    co2eCalculated = input.quantity * factor.co2eFactor;
  }

  // 4. Run Anomaly Detection
  const isAnomaly = await detectAnomaly(input.departmentId, input.sourceType, co2eCalculated);

  // 5. Save transaction
  const transaction = await prisma.carbonTransaction.create({
    data: {
      departmentId: input.departmentId,
      sourceType: input.sourceType,
      sourceRefId: input.sourceRefId || null,
      emissionFactorId: input.emissionFactorId,
      quantity: input.quantity,
      co2eCalculated,
      isAutoCalculated,
      isAnomaly,
    },
    include: {
      emissionFactor: true,
      department: true,
    },
  });

  // 6. Trigger Scoring service recalculation (async/cascade)
  // Scoring calculates envScore and emits 'score:updated'
  await calculateEnvironmentalScore(input.departmentId);

  // 7. Emit 'anomaly:detected' event if true
  if (isAnomaly) {
    try {
      const io = getIO();
      io.to(input.departmentId).emit('anomaly:detected', {
        id: transaction.id,
        departmentId: transaction.departmentId,
        departmentName: transaction.department.name,
        sourceType: transaction.sourceType,
        co2eCalculated: transaction.co2eCalculated,
        quantity: transaction.quantity,
        unit: transaction.emissionFactor.unit,
        createdAt: transaction.createdAt,
      });
      console.log(`⚠️ Anomaly detected & broadcasted for transaction: ${transaction.id}`);
    } catch (error) {
      console.warn('⚠️ Socket not initialized yet; skipped anomaly broadcast.');
    }
  }

  return transaction;
};
