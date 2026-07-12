import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { calculateGovernanceScore } from '../services/scoring.service';

const prisma = new PrismaClient();

// ----------------------
// ESG Policies
// ----------------------

export const getPolicies = async (req: Request, res: Response) => {
  try {
    const policies = await prisma.eSGPolicy.findMany({
      where: { status: 'ACTIVE' },
      include: {
        acknowledgements: {
          include: { employee: { select: { id: true, name: true, email: true } } }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: policies });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const createPolicy = async (req: Request, res: Response) => {
  try {
    const { title, description, category, version } = req.body;
    const policy = await prisma.eSGPolicy.create({
      data: { title, description, category, version, publishedAt: new Date() }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const updatePolicy = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, category, version } = req.body;
    const policy = await prisma.eSGPolicy.update({
      where: { id },
      data: { title, description, category, version }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const deletePolicy = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const policy = await prisma.eSGPolicy.update({
      where: { id },
      data: { status: 'ARCHIVED' }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const acknowledgePolicy = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const existing = await prisma.policyAcknowledgement.findFirst({
      where: { policyId: id, employeeId: userId }
    });

    if (existing) {
      return res.status(400).json({ success: false, error: 'Policy already acknowledged' });
    }

    const ack = await prisma.policyAcknowledgement.create({
      data: {
        policyId: id,
        employeeId: userId,
        acknowledgedAt: new Date()
      }
    });

    // Recalculate score for user's department
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: ack });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// ----------------------
// Audits
// ----------------------

export const getAudits = async (req: Request, res: Response) => {
  try {
    const audits = await prisma.audit.findMany({
      where: { status: 'ACTIVE' },
      include: {
        auditor: { select: { id: true, name: true, email: true } },
        issues: { include: { owner: { select: { name: true, email: true, departmentId: true } } } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: audits });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const createAudit = async (req: Request, res: Response) => {
  try {
    const { title, scope, dateRange } = req.body;
    const auditorId = req.user!.userId; // Always use the logged-in user
    const audit = await prisma.audit.create({
      data: { title, scope, auditorId, dateRange },
      include: { auditor: { select: { id: true, name: true } }, issues: true }
    });
    res.json({ success: true, data: audit });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// ----------------------
// Compliance Issues
// ----------------------

const issueSchema = z.object({
  auditId: z.string().uuid(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  description: z.string().min(1),
  ownerId: z.string().uuid({ message: "ownerId is required and must be a valid UUID" }),
  dueDate: z.string().datetime({ message: "dueDate is required and must be a valid ISO datetime string" })
});

export const getComplianceIssues = async (req: Request, res: Response) => {
  try {
    const issues = await prisma.complianceIssue.findMany({
      include: {
        audit: { select: { title: true } },
        owner: { select: { name: true, email: true, departmentId: true } }
      },
      orderBy: { dueDate: 'asc' }
    });
    res.json({ success: true, data: issues });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const createComplianceIssue = async (req: Request, res: Response) => {
  try {
    const data = issueSchema.parse(req.body);

    const issue = await prisma.complianceIssue.create({
      data: {
        auditId: data.auditId,
        severity: data.severity,
        description: data.description,
        ownerId: data.ownerId,
        dueDate: new Date(data.dueDate),
      }
    });

    // Recalculate score for owner's department
    const user = await prisma.user.findUnique({ where: { id: data.ownerId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: issue });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: error.errors });
    }
    res.status(500).json({ success: false, error: error.message });
  }
};

export const updateComplianceIssueStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // e.g. 'ARCHIVED' or 'INACTIVE' to close it

    const issue = await prisma.complianceIssue.update({
      where: { id },
      data: { status }
    });

    // Recalculate score for owner's department
    const user = await prisma.user.findUnique({ where: { id: issue.ownerId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: issue });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};
