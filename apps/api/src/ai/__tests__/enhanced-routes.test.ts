// Tests for enhanced AI routes with document intelligence
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAIRoutes } from '../routes.js';
import { AIProviderFactory } from '../factory.js';

// Mock Prisma
const mockPrisma = {
  auditLog: {
    findMany: vi.fn()
  }
} as unknown as PrismaClient;

// Mock user for authentication
const mockUser = {
  id: 'user-123',
  orgId: 'org-123',
  email: 'test@example.com',
  role: 'MEMBER'
};

describe('Enhanced AI Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    app.use((req, res, next) => {
      req.user = mockUser;
      next();
    });

    // Mock AI enabled
    vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(true);
    vi.spyOn(AIProviderFactory, 'createConfigFromEnv').mockReturnValue({
      enabled: true,
      provider: 'mock',
      apiKey: 'test-key',
      model: 'test-model'
    });

    app.use('/ai', createAIRoutes(mockPrisma));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /ai/document-generate', () => {
    it('should generate document from transcript data', async () => {
      const transcriptData = {
        stakeholders: [
          { name: 'John Doe', role: 'PM', department: 'Product', keyContributions: ['Requirements'] }
        ],
        requirements: [
          { id: 'REQ-001', description: 'User auth', priority: 'HIGH', category: 'functional', stakeholder: 'John Doe' }
        ],
        decisions: [],
        actionItems: [],
        keyTopics: ['authentication'],
        meetingType: 'requirements',
        confidence: 0.8
      };

      const response = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData,
          documentType: 'BRD',
          templateStructure: {}
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.title).toContain('Business Requirements Document');
      expect(response.body.data.confidence).toBe(0.85);
      expect(response.body.data.editable).toBe(true);
      expect(response.body.data.suggestions).toHaveLength(4);
    });

    it('should validate request data', async () => {
      const response = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData: 'invalid',
          documentType: 'INVALID'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 501 when AI is disabled', async () => {
      vi.spyOn(AIProviderFactory, 'isAIEnabled').mockReturnValue(false);

      const response = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData: { stakeholders: [], requirements: [], decisions: [], actionItems: [], keyTopics: [], meetingType: 'requirements', confidence: 0.8 },
          documentType: 'BRD'
        });

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('AI_NOT_ENABLED');
    });
  });

  describe('POST /ai/transcript-analyze', () => {
    it('should analyze transcript content', async () => {
      const transcriptContent = `
        John Doe: We need user authentication.
        Jane Smith: And role-based access control.
      `;

      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.stakeholders).toHaveLength(2);
      expect(response.body.data.data.stakeholders[0].name).toBe('John Doe');
      expect(response.body.data.data.stakeholders[1].name).toBe('Jane Smith');
      expect(response.body.data.confidence).toBe(0.8);
    });

    it('should validate transcript content', async () => {
      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent: '' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle long transcript content', async () => {
      const longContent = 'A'.repeat(100001);

      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent: longContent });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /ai/extract-tasks', () => {
    it('should extract tasks from document content', async () => {
      const documentContent = {
        title: 'Test BRD',
        sections: [
          {
            id: 'action-items',
            title: 'Action Items',
            content: '**Action 1**: Implement authentication\n**Action 2**: Create database',
            type: 'list'
          }
        ],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: [], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const response = await request(app)
        .post('/ai/extract-tasks')
        .send({ documentContent, documentType: 'BRD' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data).toHaveLength(2);
      expect(response.body.data.data[0].title).toBe('Implement authentication');
      expect(response.body.data.confidence).toBe(0.75);
    });

    it('should validate document content structure', async () => {
      const response = await request(app)
        .post('/ai/extract-tasks')
        .send({ documentContent: 'invalid', documentType: 'BRD' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /ai/categorize-document', () => {
    it('should categorize document intelligently', async () => {
      const documentContent = {
        title: 'Authentication BRD',
        sections: [
          { id: 'intro', title: 'Introduction', content: 'User authentication and security integration requirements', type: 'text' }
        ],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: ['auth'], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const response = await request(app)
        .post('/ai/categorize-document')
        .send({ 
          documentContent, 
          existingTags: ['authentication', 'security', 'integration'] 
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.primaryCategory).toBe('business-requirements');
      expect(response.body.data.data.secondaryCategories).toContain('integration');
      expect(response.body.data.data.secondaryCategories).toContain('security');
      expect(response.body.data.data.suggestedTags).toContain('authentication');
      expect(response.body.data.confidence).toBe(0.8);
    });

    it('should handle empty existing tags', async () => {
      const documentContent = {
        title: 'Test Document',
        sections: [],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: [], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const response = await request(app)
        .post('/ai/categorize-document')
        .send({ documentContent });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /ai/predict-timeline', () => {
    it('should predict project timeline', async () => {
      const projectData = {
        project: { id: 'proj-1', name: 'Test Project' },
        tasks: [
          { id: 'task-1', status: 'DONE', priority: 'HIGH' },
          { id: 'task-2', status: 'IN_PROGRESS', priority: 'MEDIUM' },
          { id: 'task-3', status: 'TODO', priority: 'LOW' }
        ],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const response = await request(app)
        .post('/ai/predict-timeline')
        .send({ projectData });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.estimatedCompletion).toBeDefined();
      expect(response.body.data.data.confidence).toBe(0.7);
      expect(response.body.data.data.criticalPath).toContain('task-1');
      expect(response.body.data.data.riskFactors).toHaveLength(2);
    });

    it('should validate project data structure', async () => {
      const response = await request(app)
        .post('/ai/predict-timeline')
        .send({ projectData: 'invalid' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /ai/analyze-bottlenecks', () => {
    it('should analyze process bottlenecks', async () => {
      const processData = {
        boardId: 'board-1',
        tasks: [
          { id: 'task-1', status: 'IN_PROGRESS' },
          { id: 'task-2', status: 'IN_PROGRESS' },
          { id: 'task-3', status: 'IN_PROGRESS' },
          { id: 'task-4', status: 'BLOCKED' }
        ],
        flowMetrics: {},
        teamCapacity: {},
        historicalTrends: {}
      };

      const response = await request(app)
        .post('/ai/analyze-bottlenecks')
        .send({ processData });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.bottlenecks).toHaveLength(2);
      expect(response.body.data.data.bottlenecks[0].location).toBe('In Progress Column');
      expect(response.body.data.data.optimizationSuggestions).toHaveLength(2);
      expect(response.body.data.confidence).toBe(0.8);
    });

    it('should require boardId in process data', async () => {
      const response = await request(app)
        .post('/ai/analyze-bottlenecks')
        .send({ 
          processData: { 
            tasks: [],
            flowMetrics: {},
            teamCapacity: {},
            historicalTrends: {}
          } 
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /ai/assess-risks', () => {
    it('should assess project risks', async () => {
      const projectData = {
        project: { id: 'proj-1', name: 'Test Project' },
        tasks: [
          { id: 'task-1', status: 'TODO', priority: 'HIGH', dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          { id: 'task-2', status: 'IN_PROGRESS', priority: 'URGENT' }
        ],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const response = await request(app)
        .post('/ai/assess-risks')
        .send({ projectData });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.overallRiskLevel).toBe('HIGH');
      expect(response.body.data.data.risks).toHaveLength(3);
      expect(response.body.data.data.mitigationPlan).toHaveLength(3);
      expect(response.body.data.confidence).toBe(0.75);
    });
  });

  describe('POST /ai/prioritize-tasks', () => {
    it('should prioritize tasks intelligently', async () => {
      const tasks = [
        { id: 'task-1', title: 'Low priority', description: 'Simple', priority: 'LOW', dueDate: null },
        { id: 'task-2', title: 'Urgent task', description: 'Critical', priority: 'URGENT', dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      ];

      const context = {
        projectGoals: ['Deliver on time'],
        deadlines: {},
        resourceConstraints: [],
        stakeholderPriorities: [],
        businessValue: { 'task-1': 3, 'task-2': 10 }
      };

      const response = await request(app)
        .post('/ai/prioritize-tasks')
        .send({ tasks, context });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.prioritizedTasks).toHaveLength(2);
      expect(response.body.data.data.prioritizedTasks[0].taskId).toBe('task-2'); // Urgent should be first
      expect(response.body.data.confidence).toBe(0.8);
    });

    it('should handle empty task list', async () => {
      const response = await request(app)
        .post('/ai/prioritize-tasks')
        .send({ tasks: [], context: {} });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.prioritizedTasks).toHaveLength(0);
    });
  });

  describe('Authentication and Authorization', () => {
    it('should require organization ID', async () => {
      // Mock request without orgId
      app.use((req, res, next) => {
        req.user = { ...mockUser, orgId: undefined };
        next();
      });

      const response = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData: { stakeholders: [], requirements: [], decisions: [], actionItems: [], keyTopics: [], meetingType: 'requirements', confidence: 0.8 },
          documentType: 'BRD'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_ORG_ID');
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      // Mock service to throw error
      vi.spyOn(AIProviderFactory, 'createProvider').mockImplementation(() => {
        throw new Error('Provider initialization failed');
      });

      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent: 'test content' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('AI_SERVICE_ERROR');
    });

    it('should include request ID in error responses', async () => {
      const response = await request(app)
        .post('/ai/document-generate')
        .set('x-request-id', 'test-request-123')
        .send({ invalid: 'data' });

      expect(response.status).toBe(400);
      expect(response.body.error.requestId).toBe('test-request-123');
    });

    it('should use unknown request ID when not provided', async () => {
      const response = await request(app)
        .post('/ai/document-generate')
        .send({ invalid: 'data' });

      expect(response.status).toBe(400);
      expect(response.body.error.requestId).toBe('unknown');
    });
  });

  describe('Response Format', () => {
    it('should return consistent response format for successful requests', async () => {
      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent: 'John: We need authentication.' });

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('requestId');
      expect(new Date(response.body.timestamp)).toBeInstanceOf(Date);
    });

    it('should return consistent error format', async () => {
      const response = await request(app)
        .post('/ai/document-generate')
        .send({ invalid: 'data' });

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('code');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId');
    });
  });
});
