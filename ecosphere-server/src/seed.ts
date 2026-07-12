import { PrismaClient, Role, CategoryType, DataSource, UnlockRuleType, CarbonSourceType, ChallengeStatus } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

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
  const csrCategories = [];
  for (let i = 0; i < 10; i++) {
    csrCategories.push(
      await prisma.category.create({
        data: {
          name: faker.company.catchPhrase(),
          type: CategoryType.CSR_ACTIVITY,
        },
      })
    );
  }

  const challengeCategories = [];
  for (let i = 0; i < 10; i++) {
    challengeCategories.push(
      await prisma.category.create({
        data: {
          name: faker.commerce.department() + ' Challenge',
          type: CategoryType.CHALLENGE,
        },
      })
    );
  }

  const emissionFactorsData = [
    { name: 'Diesel Fuel (DEFRA 2024)', sourceActivity: 'Mobile Combustion', unit: 'litres', co2eFactor: 2.68 },
    { name: 'Petrol (DEFRA 2024)', sourceActivity: 'Mobile Combustion', unit: 'litres', co2eFactor: 2.31 },
    { name: 'Grid Electricity (DEFRA 2024)', sourceActivity: 'Purchased Electricity', unit: 'kWh', co2eFactor: 0.23 },
    { name: 'Steel Manufacturing (DEFRA 2024)', sourceActivity: 'Manufacturing', unit: 'tonnes', co2eFactor: 1.85 },
    { name: 'Paper (DEFRA 2024)', sourceActivity: 'Purchased Goods', unit: 'tonnes', co2eFactor: 0.95 },
    { name: 'Air Travel - Short Haul (DEFRA 2024)', sourceActivity: 'Business Travel', unit: 'passenger.km', co2eFactor: 0.15 },
    { name: 'Air Travel - Long Haul (DEFRA 2024)', sourceActivity: 'Business Travel', unit: 'passenger.km', co2eFactor: 0.19 },
    { name: 'Road Freight - HGV (DEFRA 2024)', sourceActivity: 'Upstream Transport', unit: 'tonne.km', co2eFactor: 0.11 },
    { name: 'Road Freight - Van (DEFRA 2024)', sourceActivity: 'Upstream Transport', unit: 'tonne.km', co2eFactor: 0.25 },
    { name: 'Natural Gas (DEFRA 2024)', sourceActivity: 'Stationary Combustion', unit: 'kWh', co2eFactor: 0.18 },
    { name: 'Water Supply (DEFRA 2024)', sourceActivity: 'Water Supply', unit: 'cubic metres', co2eFactor: 0.34 },
    { name: 'Water Treatment (DEFRA 2024)', sourceActivity: 'Water Treatment', unit: 'cubic metres', co2eFactor: 0.71 },
    { name: 'Waste - Landfill (DEFRA 2024)', sourceActivity: 'Waste Disposal', unit: 'tonnes', co2eFactor: 467.05 },
    { name: 'Waste - Recycling (DEFRA 2024)', sourceActivity: 'Waste Disposal', unit: 'tonnes', co2eFactor: 21.32 },
    { name: 'IT Equipment (DEFRA 2024)', sourceActivity: 'Capital Goods', unit: 'kg', co2eFactor: 25.10 },
  ];

  const emissionFactors = [];
  for (const factor of emissionFactorsData) {
    emissionFactors.push(
      await prisma.emissionFactor.create({
        data: {
          ...factor,
          source: DataSource.DEFRA,
          effectiveDate: new Date('2024-01-01'),
        },
      })
    );
  }

  // 2. Departments (2-level hierarchy: 1 Parent, 4 Children)
  console.log('Creating Departments...');
  const hq = await prisma.department.create({
    data: {
      name: 'Global Headquarters',
      code: 'HQ-001',
    },
  });

  const subDepartments = [];
  const deptNames = ['Engineering', 'Marketing', 'Operations', 'Human Resources'];
  for (let i = 0; i < 4; i++) {
    subDepartments.push(
      await prisma.department.create({
        data: {
          name: deptNames[i],
          code: `SUB-00${i + 1}`,
          parentDepartmentId: hq.id,
        },
      })
    );
  }

  const allDepartments = [hq, ...subDepartments];

  // 3. Users (30 employees distributed)
  console.log('Creating Users...');
  const users = [];
  const roles = [Role.Admin, Role.ESGManager, Role.DeptHead, Role.Employee];

  for (let i = 0; i < 30; i++) {
    const isHead = i < 5; // First 5 could be heads of the 5 departments
    const userRole = isHead ? Role.DeptHead : faker.helpers.arrayElement(roles);
    const assignedDept = allDepartments[i % allDepartments.length];
    
    const user = await prisma.user.create({
      data: {
        name: faker.person.fullName(),
        email: faker.internet.email().toLowerCase(),
        passwordHash: 'hashed_password_placeholder',
        role: userRole,
        departmentId: assignedDept.id,
      },
    });
    users.push(user);

    // Update department head if this user is a head
    if (isHead) {
      await prisma.department.update({
        where: { id: assignedDept.id },
        data: { headUserId: user.id },
      });
    }
  }

  // Update employee counts
  for (const dept of allDepartments) {
    const count = await prisma.user.count({ where: { departmentId: dept.id } });
    await prisma.department.update({
      where: { id: dept.id },
      data: { employeeCount: count },
    });
  }

  // 4. Goals, Policies, Challenges
  console.log('Creating Goals, Policies, Challenges...');
  for (const dept of allDepartments) {
    await prisma.environmentalGoal.create({
      data: {
        departmentId: dept.id,
        metric: 'Carbon Reduction (%)',
        targetValue: faker.number.float({ min: 10, max: 50, fractionDigits: 1 }),
        currentValue: faker.number.float({ min: 0, max: 20, fractionDigits: 1 }),
        deadline: faker.date.future(),
      },
    });
  }

  for (let i = 0; i < 3; i++) {
    await prisma.eSGPolicy.create({
      data: {
        title: faker.company.catchPhrase(),
        description: faker.lorem.paragraph(),
        category: faker.commerce.department(),
        version: `v1.${i}`,
        publishedAt: faker.date.recent(),
      },
    });
  }

  const challenges = [];
  for (let i = 0; i < 15; i++) {
    challenges.push(
      await prisma.challenge.create({
        data: {
          title: faker.lorem.words(3),
          categoryId: faker.helpers.arrayElement(challengeCategories).id,
          description: faker.lorem.sentence(),
          xp: faker.number.int({ min: 50, max: 500 }),
          difficulty: faker.helpers.arrayElement(['Easy', 'Medium', 'Hard']),
          deadline: faker.date.future(),
          status: ChallengeStatus.ACTIVE,
        },
      })
    );
  }

  // 5. Badges & Rewards
  console.log('Creating Badges & Rewards...');
  const badgesData = [
    { name: 'Eco Starter', description: 'Complete your first challenge', unlockRuleType: UnlockRuleType.CHALLENGE_COUNT, unlockRuleValue: 1, icon: '🌱' },
    { name: 'Carbon Ninja', description: 'Earn 1000 XP', unlockRuleType: UnlockRuleType.XP_THRESHOLD, unlockRuleValue: 1000, icon: '🥷' },
    { name: 'Recycling Hero', description: 'Participate in 5 recycling activities', unlockRuleType: UnlockRuleType.CUSTOM, unlockRuleValue: 5, icon: '♻️' },
    { name: 'Green Champion', description: 'Earn 5000 XP', unlockRuleType: UnlockRuleType.XP_THRESHOLD, unlockRuleValue: 5000, icon: '🏆' },
    { name: 'Community Leader', description: 'Complete 10 CSR activities', unlockRuleType: UnlockRuleType.CHALLENGE_COUNT, unlockRuleValue: 10, icon: '🤝' },
  ];
  for (const badge of badgesData) {
    await prisma.badge.create({ data: badge });
  }

  const rewardsData = [
    { name: 'Extra PTO Day', description: 'One extra paid day off', pointsRequired: 5000, stock: 10 },
    { name: '$50 Gift Card', description: 'Gift card for eco-friendly store', pointsRequired: 2000, stock: 50 },
    { name: 'Company Swag', description: 'Recycled cotton t-shirt', pointsRequired: 1000, stock: 100 },
    { name: 'Lunch with CEO', description: 'Exclusive lunch event', pointsRequired: 10000, stock: 2 },
    { name: 'Work from anywhere week', description: 'Work remotely for a week', pointsRequired: 7500, stock: 5 },
  ];
  for (const reward of rewardsData) {
    await prisma.reward.create({ data: reward });
  }

  // 6. Transactions & Participations
  console.log('Creating Transactions & Participations...');
  for (let i = 0; i < 20; i++) {
    const ef = faker.helpers.arrayElement(emissionFactors);
    const quantity = faker.number.float({ min: 10, max: 1000, fractionDigits: 2 });
    await prisma.carbonTransaction.create({
      data: {
        departmentId: faker.helpers.arrayElement(allDepartments).id,
        sourceType: faker.helpers.arrayElement([CarbonSourceType.EXPENSE, CarbonSourceType.FLEET, CarbonSourceType.PURCHASE]),
        emissionFactorId: ef.id,
        quantity: quantity,
        co2eCalculated: quantity * ef.co2eFactor,
        isAutoCalculated: true,
      },
    });
  }

  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
