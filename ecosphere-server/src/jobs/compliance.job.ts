import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';
import { Request, Response } from 'express';
import { getIO } from '../sockets/socket';
import { calculateGovernanceScore } from '../services/scoring.service';

const prisma = new PrismaClient();

export const runComplianceCheck = async () => {
  console.log('⏳ Running compliance check for overdue issues...');
  
  try {
    const now = new Date();
    
    // Find all issues that are not overdue, active, and past their due date
    const overdueIssues = await prisma.complianceIssue.findMany({
      where: {
        status: 'ACTIVE',
        isOverdue: false,
        dueDate: { lt: now }
      },
      include: {
        owner: true
      }
    });

    if (overdueIssues.length === 0) {
      console.log('✅ No new overdue compliance issues found.');
      return;
    }

    console.log(`⚠️ Found ${overdueIssues.length} overdue issues. Updating...`);

    const io = getIO();
    const departmentIdsToUpdate = new Set<string>();

    for (const issue of overdueIssues) {
      // 1. Mark as overdue
      await prisma.complianceIssue.update({
        where: { id: issue.id },
        data: { isOverdue: true }
      });

      // 2. Create notification for owner
      await prisma.notification.create({
        data: {
          userId: issue.ownerId,
          type: 'COMPLIANCE_OVERDUE',
          message: `Your compliance issue assigned for Audit is now OVERDUE.`
        }
      });

      // 3. Emit real-time event
      try {
        io.to(issue.ownerId).emit('compliance:overdue', { issueId: issue.id });
      } catch (e) {
        console.warn('Socket emit failed (owner might be offline).');
      }

      // Track department for score recalculation
      if (issue.owner.departmentId) {
        departmentIdsToUpdate.add(issue.owner.departmentId);
      }
    }

    // 4. Recalculate Governance Score for affected departments
    for (const depId of departmentIdsToUpdate) {
      await calculateGovernanceScore(depId);
    }

    console.log('✅ Compliance check complete.');
  } catch (error) {
    console.error('❌ Error in compliance check job:', error);
  }
};

// Start the cron job (Runs every hour)
export const startComplianceCron = () => {
  cron.schedule('0 * * * *', runComplianceCheck);
  console.log('🕒 Compliance cron job scheduled (hourly).');
};

// Manual trigger for Hackathon Demo
export const triggerCron = async (req: Request, res: Response) => {
  try {
    await runComplianceCheck();
    res.json({ success: true, message: 'Compliance check triggered successfully.' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};
