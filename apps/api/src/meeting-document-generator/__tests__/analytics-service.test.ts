import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DocumentGenerationAnalyticsService } from '../analytics-service';
import { PrismaClient } from '@prisma/client';

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    documentGenerationMetrics: {
      findMany: vi.fn()
    },
    confidenceScoreTracking: {
      findMany: vi.fn()
    },
    usagePatternMetrics: {
      findMany: vi.fn()
    },
    $disconnect: vi.fn()
  }))
}));

describe('DocumentGenerationAnalyticsService', () => {
  let service: DocumentGenerationAnalyticsService;
  let mockPrisma: any;

  beforeEach(() => {
    service = new DocumentGenerationAnalyticsService();
    mockPrisma = (service as any).prisma;
  });

  afterEach(async () => {
    await service.close();
  });

  describe('getGenerationTimeAnalytics', () => {
    it('should return empty metrics when no data exists', async () => {
      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue([]);

      const result = await service.getGenerationTimeAnalytics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.average).toBe(0);
      expect(result.median).toBe(0);
      expect(result.trend).toBe('stable');
    });

    it('should calculate generation time metrics correctly', async () => {
      const mockMetrics = [
        {
          totalDuration: 100000,
          documentType: 'BRD',
          ingestDuration: 10000,
          segmentDuration: 15000,
          extractDuration: 25000,
          draftDuration: 30000,
          polishDuration: 15000,
          renderDuration: 5000
        },
        {
          totalDuration: 120000,
          documentType: 'PRD',
          ingestDuration: 12000,
          segmentDuration: 18000,
          extractDuration: 30000,
          draftDuration: 35000,
          polishDuration: 20000,
          renderDuration: 5000
        }
      ];

      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue(mockMetrics);

      const result = await service.getGenerationTimeAnalytics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.average).toBe(110000);
      expect(result.byDocumentType['BRD']).toBe(100000);
      expect(result.byDocumentType['PRD']).toBe(120000);
      expect(result.byStage.ingest).toBe(11000);
    });
  });

  describe('getQualityMetrics', () => {
    it('should return empty quality metrics when no data exists', async () => {
      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue([]);
      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue([]);

      const result = await service.getQualityMetrics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.avgConfidenceScore).toBe(0);
      expect(result.avgRequirementCount).toBe(0);
    });

    it('should calculate quality metrics correctly', async () => {
      const mockMetrics = [
        {
          avgConfidenceScore: 0.85,
          requirementCount: 25,
          citationCount: 20
        },
        {
          avgConfidenceScore: 0.75,
          requirementCount: 30,
          citationCount: 25
        }
      ];

      const mockConfidenceScores = [
        { confidenceScore: 0.9, wasManuallyEdited: false },
        { confidenceScore: 0.8, wasManuallyEdited: false },
        { confidenceScore: 0.6, wasManuallyEdited: true },
        { confidenceScore: 0.4, wasManuallyEdited: true }
      ];

      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue(mockMetrics);
      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue(mockConfidenceScores);

      const result = await service.getQualityMetrics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.avgConfidenceScore).toBe(0.8);
      expect(result.avgRequirementCount).toBe(27.5);
      expect(result.manualCorrectionRate).toBe(50);
    });
  });

  describe('getConfidenceScoreAnalytics', () => {
    it('should return empty confidence metrics when no data exists', async () => {
      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue([]);

      const result = await service.getConfidenceScoreAnalytics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.overall.average).toBe(0);
      expect(result.lowConfidenceRequirements).toHaveLength(0);
    });

    it('should calculate confidence analytics correctly', async () => {
      const mockScores = [
        {
          documentId: 'doc-1',
          requirementId: 'req-1',
          requirementType: 'user_story',
          confidenceScore: 0.9
        },
        {
          documentId: 'doc-1',
          requirementId: 'req-2',
          requirementType: 'business_rule',
          confidenceScore: 0.7
        },
        {
          documentId: 'doc-2',
          requirementId: 'req-3',
          requirementType: 'user_story',
          confidenceScore: 0.4
        }
      ];

      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue(mockScores);

      const result = await service.getConfidenceScoreAnalytics('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.overall.average).toBeCloseTo(0.667, 2);
      expect(result.byRequirementType['user_story'].count).toBe(2);
      expect(result.lowConfidenceRequirements).toHaveLength(1);
      expect(result.lowConfidenceRequirements[0].score).toBe(0.4);
    });
  });

  describe('getUsagePatternInsights', () => {
    it('should return empty usage insights when no data exists', async () => {
      mockPrisma.usagePatternMetrics.findMany.mockResolvedValue([]);

      const result = await service.getUsagePatternInsights('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.totalDocuments).toBe(0);
      expect(result.recommendations).toHaveLength(0);
    });

    it('should calculate usage insights correctly', async () => {
      const mockPatterns = [
        {
          documentType: 'BRD',
          inputFormat: 'audio',
          generationTime: 100000,
          timeOfDay: 9,
          dayOfWeek: 1,
          userSatisfaction: 4
        },
        {
          documentType: 'PRD',
          inputFormat: 'text',
          generationTime: 80000,
          timeOfDay: 14,
          dayOfWeek: 3,
          userSatisfaction: 5
        },
        {
          documentType: 'BRD',
          inputFormat: 'audio',
          generationTime: 110000,
          timeOfDay: 9,
          dayOfWeek: 1,
          userSatisfaction: 4
        }
      ];

      mockPrisma.usagePatternMetrics.findMany.mockResolvedValue(mockPatterns);

      const result = await service.getUsagePatternInsights('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.totalDocuments).toBe(3);
      expect(result.documentsByType['BRD']).toBe(2);
      expect(result.documentsByType['PRD']).toBe(1);
      expect(result.avgUserSatisfaction).toBeCloseTo(4.33, 2);
      expect(result.mostEffectiveInputFormat).toBe('text');
      expect(result.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('getOptimizationRecommendations', () => {
    it('should generate recommendations based on metrics', async () => {
      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue([
        {
          totalDuration: 200000,
          avgConfidenceScore: 0.6,
          requirementCount: 20,
          citationCount: 15
        }
      ]);

      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue([
        { confidenceScore: 0.6, wasManuallyEdited: true },
        { confidenceScore: 0.5, wasManuallyEdited: true },
        { confidenceScore: 0.7, wasManuallyEdited: false }
      ]);

      mockPrisma.usagePatternMetrics.findMany.mockResolvedValue([
        {
          documentType: 'BRD',
          inputFormat: 'audio',
          generationTime: 200000,
          timeOfDay: 9,
          dayOfWeek: 1
        }
      ]);

      const result = await service.getOptimizationRecommendations('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.length).toBeGreaterThan(0);
      expect(result.some(r => r.category === 'input')).toBe(true);
      expect(result.some(r => r.priority === 'high')).toBe(true);
    });
  });

  describe('getAnalyticsOverview', () => {
    it('should return complete analytics overview', async () => {
      mockPrisma.documentGenerationMetrics.findMany.mockResolvedValue([
        {
          totalDuration: 150000,
          documentType: 'BRD',
          avgConfidenceScore: 0.8,
          requirementCount: 25,
          citationCount: 20,
          ingestDuration: 15000,
          segmentDuration: 20000,
          extractDuration: 35000,
          draftDuration: 45000,
          polishDuration: 25000,
          renderDuration: 10000
        }
      ]);

      mockPrisma.confidenceScoreTracking.findMany.mockResolvedValue([
        {
          documentId: 'doc-1',
          requirementId: 'req-1',
          requirementType: 'user_story',
          confidenceScore: 0.8,
          wasManuallyEdited: false
        }
      ]);

      mockPrisma.usagePatternMetrics.findMany.mockResolvedValue([
        {
          documentType: 'BRD',
          inputFormat: 'audio',
          generationTime: 150000,
          timeOfDay: 9,
          dayOfWeek: 1,
          userSatisfaction: 4
        }
      ]);

      const result = await service.getAnalyticsOverview('org-1', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(result.generationTime).toBeDefined();
      expect(result.quality).toBeDefined();
      expect(result.confidence).toBeDefined();
      expect(result.usage).toBeDefined();
      expect(result.team).toBeDefined();
      expect(result.recommendations).toBeDefined();
    });
  });
});
