// Tests for AI service
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AIService } from '../service.js';
import { MockAIProvider } from '../providers/mock.js';
import { AIProviderFactory } from '../factory.js';

// Mock the factory
vi.mock('../factory.js');

describe('AIService', () => {
  const originalEnv = process.env;
  let mockProvider: MockAIProvider;

  beforeEach(() => {
    process.env = { ...originalEnv };
    mockProvider = new MockAIProvider();
    
    // Mock factory methods
    vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
      enabled: true,
      provider: 'mock',
      apiKey: undefined,
      model: undefined
    });
    
    vi.mocked(AIProviderFactory.createProvider).mockReturnValue(mockProvider);
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create service with default config', () => {
      const service = new AIService();
      expect(AIProviderFactory.createConfigFromEnv).toHaveBeenCalled();
      expect(AIProviderFactory.createProvider).toHaveBeenCalled();
    });

    it('should create service with custom config', () => {
      const config = { enabled: false, provider: 'mock' as const };
      const service = new AIService(config);
      expect(AIProviderFactory.createProvider).toHaveBeenCalledWith(config);
    });
  });

  describe('isEnabled', () => {
    it('should return true when AI is enabled', () => {
      const service = new AIService();
      expect(service.isEnabled()).toBe(true);
    });

    it('should return false when AI is disabled', () => {
      vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
        enabled: false,
        provider: 'mock',
        apiKey: undefined,
        model: undefined
      });

      const service = new AIService();
      expect(service.isEnabled()).toBe(false);
    });
  });

  describe('convertSpecToTasks', () => {
    it('should convert specification to task suggestions', async () => {
      const service = new AIService();
      const specification = 'Implement user authentication';
      const orgId = 'org1';

      const result = await service.convertSpecToTasks(specification, orgId);

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toMatchObject({
        title: expect.stringContaining('Implement user authentication'),
        confidence: 0.8,
        reasoning: expect.stringContaining('Generated from specification')
      });
      expect(result.editable).toBe(true);
      expect(result.suggestions).toHaveLength(3);
    });

    it('should throw error when AI is disabled', async () => {
      vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
        enabled: false,
        provider: 'mock',
        apiKey: undefined,
        model: undefined
      });

      const service = new AIService();
      
      await expect(service.convertSpecToTasks('spec', 'org1'))
        .rejects.toThrow('AI features are not enabled');
    });

    it('should handle provider errors', async () => {
      const service = new AIService();
      vi.spyOn(mockProvider, 'specToTasks').mockRejectedValue(new Error('Provider error'));

      await expect(service.convertSpecToTasks('spec', 'org1'))
        .rejects.toThrow('Failed to convert specification to tasks');
    });
  });

  describe('convertEmailToTask', () => {
    it('should convert email to task suggestion', async () => {
      const service = new AIService();
      const emailContent = 'Subject: Fix bug\nThis is urgent';
      const orgId = 'org1';

      const result = await service.convertEmailToTask(emailContent, orgId);

      expect(result.data).toMatchObject({
        title: expect.any(String),
        confidence: 0.75,
        reasoning: 'Extracted from email content analysis'
      });
      expect(result.editable).toBe(true);
      expect(result.suggestions).toHaveLength(3);
    });

    it('should throw error when AI is disabled', async () => {
      vi.mocked(AIProviderFactory.createConfigFromEnv).mockReturnValue({
        enabled: false,
        provider: 'mock',
        apiKey: undefined,
        model: undefined
      });

      const service = new AIService();
      
      await expect(service.convertEmailToTask('email', 'org1'))
        .rejects.toThrow('AI features are not enabled');
    });
  });

  describe('generateStandupSynthesis', () => {
    it('should generate standup synthesis', async () => {
      const service = new AIService();
      const activities = [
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
      ];
      const orgId = 'org1';

      const result = await service.generateStandupSynthesis(activities, orgId);

      expect(result.data).toMatchObject({
        summary: expect.stringContaining('Daily Standup Summary'),
        keyActivities: expect.arrayContaining(['CREATE (1 times)']),
        blockers: expect.any(Array),
        upcomingTasks: expect.arrayContaining(['CREATE Task (task1)'])
      });
      expect(result.confidence).toBe(0.85);
      expect(result.editable).toBe(true);
    });

    it('should extract blockers from activities', async () => {
      const service = new AIService();
      const activities = [
        {
          id: '1',
          action: 'BLOCK',
          entityType: 'Task',
          entityId: 'task1',
          changes: null,
          userId: 'user1',
          orgId: 'org1',
          createdAt: new Date()
        },
        {
          id: '2',
          action: 'ERROR',
          entityType: 'Project',
          entityId: 'project1',
          changes: null,
          userId: 'user1',
          orgId: 'org1',
          createdAt: new Date()
        }
      ];

      const result = await service.generateStandupSynthesis(activities, 'org1');

      expect(result.data.blockers).toEqual([
        'Task BLOCK',
        'Project ERROR'
      ]);
    });

    it('should limit key activities to 5', async () => {
      const service = new AIService();
      const activities = Array(10).fill(null).map((_, i) => ({
        id: `${i}`,
        action: `ACTION_${i}`,
        entityType: 'Task',
        entityId: `task${i}`,
        changes: null,
        userId: 'user1',
        orgId: 'org1',
        createdAt: new Date()
      }));

      const result = await service.generateStandupSynthesis(activities, 'org1');

      expect(result.data.keyActivities.length).toBeLessThanOrEqual(5);
    });
  });

  describe('updateConfig', () => {
    it('should update configuration and recreate provider', () => {
      const service = new AIService();
      const newConfig = { enabled: false };

      service.updateConfig(newConfig);

      expect(AIProviderFactory.createProvider).toHaveBeenCalledWith(
        expect.objectContaining(newConfig)
      );
    });
  });
});
