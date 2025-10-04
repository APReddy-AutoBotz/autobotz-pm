// Simple test for AI insights service without complex mocking
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AIInsightsService } from '../insights-service.js';
import { AIProviderFactory } from '../factory.js';
import { PrismaClient } from '@prisma/client';

// Simple mock for Prisma
const mockPrisma = {
  project: {
    findUnique: vi.fn()
  },
  task: {
    findMany: vi.fn()
  },
  board: {
    findMany: vi.fn()
  }
} as unknown as PrismaClient;

describe('AIInsightsService', () => {
  let insightsService: AIInsightsService;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock AI factory
    vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(true);
    vi.spyOn(AIProviderFactory, 'createConfigFromEnv').mockReturnValue({
      enabled: true,
      provider: 'mock',
      apiKey: 'test-key',
      model: 'test-model'
    });
    
    // Mock provider
    const mockProvider = {
      predictProjectTimeline: vi.fn().mockResolvedValue({
        estimatedCompletion: new Date(),
        confidence: 0.8,
        criticalPath: [],
        riskFactors: [],
        milestones: [],
        resourceAllocation: []
      }),
      assessProjectRisks: vi.fn().mockResolvedValue({
        overallRiskLevel: 'MEDIUM',
        risks: [],
        mitigationPlan: [],
        monitoringRecommendations: []
      }),
      prioritizeTasks: vi.fn().mockResolvedValue({
        prioritizedTasks: [],
        reasoning: 'Test',
        confidence: 0.8,
        recommendations: []
      }),
      analyzeProcessBottlenecks: vi.fn().mockResolvedValue({
        bottlenecks: [],
        optimizationSuggestions: [],
        processEfficiency: 0.8,
        improvementPotential: 0.2
      })
    };
    
    vi.spyOn(AIProviderFactory, 'createProvider').mockReturnValue(mockProvider);
    
    insightsService = new AIInsightsService(mockPrisma);
  });

  describe('Service Initialization', () => {
    it('should initialize correctly', () => {
      expect(insightsService).toBeDefined();
      expect(insightsService.isEnabled()).toBe(true);
    });

    it('should handle disabled AI', () => {
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);
      const disabledService = new AIInsightsService(mockPrisma);
      expect(disabledService.isEnabled()).toBe(false);
    });
  });

  describe('Project Insights', () => {
    beforeEach(() => {
      // Mock project data
      vi.mocked(mockPrisma.project.findUnique).mockResolvedValue({
        id: 'project-123',
        name: 'Test Project',
        description: 'Test description',
        orgId: 'org-123',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      vi.mocked(mockPrisma.task.findMany).mockResolvedValue([]);
      vi.mocked(mockPrisma.board.findMany).mockResolvedValue([]);
    });

    it('should generate project insights when AI is enabled', async () => {
      const insights = await insightsService.generateProjectInsights('project-123', 'org-123');

      expect(insights).toBeDefined();
      expect(insights.projectId).toBe('project-123');
      expect(insights.orgId).toBe('org-123');
      expect(insights.generatedAt).toBeInstanceOf(Date);
      expect(insights.timeline).toBeDefined();
      expect(insights.risks).toBeDefined();
      expect(insights.taskPrioritization).toBeDefined();
      expect(insights.performance).toBeDefined();
      expect(insights.recommendations).toBeDefined();
      expect(insights.confidence).toBeGreaterThan(0);
    });

    it('should throw error when AI is disabled', async () => {
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);
      const disabledService = new AIInsightsService(mockPrisma);
      
      await expect(disabledService.generateProjectInsights('project-123', 'org-123'))
        .rejects.toThrow('AI insights are not enabled');
    });

    it('should handle project not found', async () => {
      vi.mocked(mockPrisma.project.findUnique).mockResolvedValue(null);
      
      await expect(insightsService.generateProjectInsights('nonexistent', 'org-123'))
        .rejects.toThrow('Project not found');
    });
  });

  describe('Process Insights', () => {
    beforeEach(() => {
      vi.mocked(mockPrisma.task.findMany).mockResolvedValue([]);
    });

    it('should generate process insights when AI is enabled', async () => {
      const insights = await insightsService.generateProcessInsights('board-123', 'org-123');

      expect(insights).toBeDefined();
      expect(insights.boardId).toBe('board-123');
      expect(insights.orgId).toBe('org-123');
      expect(insights.generatedAt).toBeInstanceOf(Date);
      expect(insights.bottlenecks).toBeDefined();
      expect(insights.flowMetrics).toBeDefined();
      expect(insights.teamEfficiency).toBeDefined();
      expect(insights.optimizations).toBeDefined();
      expect(insights.confidence).toBeGreaterThan(0);
    });

    it('should throw error when AI is disabled', async () => {
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);
      const disabledService = new AIInsightsService(mockPrisma);
      
      await expect(disabledService.generateProcessInsights('board-123', 'org-123'))
        .rejects.toThrow('AI insights are not enabled');
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors', async () => {
      vi.mocked(mockPrisma.project.findUnique).mockRejectedValue(new Error('Database error'));
      
      await expect(insightsService.generateProjectInsights('project-123', 'org-123'))
        .rejects.toThrow('Database error');
    });
  });
});
