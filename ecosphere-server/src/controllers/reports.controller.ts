import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { successResponse } from '../utils/responseFormat';
import { env } from '../config/env';

const prisma = new PrismaClient();

export const getDepartmentNarrative = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const departmentId = req.params.departmentId as string;
    const forceRefresh = req.query.refresh === 'true';

    // 1. Check Cache (Valid for 24 hours)
    if (!forceRefresh) {
      const cache = await prisma.aINarrativeCache.findUnique({
        where: { departmentId },
      });

      if (cache) {
        const hoursSince = (Date.now() - cache.updatedAt.getTime()) / (1000 * 60 * 60);
        if (hoursSince < 24) {
          res.status(200).json(successResponse({
            narrative: cache.narrative,
            generatedAt: cache.updatedAt,
            cached: true,
          }));
          return;
        }
      }
    }

    // 2. Fetch Raw Data for Prompt (Last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [dept, transactions, participations, issues, score] = await Promise.all([
      prisma.department.findUnique({ where: { id: departmentId } }),
      prisma.carbonTransaction.findMany({
        where: { departmentId, createdAt: { gte: thirtyDaysAgo } }
      }),
      prisma.employeeParticipation.findMany({
        where: { employee: { departmentId }, createdAt: { gte: thirtyDaysAgo } }
      }),
      prisma.complianceIssue.findMany({
        where: { owner: { departmentId }, createdAt: { gte: thirtyDaysAgo } }
      }),
      prisma.departmentScore.findFirst({
        where: { departmentId },
        orderBy: { calculatedAt: 'desc' }
      })
    ]);

    if (!dept) {
      res.status(404).json({ success: false, error: 'Department not found' });
      return;
    }

    const totalEmissions = transactions.reduce((acc, t) => acc + t.co2eCalculated, 0);
    const totalCSRPoints = participations.reduce((acc, p) => acc + p.pointsEarned, 0);
    const criticalIssues = issues.filter(i => i.severity === 'CRITICAL' || i.severity === 'HIGH').length;

    const keyMetrics = {
      department: dept.name,
      totalEmissions30d: totalEmissions.toFixed(2),
      csrPointsEarned30d: totalCSRPoints,
      criticalHighIssues30d: criticalIssues,
      currentTotalScore: Number(score?.totalScore || 0).toFixed(1),
      envScore: Number(score?.environmentalScore || 0).toFixed(1),
      socialScore: Number(score?.socialScore || 0).toFixed(1),
      govScore: Number(score?.governanceScore || 0).toFixed(1),
    };

    // 3. Fallback narrative if API fails or no key
    const fallbackNarrative = `${dept.name} has maintained an overall ESG score of ${keyMetrics.currentTotalScore}%. Over the last 30 days, the department generated ${keyMetrics.totalEmissions30d} kg CO2e and earned ${keyMetrics.csrPointsEarned30d} CSR points. There have been ${keyMetrics.criticalHighIssues30d} high-severity compliance issues flagged. We recommend continuous monitoring to improve these metrics.`;

    const apiKey = process.env.GEMINI_API_KEY || '';

    if (!apiKey) {
      const saved = await prisma.aINarrativeCache.upsert({
        where: { departmentId },
        update: { narrative: fallbackNarrative },
        create: { departmentId, narrative: fallbackNarrative }
      });
      res.status(200).json(successResponse({ narrative: fallbackNarrative, generatedAt: saved.updatedAt, cached: false, fallback: true }));
      return;
    }

    const prompt = `You are a corporate sustainability analyst. Write a concise, professional 150-200 word ESG summary for the department "${dept.name}" based on their last 30 days of data.
Data:
- Total Emissions: ${keyMetrics.totalEmissions30d} kg CO2e
- CSR Participations Points: ${keyMetrics.csrPointsEarned30d}
- High/Critical Compliance Issues: ${keyMetrics.criticalHighIssues30d}
- Current ESG Scores: Total ${keyMetrics.currentTotalScore}%, E=${keyMetrics.envScore}%, S=${keyMetrics.socialScore}%, G=${keyMetrics.govScore}%

Instructions:
1. Write in a formal, corporate ESG report style.
2. Highlight one positive trend (if any).
3. Highlight one risk area (if any).
4. Provide one recommendation.
5. Do not use greetings or meta-text, just the summary paragraph.`;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const aiData = await response.json();
      const generatedNarrative = aiData.candidates[0].content.parts[0].text.trim();

      const saved = await prisma.aINarrativeCache.upsert({
        where: { departmentId },
        update: { narrative: generatedNarrative },
        create: { departmentId, narrative: generatedNarrative }
      });

      res.status(200).json(successResponse({
        narrative: generatedNarrative,
        generatedAt: saved.updatedAt,
        cached: false
      }));
    } catch (err) {
      console.error('LLM Generation Failed. API Key used:', apiKey ? apiKey.substring(0, 5) + '...' : 'NONE');
      console.error('Error details:', err);
      // Fallback
      const saved = await prisma.aINarrativeCache.upsert({
        where: { departmentId },
        update: { narrative: fallbackNarrative },
        create: { departmentId, narrative: fallbackNarrative }
      });
      res.status(200).json(successResponse({
        narrative: fallbackNarrative,
        generatedAt: saved.updatedAt,
        cached: false,
        fallback: true
      }));
    }
  } catch (error) {
    next(error);
  }
};
