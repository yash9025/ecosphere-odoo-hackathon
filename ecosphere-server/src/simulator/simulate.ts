/**
 * In production this endpoint would receive data from real fleet telematics devices 
 * (e.g. GPS/fuel sensors) or smart building meters via the same webhook contract — 
 * this script stands in for that hardware layer for demo purposes.
 */
import { PrismaClient } from '@prisma/client';
import axios from 'axios';

const prisma = new PrismaClient();
const WEBHOOK_URL = process.env.API_URL 
  ? `${process.env.API_URL}/api/webhooks/sensor-feed` 
  : 'http://localhost:3000/api/webhooks/sensor-feed';

// Generate a random integer between min and max (inclusive)
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const simulateTick = async (departments: { id: string; name: string }[]) => {
  if (departments.length === 0) return;

  const dept = departments[randomInt(0, departments.length - 1)];
  const sourceTypes = ['FLEET', 'MANUFACTURING', 'EXPENSE', 'PURCHASE'] as const;
  const sourceType = sourceTypes[randomInt(0, sourceTypes.length - 1)];
  
  let quantity = 0;
  let unit = '';
  
  switch (sourceType) {
    case 'FLEET':
      quantity = randomInt(5, 40); // liters of fuel
      unit = 'liters';
      break;
    case 'MANUFACTURING':
      quantity = randomInt(50, 500); // kWh of electricity
      unit = 'kWh';
      break;
    case 'EXPENSE':
      quantity = randomInt(100, 1000); // USD
      unit = 'USD';
      break;
    case 'PURCHASE':
      quantity = randomInt(10, 100); // units or kg
      unit = 'kg';
      break;
  }

  const payload = {
    departmentId: dept.id,
    sourceType,
    deviceId: `SENSOR-${randomInt(1000, 9999)}`,
    quantity,
    unit,
    timestamp: new Date().toISOString()
  };

  try {
    console.log(`📡 [Simulator] Emitting ${sourceType} event for ${dept.name} (${quantity} ${unit})...`);
    await axios.post(WEBHOOK_URL, payload, {
      timeout: 5000,
    });
    console.log(`✅ [Simulator] Event accepted.`);
  } catch (error: any) {
    console.error(`❌ [Simulator] Webhook unreachable: ${error.message}. Retrying in next tick...`);
  }

  // Schedule next tick between 3 and 8 seconds
  const nextInterval = randomInt(3000, 8000);
  setTimeout(() => simulateTick(departments), nextInterval);
};

async function main() {
  console.log('🚀 Starting EcoSphere Real-Time Data Simulator...');
  
  try {
    const departments = await prisma.department.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true }
    });

    if (departments.length === 0) {
      console.warn('⚠️ No active departments found in DB. Simulator will have no data to send.');
    }

    console.log(`Loaded ${departments.length} departments. Commencing event loop...`);
    
    // Kick off the loop
    const firstInterval = randomInt(3000, 8000);
    setTimeout(() => simulateTick(departments), firstInterval);

  } catch (error) {
    console.error('Fatal error starting simulator:', error);
    process.exit(1);
  }
}

main();
