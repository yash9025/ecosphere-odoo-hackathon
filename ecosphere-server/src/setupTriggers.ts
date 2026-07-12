import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Registering PostgreSQL functions and triggers for scoring updates...');

  const sql1 = `
    CREATE OR REPLACE FUNCTION notify_department_score_update()
    RETURNS trigger AS $$
    DECLARE
      payload TEXT;
    BEGIN
      payload := json_build_object(
        'id', NEW.id,
        'departmentId', NEW."departmentId",
        'environmentalScore', NEW."environmentalScore",
        'socialScore', NEW."socialScore",
        'governanceScore', NEW."governanceScore",
        'totalScore', NEW."totalScore",
        'calculatedAt', NEW."calculatedAt"
      )::text;
      PERFORM pg_notify('department_score_channel', payload);
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `;

  const sql2 = `DROP TRIGGER IF EXISTS department_score_update_trigger ON "DepartmentScore";`;

  const sql3 = `
    CREATE TRIGGER department_score_update_trigger
    AFTER INSERT OR UPDATE ON "DepartmentScore"
    FOR EACH ROW EXECUTE FUNCTION notify_department_score_update();
  `;

  await prisma.$executeRawUnsafe(sql1);
  await prisma.$executeRawUnsafe(sql2);
  await prisma.$executeRawUnsafe(sql3);
  console.log('✅ PostgreSQL functions and triggers successfully registered!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
