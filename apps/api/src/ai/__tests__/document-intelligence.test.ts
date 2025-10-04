// Tests for AI document intelligence features
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AIService } from '../service.js';
import { MockAIProvider } from '../providers/mock.js';
import { AIProviderFactory } from '../factory.js';

// Mock the factory
vi.mock('../factory.js');

describe('AI Document Intelligence', () => {
  let aiService: AIService;
  let mockProvider: MockAIProvider;
  const mockOrgId = 'test-org-123';
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    mockProvider = new MockAIProvider();
    
    // Mock factory methods
    vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
      enabled: true,
      provider: 'mock',
      apiKey: 'test-key',
      model: 'test-model'
    });
    
    vi.mocked(AIProviderFactory.createProvider).mockReturnValue(mockProvider);

    aiService = new AIService();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  describe('Document Generation', () => {
    it('should generate document from transcript data', async () => {
      const transcriptData = {
        stakeholders: [
          { name: 'John Doe', role: 'Product Manager', department: 'Product', keyContributions: ['Requirements definition'] }
        ],
        requirements: [
          { id: 'REQ-001', description: 'User authentication', priority: 'HIGH', category: 'functional', stakeholder: 'John Doe' }
        ],
        decisions: [
          { description: 'Use React framework', rationale: 'Team expertise', impact: 'MEDIUM', stakeholders: ['John Doe'], followUpRequired: false }
        ],
        actionItems: [
          { description: 'Create wireframes', assignee: 'Jane Smith', priority: 'HIGH', dueDate: new Date() }
        ],
        keyTopics: ['authentication', 'frontend', 'user experience'],
        meetingType: 'requirements',
        confidence: 0.8
      };

      const result = await aiService.generateDocument(transcriptData, 'BRD', {}, mockOrgId);

      expect(result.data).toBeDefined();
      expect(result.data.title).toContain('Business Requirements Document');
      expect(result.data.sections).toHaveLength(5);
      expect(result.data.sections[0].title).toBe('Executive Summary');
      expect(result.data.sections[1].title).toBe('Stakeholders');
      expect(result.data.sections[2].title).toBe('Requirements');
      expect(result.confidence).toBe(0.85);
      expect(result.editable).toBe(true);
      expect(result.suggestions).toHaveLength(4);
    });

    it('should handle different document types', async () => {
      const transcriptData = {
        stakeholders: [],
        requirements: [],
        decisions: [],
        actionItems: [],
        keyTopics: ['process', 'automation'],
        meetingType: 'requirements',
        confidence: 0.8
      };

      const pddResult = await aiService.generateDocument(transcriptData, 'PDD', {}, mockOrgId);
      const prdResult = await aiService.generateDocument(transcriptData, 'PRD', {}, mockOrgId);

      expect(pddResult.data.title).toContain('Process Definition Document');
      expect(prdResult.data.title).toContain('Product Requirements Document');
    });

    it('should throw error when AI is disabled', async () => {
      vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
        enabled: false,
        provider: 'mock'
      });

      const disabledService = new AIService();
      const transcriptData = { stakeholders: [], requirements: [], decisions: [], actionItems: [], keyTopics: [], meetingType: 'requirements', confidence: 0.8 };

      await expect(disabledService.generateDocument(transcriptData, 'BRD', {}, mockOrgId))
        .rejects.toThrow('AI features are not enabled');
    });
  });

  describe('Transcript Analysis', () => {
    it('should analyze transcript and extract structured data', async () => {
      const transcriptContent = `
        John Doe: We need to implement user authentication for the new system.
        Jane Smith: I agree, and we should also consider role-based access control.
        John Doe: The system must support OAuth integration with existing identity providers.
        Jane Smith: We'll need to create technical documentation by next Friday.
      `;

      const result = await aiService.analyzeTranscript(transcriptContent, mockOrgId);

      expect(result.data).toBeDefined();
      expect(result.data.stakeholders).toHaveLength(2);
      expect(result.data.stakeholders[0].name).toBe('John Doe');
      expect(result.data.stakeholders[1].name).toBe('Jane Smith');
      expect(result.data.requirements).toHaveLength(2);
      expect(result.data.keyTopics).toContain('requirements');
      expect(result.confidence).toBe(0.8);
      expect(result.editable).toBe(true);
    });

    it('should handle empty transcript content', async () => {
      const result = await aiService.analyzeTranscript('', mockOrgId);

      expect(result.data.stakeholders).toHaveLength(0);
      expect(result.data.keyTopics).toHaveLength(3); // Default topics
    });
  });

  describe('Task Extraction from Documents', () => {
    it('should extract tasks from document content', async () => {
      const documentContent = {
        title: 'Test BRD',
        sections: [
          {
            id: 'action-items',
            title: 'Action Items',
            content: '**Action 1**: Implement user authentication\n**Action 2**: Create database schema',
            type: 'list'
          },
          {
            id: 'requirements',
            title: 'Requirements',
            content: '**REQ-001**: System must support login\n**REQ-002**: System must log all actions',
            type: 'requirements'
          }
        ],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: [], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const result = await aiService.extractTasksFromDocument(documentContent, 'BRD', mockOrgId);

      expect(result.data).toHaveLength(4); // 2 actions + 2 requirements
      expect(result.data[0].title).toBe('Implement user authentication');
      expect(result.data[2].title).toBe('Implement: System must support login');
      expect(result.confidence).toBe(0.75);
    });

    it('should return default task when no extractable content', async () => {
      const documentContent = {
        title: 'Empty Document',
        sections: [],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: [], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const result = await aiService.extractTasksFromDocument(documentContent, 'BRD', mockOrgId);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toContain('Review and implement BRD requirements');
    });
  });

  describe('Document Categorization', () => {
    it('should categorize document intelligently', async () => {
      const documentContent = {
        title: 'User Authentication BRD',
        sections: [
          { id: 'intro', title: 'Introduction', content: 'This document covers user authentication and security requirements for integration with external systems.', type: 'text' }
        ],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'BRD', tags: ['auth', 'security'], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const existingTags = ['authentication', 'security', 'integration', 'performance'];

      const result = await aiService.categorizeDocument(documentContent, existingTags, mockOrgId);

      expect(result.data.primaryCategory).toBe('business-requirements');
      expect(result.data.secondaryCategories).toContain('integration');
      expect(result.data.secondaryCategories).toContain('security');
      expect(result.data.suggestedTags).toContain('authentication');
      expect(result.data.suggestedTags).toContain('security');
      expect(result.data.suggestedTags).toContain('integration');
      expect(result.confidence).toBe(0.8);
    });

    it('should handle different document types correctly', async () => {
      const pddContent = {
        title: 'Process Automation Document',
        sections: [],
        metadata: { author: 'Test', createdAt: new Date(), documentType: 'PDD', tags: [], stakeholders: [], relatedProjects: [] },
        version: '1.0'
      };

      const result = await aiService.categorizeDocument(pddContent, [], mockOrgId);

      expect(result.data.primaryCategory).toBe('process-automation');
      expect(result.data.suggestedTags).toContain('pdd');
    });
  });

  describe('Predictive Analytics', () => {
    it('should predict project timeline', async () => {
      const projectData = {
        project: { id: 'proj-1', name: 'Test Project' },
        tasks: [
          { id: 'task-1', status: 'DONE', priority: 'HIGH' },
          { id: 'task-2', status: 'IN_PROGRESS', priority: 'MEDIUM' },
          { id: 'task-3', status: 'TODO', priority: 'LOW' },
          { id: 'task-4', status: 'TODO', priority: 'HIGH' }
        ],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const result = await aiService.predictProjectTimeline(projectData, mockOrgId);

      expect(result.data.estimatedCompletion).toBeInstanceOf(Date);
      expect(result.data.confidence).toBe(0.7);
      expect(result.data.criticalPath).toContain('task-4'); // High priority task
      expect(result.data.riskFactors).toHaveLength(2);
      expect(result.data.milestones).toHaveLength(1);
      expect(result.data.resourceAllocation).toHaveLength(2);
    });
  });

  describe('Process Bottleneck Analysis', () => {
    it('should analyze process bottlenecks', async () => {
      const processData = {
        boardId: 'board-1',
        tasks: [
          { id: 'task-1', status: 'IN_PROGRESS' },
          { id: 'task-2', status: 'IN_PROGRESS' },
          { id: 'task-3', status: 'IN_PROGRESS' },
          { id: 'task-4', status: 'BLOCKED' },
          { id: 'task-5', status: 'TODO' }
        ],
        flowMetrics: {},
        teamCapacity: {},
        historicalTrends: {}
      };

      const result = await aiService.analyzeProcessBottlenecks(processData, mockOrgId);

      expect(result.data.bottlenecks).toHaveLength(2); // High WIP + blocked tasks
      expect(result.data.bottlenecks[0].location).toBe('In Progress Column');
      expect(result.data.bottlenecks[0].severity).toBe('HIGH');
      expect(result.data.bottlenecks[1].location).toBe('Blocked Tasks');
      expect(result.data.optimizationSuggestions).toHaveLength(2);
      expect(result.data.processEfficiency).toBeLessThan(1);
      expect(result.data.improvementPotential).toBeGreaterThan(0);
    });

    it('should handle efficient process with no bottlenecks', async () => {
      const processData = {
        boardId: 'board-1',
        tasks: [
          { id: 'task-1', status: 'DONE' },
          { id: 'task-2', status: 'IN_PROGRESS' },
          { id: 'task-3', status: 'TODO' }
        ],
        flowMetrics: {},
        teamCapacity: {},
        historicalTrends: {}
      };

      const result = await aiService.analyzeProcessBottlenecks(processData, mockOrgId);

      expect(result.data.bottlenecks).toHaveLength(0);
      expect(result.data.processEfficiency).toBeGreaterThan(0.8);
      expect(result.data.improvementPotential).toBe(0.1);
    });
  });

  describe('Risk Assessment', () => {
    it('should assess project risks', async () => {
      const projectData = {
        project: { id: 'proj-1', name: 'Test Project' },
        tasks: [
          { id: 'task-1', status: 'TODO', priority: 'HIGH', dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // Overdue
          { id: 'task-2', status: 'IN_PROGRESS', priority: 'HIGH' },
          { id: 'task-3', status: 'TODO', priority: 'URGENT' }
        ],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const result = await aiService.assessProjectRisks(projectData, mockOrgId);

      expect(result.data.overallRiskLevel).toBe('HIGH'); // Due to overdue tasks and high priority items
      expect(result.data.risks).toHaveLength(3);
      expect(result.data.risks[0].category).toBe('schedule');
      expect(result.data.risks[0].probability).toBe(0.8); // High due to overdue tasks
      expect(result.data.mitigationPlan).toHaveLength(3);
      expect(result.data.monitoringRecommendations).toHaveLength(4);
    });

    it('should assess low risk for healthy project', async () => {
      const projectData = {
        project: { id: 'proj-1', name: 'Test Project' },
        tasks: [
          { id: 'task-1', status: 'DONE', priority: 'MEDIUM' },
          { id: 'task-2', status: 'IN_PROGRESS', priority: 'LOW' }
        ],
        boards: [],
        teamMembers: [],
        historicalData: {},
        dependencies: []
      };

      const result = await aiService.assessProjectRisks(projectData, mockOrgId);

      expect(result.data.overallRiskLevel).toBe('LOW');
      expect(result.data.risks[0].probability).toBe(0.3); // Lower risk for no overdue tasks
      expect(result.data.risks[2].probability).toBe(0.4); // Lower risk for fewer high priority tasks
    });
  });

  describe('Task Prioritization', () => {
    it('should prioritize tasks intelligently', async () => {
      const tasks = [
        { id: 'task-1', title: 'Low priority task', description: 'Simple task', priority: 'LOW', dueDate: null },
        { id: 'task-2', title: 'Urgent overdue task', description: 'Critical', priority: 'URGENT', dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        { id: 'task-3', title: 'High priority due soon', description: 'Important work', priority: 'HIGH', dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) }
      ];

      const context = {
        projectGoals: ['Deliver on time', 'High quality'],
        deadlines: {},
        resourceConstraints: [],
        stakeholderPriorities: [],
        businessValue: {
          'task-1': 3,
          'task-2': 10,
          'task-3': 8
        }
      };

      const result = await aiService.prioritizeTasks(tasks, context, mockOrgId);

      expect(result.data.prioritizedTasks).toHaveLength(3);
      expect(result.data.prioritizedTasks[0].taskId).toBe('task-2'); // Urgent overdue should be first
      expect(result.data.prioritizedTasks[0].priority).toBeGreaterThan(result.data.prioritizedTasks[1].priority);
      expect(result.data.prioritizedTasks[2].taskId).toBe('task-1'); // Low priority should be last
      expect(result.confidence).toBe(0.8);
      expect(result.data.recommendations).toHaveLength(4);
    });

    it('should handle empty task list', async () => {
      const result = await aiService.prioritizeTasks([], {}, mockOrgId);

      expect(result.data.prioritizedTasks).toHaveLength(0);
      expect(result.data.reasoning).toContain('prioritized based on urgency');
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      // Mock provider to throw error
      const errorProvider = {
        ...new MockAIProvider(),
        generateDocument: vi.fn().mockRejectedValue(new Error('Provider error'))
      };

      vi.mocked(AIProviderFactory.createProvider).mockReturnValue(errorProvider);
      const errorService = new AIService();

      await expect(errorService.generateDocument({}, 'BRD', {}, mockOrgId))
        .rejects.toThrow('Failed to generate document from transcript');
    });

    it('should throw error for disabled AI features', async () => {
      vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
        enabled: false,
        provider: 'mock'
      });

      const disabledService = new AIService();

      await expect(disabledService.analyzeTranscript('test', mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.extractTasksFromDocument({}, 'BRD', mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.categorizeDocument({}, [], mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.predictProjectTimeline({}, mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.analyzeProcessBottlenecks({}, mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.assessProjectRisks({}, mockOrgId))
        .rejects.toThrow('AI features are not enabled');
      
      await expect(disabledService.prioritizeTasks([], {}, mockOrgId))
        .rejects.toThrow('AI features are not enabled');
    });
  });
});
