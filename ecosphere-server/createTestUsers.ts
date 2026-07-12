import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Creating test users...');
  const passwordHash = await bcrypt.hash('password123', 10);
  
  await prisma.user.upsert({
    where: { email: 'admin@ecosphere.com' },
    update: { passwordHash, role: Role.Admin },
    create: {
      name: 'Admin User',
      email: 'admin@ecosphere.com',
      passwordHash,
      role: Role.Admin,
    }
  });

  await prisma.user.upsert({
    where: { email: 'employee@ecosphere.com' },
    update: { passwordHash, role: Role.Employee },
    create: {
      name: 'Employee User',
      email: 'employee@ecosphere.com',
      passwordHash,
      role: Role.Employee,
    }
  });

  console.log('✅ Test users successfully created or updated in DB!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
