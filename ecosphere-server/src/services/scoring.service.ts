import { PrismaClient } from '@prisma/client';
import { getIO } from '../sockets/socket';

const prisma = new PrismaClient();

export const calculateEnvironmentalScore = async (departmentId: string): Promise<any> => {
  // 1. Get Settings for weights
  const settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  }) || {
    environmentalWeight: 40.0,
    socialWeight: 30.0,
    governanceWeight: 30.0,
  };

  // 2. Fetch the department's active Environmental Goal
  const goal = await prisma.environmentalGoal.findFirst({
    where: {
      departmentId,
      status: 'ACTIVE',
    },
    orderBy: {
      deadline: 'desc',
    },
  });

  // Treat targetValue as the emission cap in kg CO2e. Default to 5000 if not found.
  const targetEmissions = goal ? goal.targetValue : 5000;

  // 3. Sum the department's total carbon emissions
  const transactions = await prisma.carbonTransaction.findMany({
    where: { departmentId },
    select: { co2eCalculated: true },
  });

  const totalEmissions = transactions.reduce((sum, tx) => sum + tx.co2eCalculated, 0);

  // Update goal currentValue with the actual total emissions
  if (goal) {
    await prisma.environmentalGoal.update({
      where: { id: goal.id },
      data: { currentValue: totalEmissions },
    });
  }

  // 4. Calculate environmental score (0-100)
  // Higher emissions = lower score
  let envScore = 100 * (1 - (totalEmissions / targetEmissions));
  envScore = Math.max(0, Math.min(100, Number(envScore.toFixed(1))));

  // 5. Get or initialize department scores
  const lastScore = await prisma.departmentScore.findFirst({
    where: { departmentId },
    orderBy: { calculatedAt: 'desc' },
  });

  const socialScore = lastScore ? lastScore.socialScore : 75.0; // Seed default if not calculated
  const governanceScore = lastScore ? lastScore.governanceScore : 80.0; // Seed default if not calculated

  // Compute weighted total score
  const totalScore = Number((
    (envScore * settings.environmentalWeight +
     socialScore * settings.socialWeight +
     governanceScore * settings.governanceWeight) / 100
  ).toFixed(1));

  // 6. Create new DepartmentScore record
  const newScore = await prisma.departmentScore.create({
    data: {
      departmentId,
      environmentalScore: envScore,
      socialScore,
      governanceScore,
      totalScore,
    },
    include: {
      department: true
    }
  });

  // 7. Emit WebSocket event to the department's room
  try {
    const io = getIO();
    io.to(departmentId).emit('score:updated', {
      departmentId,
      environmentalScore: envScore,
      socialScore,
      governanceScore,
      totalScore,
      calculatedAt: newScore.calculatedAt,
      departmentName: newScore.department.name,
    });
    console.log(`📢 Broadcasted score update to department ${departmentId}: Env ${envScore}, Total ${totalScore}`);
  } catch (error) {
    console.warn('⚠️ Socket not initialized yet; skipped broadcast.');
  }

  return newScore;
};

export const calculateSocialScore = async (departmentId: string): Promise<any> => {
  const settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  }) || {
    environmentalWeight: 40.0,
    socialWeight: 30.0,
    governanceWeight: 30.0,
  };

  const department = await prisma.department.findUnique({
    where: { id: departmentId }
  });
  const employeeCount = department?.employeeCount || 1; // avoid division by zero

  const allParticipations = await prisma.employeeParticipation.findMany({
    where: { employee: { departmentId } }
  });

  const uniqueParticipants = new Set(allParticipations.map(p => p.employeeId)).size;
  const participationRate = Math.min(1.0, uniqueParticipants / employeeCount); // 0.0 to 1.0

  const approvedParticipations = allParticipations.filter(p => p.approvalStatus === 'APPROVED').length;
  const totalParticipations = allParticipations.length;
  const approvalRate = totalParticipations > 0 ? approvedParticipations / totalParticipations : 0.0;

  // Calculate socialScore: 60% weight to participation rate, 40% to approval rate
  const socialScore = Number(((participationRate * 60) + (approvalRate * 40)).toFixed(1));

  const lastScore = await prisma.departmentScore.findFirst({
    where: { departmentId },
    orderBy: { calculatedAt: 'desc' },
  });

  const environmentalScore = lastScore ? lastScore.environmentalScore : 75.0;
  const governanceScore = lastScore ? lastScore.governanceScore : 80.0;

  const totalScore = Number((
    (environmentalScore * settings.environmentalWeight +
     socialScore * settings.socialWeight +
     governanceScore * settings.governanceWeight) / 100
  ).toFixed(1));

  const newScore = await prisma.departmentScore.create({
    data: {
      departmentId,
      environmentalScore,
      socialScore,
      governanceScore,
      totalScore,
    },
    include: {
      department: true
    }
  });

  try {
    const io = getIO();
    io.to(departmentId).emit('score:updated', {
      departmentId,
      environmentalScore,
      socialScore,
      governanceScore,
      totalScore,
      calculatedAt: newScore.calculatedAt,
      departmentName: newScore.department.name,
    });
  } catch (error) {
    console.warn('⚠️ Socket not initialized yet; skipped broadcast.');
  }

  return newScore;
};

