import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { AutomationEngine } from '../engine.js';
import { RuleEvaluationContext, AutomationRule, AUTOMATION_EVENTS } from '../types.js';

// Mock dependencies
vi.mock('../webhook-service.js');
vi.mock('../sla-monitor.js');
vi.mock('../scheduler-service.js');
vi.mock('../action-executor.js');
vi.mock('../../lib/logger.js');

describe('AutomationEngine', () => {
  let engine: AutomationEngine;
  let mockContext: RuleEvaluationContext;

  beforeEach(() => {
    engine = new AutomationEngine();
    mockContext = {
      event: AUTOMATION_EVENTS.TASK_CREATED,
      data: {
        id: 'task-123',
        title: 'Test Task',
        status: 'todo',
        priority: 'high',
        assigneeId: 'user-456'
      },
      organizationId: 'org-789',
      userId: 'user-456',
      timestamp: new Date().toISOString()
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('evaluateRules', () => {
    it('should evaluate rules for given context', async () => {
      const spy = vi.spyOn(engine as any, 'getRulesForEvent').mockResolvedValue([]);
      
      await engine.evaluateRules(mockContext);
      
      expect(spy).toHaveBeenCalledWith(mockContext.event, mockContext.organizationId);
    });

    it('should skip disabled rules', async () => {
      const disabledRule: AutomationRule = {
        id: 'rule-1',
        name: 'Disabled Rule',
        organizationId: 'org-789',
        enabled: false,
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [],
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      vi.spyOn(engine as any, 'getRulesForEvent').mockResolvedValue([disabledRule]);
      const executeSpy = vi.spyOn(engine as any, 'executeRule');
      
      await engine.evaluateRules(mockContext);
      
      expect(executeSpy).not.toHaveBeenCalled();
    });

    it('should execute enabled rules that match conditions', async () => {
      const enabledRule: AutomationRule = {
        id: 'rule-1',
        name: 'Enabled Rule',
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
        ],
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      vi.spyOn(engine as any, 'getRulesForEvent').mockResolvedValue([enabledRule]);
      vi.spyOn(engine as any, 'evaluateConditions').mockResolvedValue(true);
      const executeSpy = vi.spyOn(engine as any, 'executeRule').mockResolvedValue(undefined);
      
      await engine.evaluateRules(mockContext);
      
      expect(executeSpy).toHaveBeenCalledWith(enabledRule, mockContext);
    });
  });

  describe('evaluateConditions', () => {
    it('should return true for empty conditions', async () => {
      const result = await (engine as any).evaluateConditions([], mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate single condition correctly', async () => {
      const conditions = [
        {
          field: 'priority',
          operator: 'equals',
          value: 'high'
        }
      ];

      const result = await (engine as any).evaluateConditions(conditions, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate multiple AND conditions correctly', async () => {
      const conditions = [
        {
          field: 'priority',
          operator: 'equals',
          value: 'high'
        },
        {
          field: 'status',
          operator: 'equals',
          value: 'todo',
          logicalOperator: 'AND'
        }
      ];

      const result = await (engine as any).evaluateConditions(conditions, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate multiple OR conditions correctly', async () => {
      const conditions = [
        {
          field: 'priority',
          operator: 'equals',
          value: 'low'
        },
        {
          field: 'status',
          operator: 'equals',
          value: 'todo',
          logicalOperator: 'OR'
        }
      ];

      const result = await (engine as any).evaluateConditions(conditions, mockContext.data);
      expect(result).toBe(true);
    });
  });

  describe('evaluateCondition', () => {
    it('should evaluate equals operator correctly', () => {
      const condition = {
        field: 'priority',
        operator: 'equals' as const,
        value: 'high'
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate not_equals operator correctly', () => {
      const condition = {
        field: 'priority',
        operator: 'not_equals' as const,
        value: 'low'
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate contains operator correctly', () => {
      const condition = {
        field: 'title',
        operator: 'contains' as const,
        value: 'Test'
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate greater_than operator correctly', () => {
      const dataWithNumber = { ...mockContext.data, score: 85 };
      const condition = {
        field: 'score',
        operator: 'greater_than' as const,
        value: 80
      };

      const result = (engine as any).evaluateCondition(condition, dataWithNumber);
      expect(result).toBe(true);
    });

    it('should evaluate in operator correctly', () => {
      const condition = {
        field: 'priority',
        operator: 'in' as const,
        value: ['high', 'medium']
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(true);
    });

    it('should evaluate exists operator correctly', () => {
      const condition = {
        field: 'assigneeId',
        operator: 'exists' as const,
        value: null
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(true);
    });

    it('should handle unknown operator gracefully', () => {
      const condition = {
        field: 'priority',
        operator: 'unknown' as any,
        value: 'high'
      };

      const result = (engine as any).evaluateCondition(condition, mockContext.data);
      expect(result).toBe(false);
    });
  });

  describe('getFieldValue', () => {
    it('should get simple field value', () => {
      const result = (engine as any).getFieldValue('priority', mockContext.data);
      expect(result).toBe('high');
    });

    it('should get nested field value', () => {
      const nestedData = {
        task: {
          details: {
            priority: 'high'
          }
        }
      };

      const result = (engine as any).getFieldValue('task.details.priority', nestedData);
      expect(result).toBe('high');
    });

    it('should return undefined for non-existent field', () => {
      const result = (engine as any).getFieldValue('nonexistent', mockContext.data);
      expect(result).toBeUndefined();
    });

    it('should return undefined for non-existent nested field', () => {
      const result = (engine as any).getFieldValue('task.nonexistent.field', mockContext.data);
      expect(result).toBeUndefined();
    });
  });

  describe('generateExecutionId', () => {
    it('should generate unique execution IDs', () => {
      const id1 = (engine as any).generateExecutionId();
      const id2 = (engine as any).generateExecutionId();
      
      expect(id1).toMatch(/^exec_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^exec_\d+_[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });
  });

  describe('error handling', () => {
    it('should handle rule evaluation errors gracefully', async () => {
      const rule: AutomationRule = {
        id: 'rule-1',
        name: 'Test Rule',
        organizationId: 'org-789',
        enabled: true,
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [],
        metadata: {
          createdBy: 'user-1',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z',
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      vi.spyOn(engine as any, 'getRulesForEvent').mockResolvedValue([rule]);
      vi.spyOn(engine as any, 'evaluateConditions').mockRejectedValue(new Error('Evaluation error'));
      
      // Should not throw
      await expect(engine.evaluateRules(mockContext)).resolves.toBeUndefined();
    });

    it('should handle engine errors gracefully', async () => {
      vi.spyOn(engine as any, 'getRulesForEvent').mockRejectedValue(new Error('Database error'));
      
      // Should not throw
      await expect(engine.evaluateRules(mockContext)).resolves.toBeUndefined();
    });
  });
});