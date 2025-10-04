// Tests for AI insights routes
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAIInsightsRoutes } from '../insights-routes.js';
import { AIProviderFactory } from '../factory.js';

// Mock Prisma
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

describe('AI Insights Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    vi.clearAllMocks();
    
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    app.use((req, res, next) => {
      req.user = {
        userId: 'user-123',
        orgId: 'org-123',
        email: 'test@example.com',
        role: 'MEMBER'
      };
      next();
    });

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

    // Setup routes
    const insightsRoutes = createAIInsightsRoutes(mockPrisma);
    app.use('/ai/insights', insightsRoutes);
  });

  describe('Service Status', () => {
    it('should return AI insights status', async () => {
      const response = await request(app)
        .get('/ai/insights/status')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.enabled).toBe(true);
      expect(response.body.data.features).toBeDefined();
    });
  });

  describe('AI Disabled Scenarios', () => {
    it('should return 501 when AI is disabled', async () => {
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);
      
      const response = await request(app)
        .get('/ai/insights/project/project-123')
        .expect(501);

      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });
  });

  describe('Project Insights', () => {
    beforeEach(() => {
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

    it('should return project insights', async () => {
      const response = await request(app)
        .get('/ai/insights/project/project-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.projectId).toBe('project-123');
    });
  });

  describe('Process Insights', () => {
    beforeEach(() => {
      vi.mocked(mockPrisma.task.findMany).mockResolvedValue([]);
    });

    it('should return process insights', async () => {
      const response = await request(app)
        .get('/ai/insights/process/board-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.boardId).toBe('board-123');
    });
  });

  describe('Timeline Analysis', () => {
    beforeEach(() => {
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

    it('should return timeline analysis', async () => {
      const response = await request(app)
        .post('/ai/insights/timeline-analysis')
        .send({ projectId: 'project-123' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.timeline).toBeDefined();
    });

    it('should validate request data', async () => {
      const response = await request(app)
        .post('/ai/insights/timeline-analysis')
        .send({ projectId: '' })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors', async () => {
      vi.mocked(mockPrisma.project.findUnique).mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/ai/insights/project/project-123')
        .expect(500);

      expect(response.body.error.code).toBe('INSIGHTS_SERVICE_ERROR');
    });
  });
});