export const calculateGovernanceScore = async (departmentId: string): Promise<any> => {
  const settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  }) || {
    environmentalWeight: 40.0,
    socialWeight: 30.0,
    governanceWeight: 30.0,
  };

  const department = await prisma.department.findUnique({
    where: { id: departmentId }
  });
  const employeeCount = department?.employeeCount || 1;

  // 1. Policy Acknowledgement Rate
  // Number of unique employees who acknowledged at least one policy? 
  // Let's do total unique acknowledgements per active policy.
  const activePolicies = await prisma.eSGPolicy.count({ where: { status: 'ACTIVE' } });
  let acknowledgementRate = 1.0;
  
  if (activePolicies > 0) {
    const totalPossibleAcks = employeeCount * activePolicies;
    const acks = await prisma.policyAcknowledgement.count({
      where: { employee: { departmentId }, policy: { status: 'ACTIVE' } }
    });
    acknowledgementRate = Math.min(1.0, acks / totalPossibleAcks);
  }

  // 2. Overdue Issue Ratio
  // We need all issues assigned to users in this department
  const issues = await prisma.complianceIssue.findMany({
    where: { owner: { departmentId } }
  });
  
  let overdueRatio = 0.0;
  if (issues.length > 0) {
    const overdueCount = issues.filter(i => i.isOverdue || (i.status === 'ACTIVE' && i.dueDate < new Date())).length;
    overdueRatio = Math.min(1.0, overdueCount / issues.length);
  }

  // Calculate governanceScore (50% ack rate, 50% issue completion)
  const governanceScore = Number(((acknowledgementRate * 50) + ((1 - overdueRatio) * 50)).toFixed(1));

  const lastScore = await prisma.departmentScore.findFirst({
    where: { departmentId },
    orderBy: { calculatedAt: 'desc' },
  });

  const environmentalScore = lastScore ? lastScore.environmentalScore : 75.0;
  const socialScore = lastScore ? lastScore.socialScore : 75.0;

  const totalScore = Number((
    (environmentalScore * settings.environmentalWeight +
     socialScore * settings.socialWeight +
     governanceScore * settings.governanceWeight) / 100
  ).toFixed(1));

  const newScore = await prisma.departmentScore.create({
    data: {
      departmentId,
      environmentalScore,
      socialScore,
      governanceScore,
      totalScore,
    },
    include: {
      department: true
    }
  });

  try {
    const io = getIO();
    io.to(departmentId).emit('score:updated', {
      departmentId,
      environmentalScore,
      socialScore,
      governanceScore,
      totalScore,
      calculatedAt: newScore.calculatedAt,
      departmentName: newScore.department.name,
    });
  } catch (error) {
    console.warn('⚠️ Socket not initialized yet; skipped broadcast.');
  }

  return newScore;
};

export const calculateOrgScore = async (): Promise<any> => {
  const settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  }) || {
    environmentalWeight: 40.0,
    socialWeight: 30.0,
    governanceWeight: 30.0,
  };

  const departments = await prisma.department.findMany({
    where: { status: 'ACTIVE' },
    include: {
      scores: {
        orderBy: { calculatedAt: 'desc' },
        take: 1,
      },
    },
  });

  if (departments.length === 0) {
    return {
      environmentalScore: 75.0,
      socialScore: 75.0,
      governanceScore: 80.0,
      totalScore: 77.0,
      weights: {
        environmental: settings.environmentalWeight,
        social: settings.socialWeight,
        governance: settings.governanceWeight,
      },
    };
  }

  let totalE = 0;
  let totalS = 0;
  let totalG = 0;

  departments.forEach((dept) => {
    const lastScore = dept.scores[0];
    totalE += lastScore ? lastScore.environmentalScore : 75.0;
    totalS += lastScore ? lastScore.socialScore : 75.0;
    totalG += lastScore ? lastScore.governanceScore : 80.0;
  });

  const avgE = Number((totalE / departments.length).toFixed(1));
  const avgS = Number((totalS / departments.length).toFixed(1));
  const avgG = Number((totalG / departments.length).toFixed(1));

  const totalOrgScore = Number((
    (avgE * settings.environmentalWeight +
     avgS * settings.socialWeight +
     avgG * settings.governanceWeight) / 100
  ).toFixed(1));

  return {
    environmentalScore: avgE,
    socialScore: avgS,
    governanceScore: avgG,
    totalScore: totalOrgScore,
    weights: {
      environmental: settings.environmentalWeight,
      social: settings.socialWeight,
      governance: settings.governanceWeight,
    },
  };
};
