// Tests for AI routes
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createAIRoutes } from '../routes.js';
import { PrismaClient } from '@prisma/client';
import { AIProviderFactory } from '../factory.js';

// Mock dependencies
vi.mock('../factory.js');
vi.mock('../service.js');
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { id: 'user1', orgId: 'org1' };
    next();
  },
  requireOrgAccess: (req: any, res: any, next: any) => next()
}));

describe('AI Routes', () => {
  let app: express.Application;
  let mockPrisma: any;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    
    // Mock Prisma
    mockPrisma = {
      auditLog: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: '1',
            action: 'CREATE',
            entityType: 'Task',
            entityId: 'task1',
            changes: null,
            userId: 'user1',
            orgId: 'org1',
            createdAt: new Date()
          }
        ])
      }
    };

    // Setup Express app
    app = express();
    app.use(express.json());
    app.use('/ai', createAIRoutes(mockPrisma as PrismaClient));
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  describe('AI disabled scenarios', () => {
    beforeEach(() => {
      vi.mocked(AIProviderFactory.isAIEnabled).mockReturnValue(false);
    });

    it('should return 501 for spec-to-tasks when AI is disabled', async () => {
      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .send({ specification: 'test spec' });

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
      expect(response.body.error.message).toBe('AI features are not enabled on this server');
    });

    it('should return 501 for email-to-task when AI is disabled', async () => {
      const response = await request(app)
        .post('/ai/email-to-task')
        .send({ emailContent: 'test email' });

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });

    it('should return 501 for standup-synth when AI is disabled', async () => {
      const response = await request(app)
        .post('/ai/standup-synth')
        .send({ days: 7 });

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });

    it('should return 501 for status when AI is disabled', async () => {
      const response = await request(app).get('/ai/status');

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });
  });

  describe('AI enabled scenarios', () => {
    beforeEach(() => {
      vi.mocked(AIProviderFactory.isAIEnabled).mockReturnValue(true);
      
      // Mock AI service
      const mockAIService = {
        convertSpecToTasks: vi.fn().mockResolvedValue({
          data: [{ title: 'Test task', confidence: 0.8 }],
          confidence: 0.8,
          editable: true,
          suggestions: ['Review task']
        }),
        convertEmailToTask: vi.fn().mockResolvedValue({
          data: { title: 'Email task', confidence: 0.75 },
          confidence: 0.75,
          editable: true,
          suggestions: ['Verify details']
        }),
        generateStandupSynthesis: vi.fn().mockResolvedValue({
          data: {
            summary: 'Test summary',
            keyActivities: ['CREATE (1 times)'],
            blockers: [],
            upcomingTasks: ['CREATE Task (task1)']
          },
          confidence: 0.85,
          editable: true,
          suggestions: ['Review summary']
        })
      };

      vi.doMock('../service.js', () => ({
        AIService: vi.fn().mockImplementation(() => mockAIService)
      }));
    });

    describe('POST /ai/spec-to-tasks', () => {
      it('should convert specification to tasks', async () => {
        const response = await request(app)
          .post('/ai/spec-to-tasks')
          .send({ specification: 'Implement user authentication' });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.data).toHaveLength(1);
        expect(response.body.data.data[0].title).toBe('Test task');
      });

      it('should validate specification input', async () => {
        const response = await request(app)
          .post('/ai/spec-to-tasks')
          .send({ specification: '' });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should require specification field', async () => {
        const response = await request(app)
          .post('/ai/spec-to-tasks')
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should reject specification that is too long', async () => {
        const longSpec = 'A'.repeat(10001);
        const response = await request(app)
          .post('/ai/spec-to-tasks')
          .send({ specification: longSpec });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('POST /ai/email-to-task', () => {
      it('should convert email to task', async () => {
        const response = await request(app)
          .post('/ai/email-to-task')
          .send({ emailContent: 'Subject: Fix bug\nThis is urgent' });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.data.title).toBe('Email task');
      });

      it('should validate email content input', async () => {
        const response = await request(app)
          .post('/ai/email-to-task')
          .send({ emailContent: '' });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should reject email content that is too long', async () => {
        const longEmail = 'A'.repeat(50001);
        const response = await request(app)
          .post('/ai/email-to-task')
          .send({ emailContent: longEmail });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('POST /ai/standup-synth', () => {
      it('should generate standup synthesis', async () => {
        const response = await request(app)
          .post('/ai/standup-synth')
          .send({ days: 7 });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.data.summary).toBe('Test summary');
        expect(response.body.metadata.activitiesAnalyzed).toBe(1);
        expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
          where: {
            orgId: 'org1',
            createdAt: {
              gte: expect.any(Date),
              lte: expect.any(Date)
            }
          },
          orderBy: { createdAt: 'desc' },
          take: 100
        });
      });

      it('should use default values for optional parameters', async () => {
        const response = await request(app)
          .post('/ai/standup-synth')
          .send({});

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      it('should validate days parameter', async () => {
        const response = await request(app)
          .post('/ai/standup-synth')
          .send({ days: 0 });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should limit days to maximum of 30', async () => {
        const response = await request(app)
          .post('/ai/standup-synth')
          .send({ days: 31 });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should filter out weekends when requested', async () => {
        await request(app)
          .post('/ai/standup-synth')
          .send({ days: 7, includeWeekends: false });

        expect(mockPrisma.auditLog.findMany).toHaveBeenCalled();
      });
    });

    describe('GET /ai/status', () => {
      it('should return AI status', async () => {
        vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
          enabled: true,
          provider: 'mock',
          apiKey: 'test-key',
          model: 'gpt-3.5-turbo'
        });

        const response = await request(app).get('/ai/status');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toMatchObject({
          enabled: true,
          provider: 'mock',
          hasApiKey: true,
          model: 'gpt-3.5-turbo'
        });
      });

      it('should not expose API key in response', async () => {
        vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
          enabled: true,
          provider: 'openai',
          apiKey: 'secret-key',
          model: 'gpt-4'
        });

        const response = await request(app).get('/ai/status');

        expect(response.body.data.hasApiKey).toBe(true);
        expect(response.body.data.apiKey).toBeUndefined();
      });
    });
  });

  describe('Error handling', () => {
    beforeEach(() => {
      vi.mocked(AIProviderFactory.isAIEnabled).mockReturnValue(true);
    });

    it('should handle service errors gracefully', async () => {
      const mockAIService = {
        convertSpecToTasks: vi.fn().mockRejectedValue(new Error('Service error'))
      };

      vi.doMock('../service.js', () => ({
        AIService: vi.fn().mockImplementation(() => mockAIService)
      }));

      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .send({ specification: 'test' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('AI_SERVICE_ERROR');
    });

    it('should include request ID in error responses', async () => {
      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .set('x-request-id', 'test-request-123')
        .send({ specification: '' });

      expect(response.body.error.requestId).toBe('test-request-123');
    });
  });
});
