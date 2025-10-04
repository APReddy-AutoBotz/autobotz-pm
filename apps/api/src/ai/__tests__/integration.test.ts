// Integration tests for AI endpoints
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createAIRoutes } from '../routes.js';
import { AIProviderFactory } from '../factory.js';

describe('AI Integration Tests', () => {
  let app: express.Application;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    
    // Mock Prisma
    const mockPrisma = {
      auditLog: {
        findMany: vi.fn().mockResolvedValue([])
      }
    };

    // Setup Express app
    app = express();
    app.use(express.json());
    
    // Mock auth middleware
    app.use((req: any, res, next) => {
      req.user = { id: 'user1', orgId: 'org1' };
      next();
    });
    
    app.use('/ai', createAIRoutes(mockPrisma as any));
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  describe('when AI is disabled', () => {
    beforeEach(() => {
      process.env.ENABLE_AI = '0';
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);
    });

    it('should return 501 for all AI endpoints', async () => {
      const endpoints = [
        '/ai/spec-to-tasks',
        '/ai/email-to-task', 
        '/ai/standup-synth',
        '/ai/status'
      ];

      for (const endpoint of endpoints) {
        const response = await request(app)
          .post(endpoint)
          .send({ test: 'data' });

        expect(response.status).toBe(501);
        expect(response.body.error.code).toBe('AI_NOT_ENABLED');
      }
    });
  });

  describe('when AI is enabled', () => {
    beforeEach(() => {
      process.env.ENABLE_AI = '1';
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(true);
    });

    it('should accept valid requests to spec-to-tasks', async () => {
      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .send({ specification: 'Implement user authentication' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should accept valid requests to email-to-task', async () => {
      const response = await request(app)
        .post('/ai/email-to-task')
        .send({ emailContent: 'Subject: Fix bug\nThis is urgent' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should accept valid requests to standup-synth', async () => {
      const response = await request(app)
        .post('/ai/standup-synth')
        .send({ days: 7 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should return AI status', async () => {
      vi.spyOn(AIProviderFactory, 'createConfigFromEnv').mockReturnValue({
        enabled: true,
        provider: 'mock',
        apiKey: undefined,
        model: undefined
      });

      const response = await request(app).get('/ai/status');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enabled).toBe(true);
    });
  });
});
