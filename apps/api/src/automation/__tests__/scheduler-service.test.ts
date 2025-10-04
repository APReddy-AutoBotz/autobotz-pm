import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { SchedulerService } from '../scheduler-service.js';
import { AutomationRule, AUTOMATION_EVENTS } from '../types.js';

// Mock node-cron
vi.mock('node-cron', () => ({
  default: {
    schedule: vi.fn().mockReturnValue({
      start: vi.fn(),
      stop: vi.fn(),
      destroy: vi.fn()
    }),
    validate: vi.fn().mockReturnValue(true)
  }
}));

// Mock dependencies
vi.mock('../../lib/logger.js');

describe('SchedulerService', () => {
  let schedulerService: SchedulerService;
  let mockRule: AutomationRule;

  beforeEach(() => {
    schedulerService = new SchedulerService();
    mockRule = {
      id: 'rule-123',
      name: 'Test Scheduled Rule',
      organizationId: 'org-789',
      enabled: true,
      trigger: {
        type: 'schedule',
        schedule: '0 9 * * 1-5', // Every weekday at 9 AM
        conditions: []
      },
      actions: [
        {
          id: 'action-1',
          type: 'notify',
          config: {
            recipients: ['user-456'],
            message: 'Daily reminder'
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
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('scheduleRule', () => {
    it('should schedule a rule successfully', async () => {
      const cron = await import('node-cron');
      
      await schedulerService.scheduleRule(mockRule);

      expect(cron.default.validate).toHaveBeenCalledWith('0 9 * * 1-5');
      expect(cron.default.schedule).toHaveBeenCalledWith(
        '0 9 * * 1-5',
        expect.any(Function),
        expect.objectContaining({
          scheduled: true,
          timezone: 'UTC'
        })
      );
    });

    it('should throw error for non-schedule rule', async () => {
      const nonScheduleRule = {
        ...mockRule,
        trigger: {
          type: 'event' as const,
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        }
      };

      await expect(schedulerService.scheduleRule(nonScheduleRule))
        .rejects.toThrow('Rule is not a scheduled rule');
    });

    it('should throw error for invalid cron expression', async () => {
      const cron = await import('node-cron');
      cron.default.validate.mockReturnValue(false);

      const invalidRule = {
        ...mockRule,
        trigger: {
          ...mockRule.trigger,
          schedule: 'invalid-cron'
        }
      };

      await expect(schedulerService.scheduleRule(invalidRule))
        .rejects.toThrow('Invalid cron expression: invalid-cron');
    });

    it('should remove existing job before creating new one', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      // Schedule rule twice
      await schedulerService.scheduleRule(mockRule);
      await schedulerService.scheduleRule(mockRule);

      expect(mockTask.stop).toHaveBeenCalled();
      expect(mockTask.destroy).toHaveBeenCalled();
      expect(cron.default.schedule).toHaveBeenCalledTimes(2);
    });
  });

  describe('unscheduleRule', () => {
    it('should unschedule a rule successfully', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      // Schedule then unschedule
      await schedulerService.scheduleRule(mockRule);
      await schedulerService.unscheduleRule(mockRule.id);

      expect(mockTask.stop).toHaveBeenCalled();
      expect(mockTask.destroy).toHaveBeenCalled();
    });

    it('should handle unscheduling non-existent rule gracefully', async () => {
      await expect(schedulerService.unscheduleRule('non-existent-rule'))
        .resolves.toBeUndefined();
    });
  });

  describe('toggleScheduledRule', () => {
    it('should enable scheduled rule', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      await schedulerService.scheduleRule(mockRule);
      await schedulerService.toggleScheduledRule(mockRule.id, true);

      expect(mockTask.start).toHaveBeenCalled();
    });

    it('should disable scheduled rule', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      await schedulerService.scheduleRule(mockRule);
      await schedulerService.toggleScheduledRule(mockRule.id, false);

      expect(mockTask.stop).toHaveBeenCalled();
    });

    it('should handle toggling non-existent rule gracefully', async () => {
      await expect(schedulerService.toggleScheduledRule('non-existent-rule', true))
        .resolves.toBeUndefined();
    });
  });

  describe('executeScheduledRule', () => {
    it('should execute scheduled rule with automation engine', async () => {
      const mockAutomationEngine = {
        evaluateRules: vi.fn().mockResolvedValue(undefined)
      };
      schedulerService.setAutomationEngine(mockAutomationEngine as any);

      await (schedulerService as any).executeScheduledRule(mockRule);

      expect(mockAutomationEngine.evaluateRules).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'schedule.triggered',
          organizationId: mockRule.organizationId,
          data: expect.objectContaining({
            ruleId: mockRule.id,
            trigger: 'schedule'
          })
        })
      );
    });

    it('should handle execution errors gracefully', async () => {
      const mockAutomationEngine = {
        evaluateRules: vi.fn().mockRejectedValue(new Error('Execution failed'))
      };
      schedulerService.setAutomationEngine(mockAutomationEngine as any);

      // Should not throw
      await expect((schedulerService as any).executeScheduledRule(mockRule))
        .resolves.toBeUndefined();
    });

    it('should handle missing automation engine', async () => {
      // Should not throw
      await expect((schedulerService as any).executeScheduledRule(mockRule))
        .resolves.toBeUndefined();
    });
  });

  describe('validateCronExpression', () => {
    it('should validate correct cron expression', () => {
      const result = schedulerService.validateCronExpression('0 9 * * 1-5');
      expect(result.valid).toBe(true);
    });

    it('should reject invalid cron expression', async () => {
      const cron = await import('node-cron');
      cron.default.validate.mockReturnValue(false);

      const result = schedulerService.validateCronExpression('invalid');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Invalid cron expression format');
    });

    it('should handle validation errors', async () => {
      const cron = await import('node-cron');
      cron.default.validate.mockImplementation(() => {
        throw new Error('Validation error');
      });

      const result = schedulerService.validateCronExpression('0 9 * * 1-5');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Validation error');
    });
  });

  describe('getCronExamples', () => {
    it('should return cron expression examples', () => {
      const examples = schedulerService.getCronExamples();
      
      expect(examples).toBeInstanceOf(Array);
      expect(examples.length).toBeGreaterThan(0);
      expect(examples[0]).toHaveProperty('expression');
      expect(examples[0]).toHaveProperty('description');
    });

    it('should include common cron patterns', () => {
      const examples = schedulerService.getCronExamples();
      const expressions = examples.map(e => e.expression);
      
      expect(expressions).toContain('0 9 * * 1-5'); // Weekdays at 9 AM
      expect(expressions).toContain('*/15 * * * *'); // Every 15 minutes
      expect(expressions).toContain('0 0 * * 0'); // Every Sunday at midnight
    });
  });

  describe('getJobStatus', () => {
    it('should return job status for scheduled rule', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      await schedulerService.scheduleRule(mockRule);
      const status = await schedulerService.getJobStatus(mockRule.id);

      expect(status.scheduled).toBe(true);
      expect(status.enabled).toBe(false); // Default from mock
    });

    it('should return job status for non-scheduled rule', async () => {
      const status = await schedulerService.getJobStatus('non-existent-rule');

      expect(status.scheduled).toBe(false);
      expect(status.enabled).toBe(false);
    });
  });

  describe('cleanup', () => {
    it('should stop all scheduled jobs', async () => {
      const cron = await import('node-cron');
      const mockTask = {
        start: vi.fn(),
        stop: vi.fn(),
        destroy: vi.fn()
      };
      cron.default.schedule.mockReturnValue(mockTask);

      await schedulerService.scheduleRule(mockRule);
      await schedulerService.cleanup();

      expect(mockTask.stop).toHaveBeenCalled();
      expect(mockTask.destroy).toHaveBeenCalled();
    });
  });

  describe('getNextRunTime', () => {
    it('should calculate next run time', () => {
      const nextRun = (schedulerService as any).getNextRunTime('0 9 * * 1-5');
      
      expect(nextRun).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });

    it('should handle invalid cron expression gracefully', () => {
      const nextRun = (schedulerService as any).getNextRunTime('invalid');
      
      expect(nextRun).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });
});