import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { AutomationService } from '../service.js';
import { AutomationRule, AUTOMATION_EVENTS } from '../types.js';

// Mock dependencies
vi.mock('../engine.js');
vi.mock('../../lib/logger.js');

describe('AutomationService', () => {
  let automationService: AutomationService;
  let mockRuleData: Omit<AutomationRule, 'id' | 'metadata'>;

  beforeEach(() => {
    automationService = new AutomationService();
    
    mockRuleData = {
      name: 'Test Automation Rule',
      description: 'Test rule for automation',
      organizationId: 'org-789',
      enabled: true,
      trigger: {
        type: 'event',
        event: AUTOMATION_EVENTS.TASK_CREATED,
        conditions: [
          {
            field: 'priority',
            operator: 'equals',
            value: 'high'
          }
        ]
      },
      actions: [
        {
          id: 'action-1',
          type: 'notify',
          config: {
            recipients: ['user-456'],
            message: 'High priority task created'
          }
        }
      ]
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createRule', () => {
    it('should create automation rule successfully', async () => {
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const saveSpy = vi.spyOn(automationService as any, 'saveRule').mockResolvedValue(undefined);

      const rule = await automationService.createRule(mockRuleData);

      expect(rule.id).toMatch(/^rule_\d+_[a-z0-9]+$/);
      expect(rule.name).toBe(mockRuleData.name);
      expect(rule.organizationId).toBe(mockRuleData.organizationId);
      expect(rule.metadata.createdBy).toBe(mockRuleData.organizationId);
      expect(rule.metadata.triggerCount).toBe(0);
      expect(validateSpy).toHaveBeenCalledWith(rule);
      expect(saveSpy).toHaveBeenCalledWith(rule);
    });

    it('should initialize SLA monitoring for rules with SLA config', async () => {
      const ruleWithSLA = {
        ...mockRuleData,
        slaConfig: {
          name: 'Test SLA',
          enabled: true,
          conditions: [
            {
              field: 'createdAt',
              threshold: 240,
              operator: 'greater_than' as const
            }
          ],
          escalationRules: []
        }
      };

      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const saveSpy = vi.spyOn(automationService as any, 'saveRule').mockResolvedValue(undefined);
      const slaInitSpy = vi.spyOn((automationService as any).automationEngine, 'initializeSLAMonitoring').mockResolvedValue(undefined);

      await automationService.createRule(ruleWithSLA);

      expect(slaInitSpy).toHaveBeenCalled();
    });

    it('should initialize scheduled jobs for schedule rules', async () => {
      const scheduleRule = {
        ...mockRuleData,
        trigger: {
          type: 'schedule' as const,
          schedule: '0 9 * * 1-5',
          conditions: []
        }
      };

      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const saveSpy = vi.spyOn(automationService as any, 'saveRule').mockResolvedValue(undefined);
      const scheduleInitSpy = vi.spyOn((automationService as any).automationEngine, 'initializeScheduledJobs').mockResolvedValue(undefined);

      await automationService.createRule(scheduleRule);

      expect(scheduleInitSpy).toHaveBeenCalled();
    });

    it('should throw error if validation fails', async () => {
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockRejectedValue(new Error('Validation failed'));

      await expect(automationService.createRule(mockRuleData))
        .rejects.toThrow('Validation failed');
    });
  });

  describe('updateRule', () => {
    it('should update automation rule successfully', async () => {
      const existingRule: AutomationRule = {
        ...mockRuleData,
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 5,
          successCount: 4,
          failureCount: 1
        }
      };

      const getRuleSpy = vi.spyOn(automationService, 'getRuleById').mockResolvedValue(existingRule);
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const saveSpy = vi.spyOn(automationService as any, 'saveRule').mockResolvedValue(undefined);

      const updates = { name: 'Updated Rule Name' };
      const updatedRule = await automationService.updateRule('rule-123', updates);

      expect(updatedRule.name).toBe('Updated Rule Name');
      expect(updatedRule.id).toBe('rule-123');
      expect(updatedRule.metadata.triggerCount).toBe(5); // Preserved
      expect(updatedRule.metadata.updatedAt).not.toBe(existingRule.metadata.updatedAt);
      expect(getRuleSpy).toHaveBeenCalledWith('rule-123');
      expect(validateSpy).toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should throw error if rule not found', async () => {
      const getRuleSpy = vi.spyOn(automationService, 'getRuleById').mockResolvedValue(null);

      await expect(automationService.updateRule('non-existent', {}))
        .rejects.toThrow('Rule not found');
    });

    it('should update scheduled jobs when trigger changes', async () => {
      const existingRule: AutomationRule = {
        ...mockRuleData,
        id: 'rule-123',
        trigger: {
          type: 'schedule',
          schedule: '0 9 * * 1-5',
          conditions: []
        },
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      const getRuleSpy = vi.spyOn(automationService, 'getRuleById').mockResolvedValue(existingRule);
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const saveSpy = vi.spyOn(automationService as any, 'saveRule').mockResolvedValue(undefined);
      const removeJobsSpy = vi.spyOn((automationService as any).automationEngine, 'removeScheduledJobs').mockResolvedValue(undefined);
      const initJobsSpy = vi.spyOn((automationService as any).automationEngine, 'initializeScheduledJobs').mockResolvedValue(undefined);

      const updates = {
        trigger: {
          type: 'schedule' as const,
          schedule: '0 10 * * 1-5', // Different schedule
          conditions: []
        }
      };

      await automationService.updateRule('rule-123', updates);

      expect(removeJobsSpy).toHaveBeenCalledWith('rule-123');
      expect(initJobsSpy).toHaveBeenCalled();
    });
  });

  describe('deleteRule', () => {
    it('should delete automation rule successfully', async () => {
      const existingRule: AutomationRule = {
        ...mockRuleData,
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      const getRuleSpy = vi.spyOn(automationService, 'getRuleById').mockResolvedValue(existingRule);
      const removeJobsSpy = vi.spyOn((automationService as any).automationEngine, 'removeScheduledJobs').mockResolvedValue(undefined);
      const deleteSpy = vi.spyOn(automationService as any, 'deleteRuleFromDatabase').mockResolvedValue(undefined);

      await automationService.deleteRule('rule-123');

      expect(getRuleSpy).toHaveBeenCalledWith('rule-123');
      expect(removeJobsSpy).toHaveBeenCalledWith('rule-123');
      expect(deleteSpy).toHaveBeenCalledWith('rule-123');
    });

    it('should throw error if rule not found', async () => {
      const getRuleSpy = vi.spyOn(automationService, 'getRuleById').mockResolvedValue(null);

      await expect(automationService.deleteRule('non-existent'))
        .rejects.toThrow('Rule not found');
    });
  });

  describe('triggerEvent', () => {
    it('should trigger automation rules for event', async () => {
      const evaluateRulesSpy = vi.spyOn((automationService as any).automationEngine, 'evaluateRules').mockResolvedValue(undefined);

      const eventData = { taskId: 'task-123', priority: 'high' };
      await automationService.triggerEvent(AUTOMATION_EVENTS.TASK_CREATED, eventData, 'org-789', 'user-456');

      expect(evaluateRulesSpy).toHaveBeenCalledWith({
        event: AUTOMATION_EVENTS.TASK_CREATED,
        data: eventData,
        organizationId: 'org-789',
        userId: 'user-456',
        timestamp: expect.any(String)
      });
    });
  });

  describe('testRule', () => {
    it('should test rule successfully', async () => {
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockResolvedValue(undefined);
      const simulateSpy = vi.spyOn(automationService as any, 'simulateRuleExecution').mockResolvedValue({
        conditionsEvaluated: true,
        actionsToExecute: mockRuleData.actions
      });

      const testData = { priority: 'high' };
      const result = await automationService.testRule(mockRuleData, testData);

      expect(result.success).toBe(true);
      expect(result.results).toBeDefined();
      expect(validateSpy).toHaveBeenCalled();
      expect(simulateSpy).toHaveBeenCalled();
    });

    it('should handle test rule validation errors', async () => {
      const validateSpy = vi.spyOn(automationService as any, 'validateRule').mockRejectedValue(new Error('Invalid rule'));

      const testData = { priority: 'high' };
      const result = await automationService.testRule(mockRuleData, testData);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid rule');
    });
  });

  describe('getAvailableEvents', () => {
    it('should return available events', () => {
      const events = automationService.getAvailableEvents();

      expect(events).toBeInstanceOf(Array);
      expect(events.length).toBeGreaterThan(0);
      expect(events[0]).toHaveProperty('event');
      expect(events[0]).toHaveProperty('description');
      
      const eventNames = events.map(e => e.event);
      expect(eventNames).toContain(AUTOMATION_EVENTS.TASK_CREATED);
      expect(eventNames).toContain(AUTOMATION_EVENTS.TASK_COMPLETED);
      expect(eventNames).toContain(AUTOMATION_EVENTS.PROJECT_CREATED);
    });
  });

  describe('getAvailableActions', () => {
    it('should return available actions', () => {
      const actions = automationService.getAvailableActions();

      expect(actions).toBeInstanceOf(Array);
      expect(actions.length).toBeGreaterThan(0);
      expect(actions[0]).toHaveProperty('type');
      expect(actions[0]).toHaveProperty('description');
      expect(actions[0]).toHaveProperty('configSchema');
      
      const actionTypes = actions.map(a => a.type);
      expect(actionTypes).toContain('notify');
      expect(actionTypes).toContain('update_field');
      expect(actionTypes).toContain('create_task');
      expect(actionTypes).toContain('send_webhook');
    });
  });

  describe('validateRule', () => {
    it('should validate valid rule', async () => {
      const validRule: AutomationRule = {
        ...mockRuleData,
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(validRule))
        .resolves.toBeUndefined();
    });

    it('should reject rule without name', async () => {
      const invalidRule = {
        ...mockRuleData,
        name: '',
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('Rule name and organization ID are required');
    });

    it('should reject rule without trigger', async () => {
      const invalidRule = {
        ...mockRuleData,
        trigger: undefined,
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('Rule trigger is required');
    });

    it('should reject event trigger without event name', async () => {
      const invalidRule = {
        ...mockRuleData,
        trigger: {
          type: 'event' as const,
          conditions: []
        },
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('Event trigger requires event name');
    });

    it('should reject schedule trigger without cron expression', async () => {
      const invalidRule = {
        ...mockRuleData,
        trigger: {
          type: 'schedule' as const,
          conditions: []
        },
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('Schedule trigger requires cron expression');
    });

    it('should reject rule without actions', async () => {
      const invalidRule = {
        ...mockRuleData,
        actions: [],
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('Rule must have at least one action');
    });

    it('should reject SLA config without conditions', async () => {
      const invalidRule = {
        ...mockRuleData,
        slaConfig: {
          name: 'Test SLA',
          enabled: true,
          conditions: [],
          escalationRules: []
        },
        id: 'rule-123',
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      await expect((automationService as any).validateRule(invalidRule))
        .rejects.toThrow('SLA config requires conditions');
    });
  });

  describe('generateRuleId', () => {
    it('should generate unique rule IDs', () => {
      const id1 = (automationService as any).generateRuleId();
      const id2 = (automationService as any).generateRuleId();
      
      expect(id1).toMatch(/^rule_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^rule_\d+_[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });
  });
});