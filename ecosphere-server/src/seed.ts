import { PrismaClient, Role, CategoryType, DataSource, UnlockRuleType, CarbonSourceType, ChallengeStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting realistic database seeding...');
  console.log('DATABASE_URL:', process.env.DATABASE_URL);

  console.log('Cleaning up existing database records...');
  await prisma.notification.deleteMany({});
  await prisma.policyAcknowledgement.deleteMany({});
  await prisma.complianceIssue.deleteMany({});
  await prisma.audit.deleteMany({});
  await prisma.eSGPolicy.deleteMany({});
  await prisma.employeeParticipation.deleteMany({});
  await prisma.cSRActivity.deleteMany({});
  await prisma.challengeParticipation.deleteMany({});
  await prisma.challenge.deleteMany({});
  await prisma.employeeBadge.deleteMany({});
  await prisma.badge.deleteMany({});
  await prisma.rewardRedemption.deleteMany({});
  await prisma.reward.deleteMany({});
  await prisma.departmentScore.deleteMany({});
  await prisma.environmentalGoal.deleteMany({});
  await prisma.carbonTransaction.deleteMany({});
  await prisma.productESGProfile.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.department.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.emissionFactor.deleteMany({});

  // 0. Default Settings
  console.log('Creating default Settings...');
  await prisma.settings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      autoEmissionCalculation: true,
      evidenceRequired: true,
      badgeAutoAward: true,
      environmentalWeight: 40.0,
      socialWeight: 30.0,
      governanceWeight: 30.0,
    },
  });

  // 1. Categories & EmissionFactors
  console.log('Creating Categories and Emission Factors...');
  const csrCategory = await prisma.category.create({
    data: { name: 'Community Outreach', type: CategoryType.CSR_ACTIVITY }
  });
  
  const challengeCategory = await prisma.category.create({
    data: { name: 'Energy Reduction Challenge', type: CategoryType.CHALLENGE }
  });

  const emissionFactorsData = [
    { name: 'Diesel (average biofuel blend) - DEFRA 2025', sourceActivity: 'Mobile Combustion', unit: 'litres', co2eFactor: 2.57082 }, 
    { name: 'Natural Gas (Gross CV) - DEFRA 2025', sourceActivity: 'Stationary Combustion', unit: 'kWh', co2eFactor: 0.18296 }, 
    { name: 'UK Grid Electricity - DEFRA 2025', sourceActivity: 'Purchased Electricity', unit: 'kWh', co2eFactor: 0.20707 }, 
    { name: 'Primary Steel Sheet - DEFRA 2025', sourceActivity: 'Manufacturing', unit: 'tonnes', co2eFactor: 2351.0 }, 
    { name: 'Air Travel - Long Haul - DEFRA 2025', sourceActivity: 'Business Travel', unit: 'passenger.km', co2eFactor: 0.14615 },
    { name: 'Road Freight - Average HGV - DEFRA 2025', sourceActivity: 'Upstream Transport', unit: 'tonne.km', co2eFactor: 0.1066 },
  ];

  const emissionFactors = [];
  for (const factor of emissionFactorsData) {
    emissionFactors.push(
      await prisma.emissionFactor.create({
        data: {
          ...factor,
          source: DataSource.DEFRA,
          effectiveDate: new Date('2025-01-01'),
        },
      })
    );
  }

  // 2. Departments
  console.log('Creating Departments...');
  const hq = await prisma.department.create({
    data: { name: 'Global Headquarters', code: 'HQ-001' },
  });

  const engineering = await prisma.department.create({
    data: { name: 'Manufacturing & Engineering', code: 'ENG-001', parentDepartmentId: hq.id },
  });

  const logistics = await prisma.department.create({
    data: { name: 'Global Logistics', code: 'LOG-001', parentDepartmentId: hq.id },
  });

  // 3. Users (Include Test users)
  console.log('Creating Users...');
  const passwordHash = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@ecosphere.com',
      passwordHash,
      role: Role.Admin,
      departmentId: hq.id,
    },
  });

  const employee = await prisma.user.create({
    data: {
      name: 'Employee User',
      email: 'employee@ecosphere.com',
      passwordHash,
      role: Role.Employee,
      departmentId: engineering.id,
    },
  });

  const deptHead = await prisma.user.create({
    data: {
      name: 'Sarah Connor',
      email: 'head@ecosphere.com',
      passwordHash,
      role: Role.DeptHead,
      departmentId: engineering.id,
    },
  });

  // Set head of department
  await prisma.department.update({
    where: { id: engineering.id },
    data: { headUserId: deptHead.id, employeeCount: 150 },
  });

  await prisma.department.update({
    where: { id: hq.id },
    data: { headUserId: admin.id, employeeCount: 50 },
  });

  // 4. Goals (Realistic Target)
  console.log('Creating Realistic Goals...');
  const engGoal = await prisma.environmentalGoal.create({
    data: {
      departmentId: engineering.id,
      metric: 'Total Carbon Emissions (kg CO2e)',
      targetValue: 100000, // 100,000 kg budget
      currentValue: 0,
      deadline: new Date('2026-12-31'),
    },
  });

  const logGoal = await prisma.environmentalGoal.create({
    data: {
      departmentId: logistics.id,
      metric: 'Total Carbon Emissions (kg CO2e)',
      targetValue: 150000, // 150,000 kg budget
      currentValue: 0,
      deadline: new Date('2026-12-31'),
    },
  });

  const hqGoal = await prisma.environmentalGoal.create({
    data: {
      departmentId: hq.id,
      metric: 'Total Carbon Emissions (kg CO2e)',
      targetValue: 50000, // 50,000 kg budget
      currentValue: 0,
      deadline: new Date('2026-12-31'),
    },
  });

  // 5. Realistic Transactions
  console.log('Creating Transactions...');
  // Let's create transactions for Engineering that sum up to ~ 35,000 kg
  const dieselFactor = emissionFactors.find(f => f.name.includes('Diesel'));
  const elecFactor = emissionFactors.find(f => f.name.includes('Electricity'));
  const steelFactor = emissionFactors.find(f => f.name.includes('Steel'));

  const transactions = [];
  
  // Historical data over the last 30 days
  for (let i = 0; i < 40; i++) {
    const daysAgo = 30 - i * 0.7; // Spread over 30 days
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    // Mix of Electricity and Steel
    const isSteel = i % 3 === 0;
    const factor = isSteel ? steelFactor : elecFactor;
    const quantity = isSteel ? (Math.random() * 500 + 100) : (Math.random() * 5000 + 2000); // Steel tonnes vs Electricity kWh
    
    // Calculate CO2e
    const co2e = quantity * factor!.co2eFactor;

    transactions.push({
      departmentId: engineering.id,
      sourceType: isSteel ? CarbonSourceType.MANUFACTURING : CarbonSourceType.PURCHASE,
      sourceRefId: `INV-${1000 + i}`,
      emissionFactorId: factor!.id,
      quantity: Number(quantity.toFixed(2)),
      co2eCalculated: Number(co2e.toFixed(2)),
      isAutoCalculated: true,
      isAnomaly: false,
      createdAt: date,
      updatedAt: date
    });
  }

  // Add one obvious anomaly for the dashboard
  const anomalyDate = new Date();
  anomalyDate.setDate(anomalyDate.getDate() - 1);
  transactions.push({
    departmentId: engineering.id,
    sourceType: CarbonSourceType.MANUFACTURING,
    sourceRefId: `ERR-INV-9999`,
    emissionFactorId: steelFactor!.id,
    quantity: 5000, // Massive spike
    co2eCalculated: 5000 * steelFactor!.co2eFactor,
    isAutoCalculated: true,
    isAnomaly: true,
    createdAt: anomalyDate,
    updatedAt: anomalyDate
  });

  await prisma.carbonTransaction.createMany({
    data: transactions
  });

  const hqTransactions = [];
  const flightFactor = emissionFactors.find(f => f.name.includes('Air Travel'));
  for (let i = 0; i < 20; i++) {
    const daysAgo = 30 - i * 1.5;
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    const isFlight = i % 2 === 0;
    const factor = isFlight ? flightFactor : elecFactor;
    const quantity = isFlight ? (Math.random() * 10000 + 2000) : (Math.random() * 2000 + 500); // km vs kWh
    
    const co2e = quantity * factor!.co2eFactor;

    hqTransactions.push({
      departmentId: hq.id,
      sourceType: isFlight ? CarbonSourceType.EXPENSE : CarbonSourceType.PURCHASE,
      sourceRefId: `HQ-EXP-${100 + i}`,
      emissionFactorId: factor!.id,
      quantity: Number(quantity.toFixed(2)),
      co2eCalculated: Number(co2e.toFixed(2)),
      isAutoCalculated: true,
      isAnomaly: false,
      createdAt: date,
      updatedAt: date
    });
  }

  await prisma.carbonTransaction.createMany({
    data: hqTransactions
  });

  // Sum total emissions for Engineering and update goal
  const engEmissions = transactions.reduce((sum, t) => sum + t.co2eCalculated, 0);
  await prisma.environmentalGoal.update({
    where: { id: engGoal.id },
    data: { currentValue: engEmissions },
  });

  // Create an initial Score record for Engineering
  const envScore = Math.max(0, Math.min(100, 100 * (1 - (engEmissions / engGoal.targetValue))));
  await prisma.departmentScore.create({
    data: {
      departmentId: engineering.id,
      environmentalScore: Number(envScore.toFixed(1)),
      socialScore: 75.0,
      governanceScore: 80.0,
      totalScore: Number(((envScore * 40 + 75 * 30 + 80 * 30) / 100).toFixed(1))
    }
  });

  const hqEmissions = hqTransactions.reduce((sum, t) => sum + t.co2eCalculated, 0);
  await prisma.environmentalGoal.update({
    where: { id: hqGoal.id },
    data: { currentValue: hqEmissions },
  });

  const hqEnvScore = Math.max(0, Math.min(100, 100 * (1 - (hqEmissions / hqGoal.targetValue))));
  await prisma.departmentScore.create({
    data: {
      departmentId: hq.id,
      environmentalScore: Number(hqEnvScore.toFixed(1)),
      socialScore: 90.0,
      governanceScore: 85.0,
      totalScore: Number(((hqEnvScore * 40 + 90 * 30 + 85 * 30) / 100).toFixed(1))
    }
  });


  // 6. CSR Activities
  console.log('Creating CSR Activities...');
  await prisma.cSRActivity.createMany({
    data: [
      {
        title: 'Local Park Clean-up',
        categoryId: csrCategory.id,
        description: 'Join us this weekend to clean up the city park. We will provide gloves and trash bags. Every little bit helps the environment!',
        date: new Date('2026-08-15'),
        departmentId: hq.id,
        xp: 50
      },
      {
        title: 'Tree Planting Drive',
        categoryId: csrCategory.id,
        description: 'A weekend-long tree planting event in collaboration with the local forestry department.',
        date: new Date('2026-09-10'),
        departmentId: engineering.id,
        xp: 150
      },
      {
        title: 'Recycling Workshop Webinar',
        categoryId: csrCategory.id,
        description: 'Attend our 1-hour webinar on advanced recycling techniques at home and in the office.',
        date: new Date('2026-07-20'),
        departmentId: hq.id,
        xp: 20
      }
    ]
  });

  console.log('Creating Governance Data...');
  const policy1 = await prisma.eSGPolicy.create({
    data: {
      title: 'Global Anti-Bribery and Corruption Policy',
      description: 'Establishes a zero-tolerance approach to bribery and corruption.',
      category: 'Ethics & Compliance',
      version: '1.0',
      publishedAt: new Date('2024-01-15')
    }
  });

  const policy2 = await prisma.eSGPolicy.create({
    data: {
      title: 'Supplier Code of Conduct',
      description: 'Minimum requirements for our suppliers regarding human rights, labor, and environmental impact.',
      category: 'Supply Chain',
      version: '2.1',
      publishedAt: new Date('2024-03-01')
    }
  });

  const policy3 = await prisma.eSGPolicy.create({
    data: {
      title: 'Diversity, Equity, and Inclusion Framework',
      description: 'Guidelines to foster an inclusive workplace, ensuring equal opportunities and pay equity for all employees.',
      category: 'Social Governance',
      version: '1.5',
      publishedAt: new Date('2024-05-20')
    }
  });

  const policy4 = await prisma.eSGPolicy.create({
    data: {
      title: 'Data Privacy and Protection Standard',
      description: 'Strict protocols for handling client and employee data in compliance with GDPR and CCPA.',
      category: 'Information Security',
      version: '3.0',
      publishedAt: new Date('2024-06-10')
    }
  });

  // Acknowledge policies
  await prisma.policyAcknowledgement.create({
    data: { policyId: policy1.id, employeeId: employee.id, acknowledgedAt: new Date() }
  });
  await prisma.policyAcknowledgement.create({
    data: { policyId: policy2.id, employeeId: deptHead.id, acknowledgedAt: new Date() }
  });

  const audit1 = await prisma.audit.create({
    data: {
      title: 'Annual ISO 14001 Environmental Audit',
      scope: 'North America Headquarters',
      auditorId: admin.id,
      dateRange: 'Q4 2024'
    }
  });

  const audit2 = await prisma.audit.create({
    data: {
      title: 'Global Supply Chain Labor Audit',
      scope: 'Tier 1 Suppliers (Asia Pacific)',
      auditorId: admin.id,
      dateRange: 'Q1 2025'
    }
  });

  // Issues for Audit 1
  await prisma.complianceIssue.create({
    data: {
      auditId: audit1.id,
      severity: 'CRITICAL',
      description: 'Fix the HVAC sensor leak in building A',
      ownerId: deptHead.id,
      dueDate: new Date(Date.now() - 86400000 * 5), // 5 days ago
      isOverdue: true
    }
  });

  await prisma.complianceIssue.create({
    data: {
      auditId: audit1.id,
      severity: 'LOW',
      description: 'Update recycling bin signage in cafeteria',
      ownerId: employee.id,
      dueDate: new Date(Date.now() + 86400000 * 14), // 14 days from now
      isOverdue: false
    }
  });

  // Issues for Audit 2
  await prisma.complianceIssue.create({
    data: {
      auditId: audit2.id,
      severity: 'HIGH',
      description: 'Supplier X failed working hour compliance check',
      ownerId: deptHead.id,
      dueDate: new Date(Date.now() + 86400000 * 2), // 2 days from now
      isOverdue: false
    }
  });

  await prisma.complianceIssue.create({
    data: {
      auditId: audit2.id,
      severity: 'MEDIUM',
      description: 'Review updated supplier code of conduct with top 10 vendors',
      ownerId: employee.id,
      dueDate: new Date(Date.now() + 86400000 * 3), // 3 days from now
      isOverdue: false
    }
  });

  // 8. Gamification Seeding (Badges, Rewards, Challenges)
  console.log('Creating Badges...');
  await prisma.badge.createMany({
    data: [
      {
        name: 'Green Pioneer',
        description: 'Earned by reaching 100 XP',
        unlockRuleType: UnlockRuleType.XP_THRESHOLD,
        unlockRuleValue: 100,
        icon: 'Leaf'
      },
      {
        name: 'Eco Champion',
        description: 'Earned by reaching 500 XP',
        unlockRuleType: UnlockRuleType.XP_THRESHOLD,
        unlockRuleValue: 500,
        icon: 'Sparkles'
      },
      {
        name: 'Carbon Buster',
        description: 'Completed 3 sustainability challenges',
        unlockRuleType: UnlockRuleType.CHALLENGE_COUNT,
        unlockRuleValue: 3,
        icon: 'Zap'
      },
      {
        name: 'Policy Guardian',
        description: 'Acknowledged all core ESG policies',
        unlockRuleType: UnlockRuleType.CUSTOM,
        unlockRuleValue: 0,
        icon: 'CheckCircle2'
      }
    ]
  });

  console.log('Creating Rewards...');
  await prisma.reward.createMany({
    data: [
      {
        name: 'Eco Coffee Mug',
        description: 'Reusable double-walled bamboo travel mug.',
        pointsRequired: 50,
        stock: 12
      },
      {
        name: 'Organic Cotton Tote Bag',
        description: 'Sturdy shopper tote printed with eco-friendly ink.',
        pointsRequired: 30,
        stock: 25
      },
      {
        name: 'Solar Power Bank',
        description: '10,000mAh solar charging backup power bank.',
        pointsRequired: 200,
        stock: 4
      },
      {
        name: 'Tree Planting Certificate',
        description: 'We will plant a mature native tree in your name.',
        pointsRequired: 100,
        stock: 100
      }
    ]
  });

  console.log('Creating Challenges...');
  await prisma.challenge.createMany({
    data: [
      {
        title: 'Zero Paper Week',
        categoryId: challengeCategory.id,
        description: 'Use digital alternatives for all documentation, slides, and notes for 7 days straight.',
        xp: 50,
        difficulty: 'Medium',
        evidenceRequired: false,
        status: ChallengeStatus.ACTIVE
      },
      {
        title: 'Carpool or Bike to Work',
        categoryId: challengeCategory.id,
        description: 'Reduce your commute carbon footprint by carpooling or biking at least 3 times this week.',
        xp: 100,
        difficulty: 'Hard',
        evidenceRequired: true,
        status: ChallengeStatus.ACTIVE
      },
      {
        title: 'Standby Power Audit',
        categoryId: challengeCategory.id,
        description: 'Identify and unplug vampire energy sources at your desk/facility before leaving for the weekend.',
        xp: 30,
        difficulty: 'Easy',
        evidenceRequired: false,
        status: ChallengeStatus.ACTIVE
      },
      {
        title: 'Facility Solar Proposal',
        categoryId: challengeCategory.id,
        description: 'Draft a layout recommendation for active solar arrays in the facility parking lot.',
        xp: 200,
        difficulty: 'Hard',
        evidenceRequired: true,
        status: ChallengeStatus.DRAFT
      }
    ]
  });

  console.log('Adding Challenge & CSR Participations...');
  const challenges = await prisma.challenge.findMany();
  
  await prisma.challengeParticipation.createMany({
    data: [
      { employeeId: employee.id, challengeId: challenges[0].id, progress: 100, proofUrl: 'https://example.com/proof1', approvalStatus: 'APPROVED' },
      { employeeId: employee.id, challengeId: challenges[1].id, progress: 100, proofUrl: 'https://example.com/proof2', approvalStatus: 'APPROVED' },
      { employeeId: deptHead.id, challengeId: challenges[0].id, progress: 100, proofUrl: 'https://example.com/proof3', approvalStatus: 'APPROVED' },
      { employeeId: deptHead.id, challengeId: challenges[2].id, progress: 100, proofUrl: 'https://example.com/proof4', approvalStatus: 'APPROVED' }
    ]
  });

  const csrActivity = await prisma.cSRActivity.create({
    data: {
      title: 'Local Park Cleanup',
      categoryId: csrCategory.id,
      description: 'Saturday morning cleanup of the river park.',
      date: new Date(Date.now() - 86400000 * 7),
      departmentId: engineering.id,
      xp: 200
    }
  });

  await prisma.employeeParticipation.createMany({
    data: [
      { employeeId: employee.id, activityId: csrActivity.id, approvalStatus: 'APPROVED', completionDate: new Date() },
      { employeeId: deptHead.id, activityId: csrActivity.id, approvalStatus: 'APPROVED', completionDate: new Date() },
      { employeeId: admin.id, activityId: csrActivity.id, approvalStatus: 'PENDING' }
    ]
  });

  console.log('Updating User XP and assigning badges...');
  await prisma.user.update({
    where: { id: employee.id },
    data: { xp: 1250, points: 500 }
  });

  await prisma.user.update({
    where: { id: deptHead.id },
    data: { xp: 3400, points: 1200 }
  });

  await prisma.user.update({
    where: { id: admin.id },
    data: { xp: 800, points: 200 }
  });

  const badges = await prisma.badge.findMany();
  await prisma.employeeBadge.createMany({
    data: [
      { employeeId: employee.id, badgeId: badges[0].id },
      { employeeId: employee.id, badgeId: badges[1].id },
      { employeeId: deptHead.id, badgeId: badges[0].id },
      { employeeId: deptHead.id, badgeId: badges[1].id },
      { employeeId: deptHead.id, badgeId: badges[2].id }
    ]
  });

  console.log('Creating Department Scores for Dashboard Trends...');
  const scores = [];
  for (let i = 0; i < 6; i++) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    scores.push({
      departmentId: engineering.id,
      environmentalScore: 60 + Math.random() * 20,
      socialScore: 50 + Math.random() * 30,
      governanceScore: 70 + Math.random() * 20,
      totalScore: 65 + Math.random() * 15,
      calculatedAt: date
    });
    scores.push({
      departmentId: hq.id,
      environmentalScore: 80 + Math.random() * 10,
      socialScore: 85 + Math.random() * 10,
      governanceScore: 90 + Math.random() * 10,
      totalScore: 85 + Math.random() * 10,
      calculatedAt: date
    });
  }
  
  await prisma.departmentScore.createMany({
    data: scores
  });

  console.log('✅ Realistic Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
