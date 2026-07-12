import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { calculateGovernanceScore } from '../services/scoring.service';

const prisma = new PrismaClient();

// ----------------------
// ESG Policies
// ----------------------

export const getPolicies = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
    next(error);
  }
};

export const createPolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, category, version } = req.body;
    const policy = await prisma.eSGPolicy.create({
      data: { title, description, category, version, publishedAt: new Date() }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    next(error);
  }
};

export const updatePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, description, category, version } = req.body;
    const policy = await prisma.eSGPolicy.update({
      where: { id },
      data: { title, description, category, version }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    next(error);
  }
};

export const deletePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const policy = await prisma.eSGPolicy.update({
      where: { id },
      data: { status: 'ARCHIVED' }
    });
    res.json({ success: true, data: policy });
  } catch (error: any) {
    next(error);
  }
};

export const acknowledgePolicy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.userId;

    const existing = await prisma.policyAcknowledgement.findFirst({
      where: { policyId: id, employeeId: userId }
    });

    if (existing) {
      res.status(400).json({ success: false, error: 'Policy already acknowledged' });
      return;
    }

    const ack = await prisma.policyAcknowledgement.create({
      data: {
        policyId: id,
        employeeId: userId,
        acknowledgedAt: new Date()
      }
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: ack });
  } catch (error: any) {
    next(error);
  }
};

// ----------------------
// Audits
// ----------------------

export const getAudits = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
    next(error);
  }
};

export const createAudit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, scope, dateRange } = req.body;
    const auditorId = req.user!.userId;
    const audit = await prisma.audit.create({
      data: { title, scope, auditorId, dateRange },
      include: { auditor: { select: { id: true, name: true } }, issues: true }
    });
    res.json({ success: true, data: audit });
  } catch (error: any) {
    next(error);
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

export const getComplianceIssues = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
    next(error);
  }
};

export const createComplianceIssue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    const user = await prisma.user.findUnique({ where: { id: data.ownerId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: issue });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: error.issues });
      return;
    }
    next(error);
  }
};

export const updateComplianceIssueStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    const issue = await prisma.complianceIssue.update({
      where: { id },
      data: { status }
    });

    const user = await prisma.user.findUnique({ where: { id: issue.ownerId } });
    if (user?.departmentId) {
      await calculateGovernanceScore(user.departmentId);
    }

    res.json({ success: true, data: issue });
  } catch (error: any) {
    next(error);
  }
};
