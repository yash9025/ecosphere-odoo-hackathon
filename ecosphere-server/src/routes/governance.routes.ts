import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getPolicies,
  createPolicy,
  updatePolicy,
  deletePolicy,
  acknowledgePolicy,
  getAudits,
  createAudit,
  getComplianceIssues,
  createComplianceIssue,
  updateComplianceIssueStatus
} from '../controllers/governance.controller';
import { triggerCron } from '../jobs/compliance.job'; // we will create this next

const router = Router();

// Policies
router.get('/policies', authenticate, getPolicies);
router.post('/policies', authenticate, requireRole(['Admin', 'ESGManager']), createPolicy);
router.put('/policies/:id', authenticate, requireRole(['Admin', 'ESGManager']), updatePolicy);
router.delete('/policies/:id', authenticate, requireRole(['Admin', 'ESGManager']), deletePolicy);
router.post('/policies/:id/acknowledge', authenticate, acknowledgePolicy);

// Audits
router.get('/audits', authenticate, requireRole(['Admin', 'ESGManager']), getAudits);
router.post('/audits', authenticate, requireRole(['Admin', 'ESGManager']), createAudit);

// Compliance Issues
router.get('/compliance-issues', authenticate, getComplianceIssues);
router.post('/compliance-issues', authenticate, requireRole(['Admin', 'ESGManager', 'DeptHead']), createComplianceIssue);
router.put('/compliance-issues/:id/status', authenticate, updateComplianceIssueStatus);

// Manual trigger for cron (hackathon demo feature)
router.post('/trigger-cron', authenticate, requireRole(['Admin', 'ESGManager']), triggerCron);

export default router;
