// Integration tests for AI document intelligence features
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAIRoutes } from '../routes.js';
import { AIProviderFactory } from '../factory.js';

// Mock Prisma with realistic data
const mockPrisma = {
  auditLog: {
    findMany: vi.fn().mockResolvedValue([
      {
        id: 'audit-1',
        action: 'CREATE',
        entityType: 'Task',
        entityId: 'task-1',
        changes: { title: 'New task created' },
        userId: 'user-1',
        orgId: 'org-123',
        createdAt: new Date()
      },
      {
        id: 'audit-2',
        action: 'UPDATE',
        entityType: 'Task',
        entityId: 'task-2',
        changes: { status: 'IN_PROGRESS' },
        userId: 'user-1',
        orgId: 'org-123',
        createdAt: new Date()
      }
    ])
  }
} as unknown as PrismaClient;

const mockUser = {
  id: 'user-123',
  orgId: 'org-123',
  email: 'test@example.com',
  role: 'MEMBER'
};

describe('AI Document Intelligence Integration', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json({ limit: '10mb' }));
    
    // Mock authentication
    app.use((req, res, next) => {
      req.user = mockUser;
      next();
    });

    // Enable AI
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

  describe('Complete Document Generation Workflow', () => {
    it('should handle complete transcript-to-document-to-tasks workflow', async () => {
      // Step 1: Analyze transcript
      const transcriptContent = `
        Product Manager John: We need to implement a user authentication system for our new application.
        Business Analyst Sarah: The system should support email/password login and OAuth integration.
        Tech Lead Mike: We'll need to consider security requirements and audit logging.
        Product Manager John: Priority is high, we need this completed by end of month.
        Business Analyst Sarah: I'll create the BRD document with all requirements.
        Tech Lead Mike: We should break this into smaller tasks for the development team.
      `;

      const analyzeResponse = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent });

      expect(analyzeResponse.status).toBe(200);
      const transcriptData = analyzeResponse.body.data.data;
      
      expect(transcriptData.stakeholders).toHaveLength(3);
      expect(transcriptData.stakeholders.map(s => s.name)).toContain('Product Manager John');
      expect(transcriptData.stakeholders.map(s => s.name)).toContain('Business Analyst Sarah');
      expect(transcriptData.stakeholders.map(s => s.name)).toContain('Tech Lead Mike');

      // Step 2: Generate BRD document
      const generateResponse = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData,
          documentType: 'BRD',
          templateStructure: {
            sections: ['executive-summary', 'stakeholders', 'requirements', 'decisions']
          }
        });

      expect(generateResponse.status).toBe(200);
      const documentContent = generateResponse.body.data.data;
      
      expect(documentContent.title).toContain('Business Requirements Document');
      expect(documentContent.sections).toHaveLength(5);
      expect(documentContent.sections.find(s => s.id === 'stakeholders')).toBeDefined();
      expect(documentContent.sections.find(s => s.id === 'requirements')).toBeDefined();

      // Step 3: Extract tasks from generated document
      const extractResponse = await request(app)
        .post('/ai/extract-tasks')
        .send({
          documentContent,
          documentType: 'BRD'
        });

      expect(extractResponse.status).toBe(200);
      const extractedTasks = extractResponse.body.data.data;
      
      expect(extractedTasks.length).toBeGreaterThan(0);
      expect(extractedTasks[0]).toHaveProperty('title');
      expect(extractedTasks[0]).toHaveProperty('description');
      expect(extractedTasks[0]).toHaveProperty('priority');

      // Step 4: Categorize the document
      const categorizeResponse = await request(app)
        .post('/ai/categorize-document')
        .send({
          documentContent,
          existingTags: ['authentication', 'security', 'oauth', 'audit']
        });

      expect(categorizeResponse.status).toBe(200);
      const categorization = categorizeResponse.body.data.data;
      
      expect(categorization.primaryCategory).toBe('business-requirements');
      expect(categorization.suggestedTags).toContain('authentication');
      expect(categorization.suggestedTags).toContain('security');
    });

    it('should handle different document types in workflow', async () => {
      const transcriptData = {
        stakeholders: [
          { name: 'Process Analyst', role: 'Analyst', department: 'Operations', keyContributions: ['Process mapping'] }
        ],
        requirements: [
          { id: 'REQ-001', description: 'Automate invoice processing', priority: 'HIGH', category: 'functional', stakeholder: 'Process Analyst' }
        ],
        decisions: [
          { description: 'Use RPA for automation', rationale: 'Faster implementation', impact: 'HIGH', stakeholders: ['Process Analyst'], followUpRequired: true }
        ],
        actionItems: [
          { description: 'Map current process', assignee: 'Process Analyst', priority: 'HIGH', dueDate: new Date() }
        ],
        keyTopics: ['automation', 'rpa', 'invoice', 'process'],
        meetingType: 'requirements',
        confidence: 0.9
      };

      // Generate PDD (Process Definition Document)
      const pddResponse = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData,
          documentType: 'PDD'
        });

      expect(pddResponse.status).toBe(200);
      expect(pddResponse.body.data.data.title).toContain('Process Definition Document');

      // Generate PRD (Product Requirements Document)
      const prdResponse = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData,
          documentType: 'PRD'
        });

      expect(prdResponse.status).toBe(200);
      expect(prdResponse.body.data.data.title).toContain('Product Requirements Document');

      // Verify different categorizations
      const pddCategorizeResponse = await request(app)
        .post('/ai/categorize-document')
        .send({
          documentContent: pddResponse.body.data.data,
          existingTags: ['automation', 'rpa', 'process']
        });

      const prdCategorizeResponse = await request(app)
        .post('/ai/categorize-document')
        .send({
          documentContent: prdResponse.body.data.data,
          existingTags: ['product', 'features', 'requirements']
        });

      expect(pddCategorizeResponse.body.data.data.primaryCategory).toBe('process-automation');
      expect(prdCategorizeResponse.body.data.data.primaryCategory).toBe('product-requirements');
    });
  });

  describe('Project Analytics Workflow', () => {
    it('should provide comprehensive project insights', async () => {
      const projectData = {
        project: { 
          id: 'proj-1', 
          name: 'Authentication System',
          description: 'Implement user authentication and authorization'
        },
        tasks: [
          { id: 'task-1', title: 'Design auth flow', status: 'DONE', priority: 'HIGH', dueDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          { id: 'task-2', title: 'Implement login API', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) },
          { id: 'task-3', title: 'Add OAuth support', status: 'TODO', priority: 'MEDIUM', dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) },
          { id: 'task-4', title: 'Security audit', status: 'TODO', priority: 'HIGH', dueDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000) },
          { id: 'task-5', title: 'Documentation', status: 'BLOCKED', priority: 'LOW', dueDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000) }
        ],
        boards: [
          { id: 'board-1', name: 'Auth Development', type: 'KANBAN' }
        ],
        teamMembers: [
          { id: 'dev-1', name: 'Alice Developer', role: 'Developer', capacity: 40, skills: ['React', 'Node.js'], currentWorkload: 35 },
          { id: 'dev-2', name: 'Bob Backend', role: 'Backend Developer', capacity: 40, skills: ['Node.js', 'Database'], currentWorkload: 30 }
        ],
        historicalData: {
          averageCycleTime: 5,
          averageLeadTime: 8,
          completionRate: 0.85,
          velocityTrend: [8, 10, 12, 9, 11],
          qualityMetrics: { defectRate: 0.05, reworkRate: 0.1, customerSatisfaction: 4.2 }
        },
        dependencies: [
          { taskId: 'task-3', dependsOn: ['task-2'], blockedBy: [], criticalPath: false },
          { taskId: 'task-4', dependsOn: ['task-2', 'task-3'], blockedBy: [], criticalPath: true }
        ]
      };

      // Step 1: Predict timeline
      const timelineResponse = await request(app)
        .post('/ai/predict-timeline')
        .send({ projectData });

      expect(timelineResponse.status).toBe(200);
      const timeline = timelineResponse.body.data.data;
      
      expect(timeline.estimatedCompletion).toBeDefined();
      expect(new Date(timeline.estimatedCompletion)).toBeInstanceOf(Date);
      expect(timeline.confidence).toBe(0.7);
      expect(timeline.criticalPath).toContain('task-4'); // High priority task
      expect(timeline.riskFactors).toHaveLength(2);
      expect(timeline.resourceAllocation).toHaveLength(2);

      // Step 2: Analyze bottlenecks
      const processData = {
        boardId: 'board-1',
        tasks: projectData.tasks,
        flowMetrics: {
          cycleTime: [3, 5, 7, 4, 6],
          leadTime: [5, 8, 10, 6, 9],
          throughput: [2, 3, 2, 4, 3],
          workInProgress: [3, 4, 5, 3, 4],
          blockedTime: [0, 1, 0, 2, 1]
        },
        teamCapacity: {
          totalCapacity: 80,
          utilization: 0.8,
          skillDistribution: { 'React': 1, 'Node.js': 2, 'Database': 1 },
          availabilityTrend: [0.9, 0.8, 0.85, 0.9, 0.8]
        },
        historicalTrends: {
          performanceTrend: [0.8, 0.85, 0.9, 0.85, 0.88],
          qualityTrend: [0.9, 0.92, 0.88, 0.91, 0.9],
          velocityTrend: [8, 10, 12, 9, 11],
          satisfactionTrend: [4.0, 4.1, 4.3, 4.2, 4.2]
        }
      };

      const bottleneckResponse = await request(app)
        .post('/ai/analyze-bottlenecks')
        .send({ processData });

      expect(bottleneckResponse.status).toBe(200);
      const bottlenecks = bottleneckResponse.body.data.data;
      
      expect(bottlenecks.bottlenecks).toHaveLength(1); // Blocked task
      expect(bottlenecks.bottlenecks[0].location).toBe('Blocked Tasks');
      expect(bottlenecks.optimizationSuggestions).toHaveLength(2);
      expect(bottlenecks.processEfficiency).toBeGreaterThan(0);

      // Step 3: Assess risks
      const riskResponse = await request(app)
        .post('/ai/assess-risks')
        .send({ projectData });

      expect(riskResponse.status).toBe(200);
      const risks = riskResponse.body.data.data;
      
      expect(risks.overallRiskLevel).toBeOneOf(['LOW', 'MEDIUM', 'HIGH']);
      expect(risks.risks).toHaveLength(3);
      expect(risks.mitigationPlan).toHaveLength(3);
      expect(risks.monitoringRecommendations).toHaveLength(4);

      // Step 4: Prioritize tasks
      const context = {
        projectGoals: ['Deliver secure authentication', 'Meet deadline'],
        deadlines: {
          'task-2': new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          'task-4': new Date(Date.now() + 21 * 24 * 60 * 60 * 1000)
        },
        resourceConstraints: [
          { resource: 'Alice Developer', availability: 0.8, skills: ['React', 'Node.js'], timeframe: '4 weeks' }
        ],
        stakeholderPriorities: [
          { stakeholder: 'Product Manager', priorities: ['Security', 'Performance'], weight: 0.8 }
        ],
        businessValue: {
          'task-1': 8,
          'task-2': 10,
          'task-3': 6,
          'task-4': 9,
          'task-5': 3
        }
      };

      const prioritizeResponse = await request(app)
        .post('/ai/prioritize-tasks')
        .send({ tasks: projectData.tasks, context });

      expect(prioritizeResponse.status).toBe(200);
      const prioritization = prioritizeResponse.body.data.data;
      
      expect(prioritization.prioritizedTasks).toHaveLength(5);
      expect(prioritization.prioritizedTasks[0].businessValue).toBeGreaterThanOrEqual(prioritization.prioritizedTasks[4].businessValue);
      expect(prioritization.confidence).toBe(0.8);
      expect(prioritization.recommendations).toHaveLength(4);
    });
  });

  describe('Error Scenarios and Edge Cases', () => {
    it('should handle malformed transcript content gracefully', async () => {
      const malformedContent = `
        @@@@INVALID@@@@
        Random text without structure
        No speakers identified
        !!!ERROR!!!
      `;

      const response = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent: malformedContent });

      expect(response.status).toBe(200);
      expect(response.body.data.data.stakeholders).toHaveLength(0);
      expect(response.body.data.data.keyTopics).toHaveLength(3); // Default topics
    });

    it('should handle empty project data for analytics', async () => {
      const emptyProjectData = {
        project: { id: 'empty-proj', name: 'Empty Project' },
        tasks: [],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const timelineResponse = await request(app)
        .post('/ai/predict-timeline')
        .send({ projectData: emptyProjectData });

      expect(timelineResponse.status).toBe(200);
      expect(timelineResponse.body.data.data.estimatedCompletion).toBeDefined();

      const riskResponse = await request(app)
        .post('/ai/assess-risks')
        .send({ projectData: emptyProjectData });

      expect(riskResponse.status).toBe(200);
      expect(riskResponse.body.data.data.overallRiskLevel).toBe('LOW');
    });

    it('should handle large document content', async () => {
      const largeDocumentContent = {
        title: 'Large Document',
        sections: Array.from({ length: 50 }, (_, i) => ({
          id: `section-${i}`,
          title: `Section ${i}`,
          content: 'A'.repeat(1000), // 1KB per section
          type: 'text'
        })),
        metadata: { 
          author: 'Test', 
          createdAt: new Date(), 
          documentType: 'BRD', 
          tags: [], 
          stakeholders: [], 
          relatedProjects: [] 
        },
        version: '1.0'
      };

      const response = await request(app)
        .post('/ai/extract-tasks')
        .send({
          documentContent: largeDocumentContent,
          documentType: 'BRD'
        });

      expect(response.status).toBe(200);
      expect(response.body.data.data).toHaveLength(1); // Default task when no extractable content
    });

    it('should maintain performance with complex project data', async () => {
      const complexProjectData = {
        project: { id: 'complex-proj', name: 'Complex Project' },
        tasks: Array.from({ length: 100 }, (_, i) => ({
          id: `task-${i}`,
          title: `Task ${i}`,
          status: ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'][i % 4],
          priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'][i % 4],
          dueDate: new Date(Date.now() + (i * 24 * 60 * 60 * 1000))
        })),
        boards: [{ id: 'board-1', name: 'Main Board', type: 'KANBAN' }],
        teamMembers: Array.from({ length: 10 }, (_, i) => ({
          id: `member-${i}`,
          name: `Member ${i}`,
          role: 'Developer',
          capacity: 40,
          skills: ['JavaScript', 'React'],
          currentWorkload: 30 + (i % 10)
        })),
        historicalData: {
          averageCycleTime: 5,
          averageLeadTime: 8,
          completionRate: 0.85,
          velocityTrend: Array.from({ length: 20 }, (_, i) => 8 + (i % 5)),
          qualityMetrics: { defectRate: 0.05, reworkRate: 0.1, customerSatisfaction: 4.2 }
        },
        dependencies: Array.from({ length: 50 }, (_, i) => ({
          taskId: `task-${i}`,
          dependsOn: i > 0 ? [`task-${i-1}`] : [],
          blockedBy: [],
          criticalPath: i % 10 === 0
        }))
      };

      const startTime = Date.now();
      
      const response = await request(app)
        .post('/ai/predict-timeline')
        .send({ projectData: complexProjectData });

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      expect(response.status).toBe(200);
      expect(responseTime).toBeLessThan(5000); // Should complete within 5 seconds
      expect(response.body.data.data.criticalPath).toBeDefined();
    });
  });

  describe('Data Consistency and Validation', () => {
    it('should maintain data consistency across workflow steps', async () => {
      const transcriptContent = 'John: We need feature X. Sarah: Priority is high.';
      
      // Analyze transcript
      const analyzeResponse = await request(app)
        .post('/ai/transcript-analyze')
        .send({ transcriptContent });

      const transcriptData = analyzeResponse.body.data.data;
      
      // Generate document
      const generateResponse = await request(app)
        .post('/ai/document-generate')
        .send({
          transcriptData,
          documentType: 'BRD'
        });

      const documentContent = generateResponse.body.data.data;
      
      // Verify stakeholder consistency
      expect(documentContent.metadata.stakeholders).toEqual(
        expect.arrayContaining(transcriptData.stakeholders.map(s => s.name))
      );
      
      // Verify topic consistency
      expect(documentContent.metadata.tags).toEqual(
        expect.arrayContaining(transcriptData.keyTopics)
      );
    });

    it('should validate AI response confidence levels', async () => {
      const responses = await Promise.all([
        request(app).post('/ai/transcript-analyze').send({ transcriptContent: 'John: Test content' }),
        request(app).post('/ai/document-generate').send({
          transcriptData: { stakeholders: [], requirements: [], decisions: [], actionItems: [], keyTopics: [], meetingType: 'requirements', confidence: 0.8 },
          documentType: 'BRD'
        }),
        request(app).post('/ai/predict-timeline').send({
          projectData: { project: {}, tasks: [], boards: [], teamMembers: [], historicalData: {}, dependencies: [] }
        })
      ]);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.data.confidence).toBeGreaterThanOrEqual(0);
        expect(response.body.data.confidence).toBeLessThanOrEqual(1);
      });
    });
  });
});
