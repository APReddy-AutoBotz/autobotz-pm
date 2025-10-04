import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { SLAMonitor } from '../sla-monitor.js';
import { AutomationRule, SLAConfig } from '../types.js';

// Mock dependencies
vi.mock('../../lib/logger.js');

describe('SLAMonitor', () => {
  let slaMonitor: SLAMonitor;
  let mockRule: AutomationRule;
  let mockSLAConfig: SLAConfig;

  beforeEach(() => {
    slaMonitor = new SLAMonitor();
    
    mockSLAConfig = {
      name: 'Task Resolution SLA',
      enabled: true,
      conditions: [
        {
          field: 'priority',
          threshold: 240, // 4 hours in minutes
          operator: 'greater_than'
        }
      ],
      escalationRules: [
        {
          level: 1,
          delay: 60, // 1 hour
          actions: [
            {
              id: 'escalation-1',
              type: 'notify',
              config: {
                recipients: ['manager@example.com'],
                message: 'SLA breach - Level 1 escalation'
              }
            }
          ]
        }
      ]
    };

    mockRule = {
      id: 'rule-123',
      name: 'SLA Rule',
      organizationId: 'org-789',
      enabled: true,
      trigger: {
        type: 'sla_breach',
        conditions: []
      },
      actions: [],
      slaConfig: mockSLAConfig,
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
    slaMonitor.cleanup();
  });

  describe('addSLARule', () => {
    it('should add SLA rule for monitoring', async () => {
      const storeSpy = vi.spyOn(slaMonitor as any, 'storeSLAConfiguration').mockResolvedValue(undefined);
      
      await slaMonitor.addSLARule(mockRule);
      
      expect(storeSpy).toHaveBeenCalledWith(mockRule);
    });

    it('should skip disabled SLA config', async () => {
      const disabledRule = {
        ...mockRule,
        slaConfig: {
          ...mockSLAConfig,
          enabled: false
        }
      };

      const storeSpy = vi.spyOn(slaMonitor as any, 'storeSLAConfiguration').mockResolvedValue(undefined);
      
      await slaMonitor.addSLARule(disabledRule);
      
      expect(storeSpy).not.toHaveBeenCalled();
    });

    it('should skip rule without SLA config', async () => {
      const ruleWithoutSLA = {
        ...mockRule,
        slaConfig: undefined
      };

      const storeSpy = vi.spyOn(slaMonitor as any, 'storeSLAConfiguration').mockResolvedValue(undefined);
      
      await slaMonitor.addSLARule(ruleWithoutSLA);
      
      expect(storeSpy).not.toHaveBeenCalled();
    });
  });

  describe('startSLATracking', () => {
    it('should start tracking SLA for entity', async () => {
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(mockRule);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);

      const entityData = {
        id: 'task-123',
        priority: 'high',
        createdAt: '2023-01-01T10:00:00Z'
      };

      await slaMonitor.startSLATracking(
        mockRule.id,
        'task-123',
        'task',
        entityData,
        'org-789'
      );

      expect(getSLARuleSpy).toHaveBeenCalledWith(mockRule.id);
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should skip tracking if rule not found', async () => {
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(null);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);

      await slaMonitor.startSLATracking(
        'non-existent-rule',
        'task-123',
        'task',
        {},
        'org-789'
      );

      expect(getSLARuleSpy).toHaveBeenCalledWith('non-existent-rule');
      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should skip tracking if rule has no SLA config', async () => {
      const ruleWithoutSLA = {
        ...mockRule,
        slaConfig: undefined
      };
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(ruleWithoutSLA);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);

      await slaMonitor.startSLATracking(
        mockRule.id,
        'task-123',
        'task',
        {},
        'org-789'
      );

      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  describe('stopSLATracking', () => {
    it('should stop tracking for resolved entity', async () => {
      // First start tracking
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(mockRule);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);
      const updateSpy = vi.spyOn(slaMonitor as any, 'updateSLATracker').mockResolvedValue(undefined);

      await slaMonitor.startSLATracking(
        mockRule.id,
        'task-123',
        'task',
        { priority: 'high' },
        'org-789'
      );

      // Then stop tracking
      await slaMonitor.stopSLATracking('task-123', 'task', 'resolved');

      expect(updateSpy).toHaveBeenCalled();
    });

    it('should stop tracking for cancelled entity', async () => {
      // First start tracking
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(mockRule);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);
      const updateSpy = vi.spyOn(slaMonitor as any, 'updateSLATracker').mockResolvedValue(undefined);

      await slaMonitor.startSLATracking(
        mockRule.id,
        'task-123',
        'task',
        { priority: 'high' },
        'org-789'
      );

      // Then stop tracking
      await slaMonitor.stopSLATracking('task-123', 'task', 'cancelled');

      expect(updateSpy).toHaveBeenCalled();
    });
  });

  describe('updateSLATracking', () => {
    it('should update entity data and recalculate threshold', async () => {
      // First start tracking
      const getSLARuleSpy = vi.spyOn(slaMonitor as any, 'getSLARule').mockResolvedValue(mockRule);
      const saveSpy = vi.spyOn(slaMonitor as any, 'saveSLATracker').mockResolvedValue(undefined);
      const updateSpy = vi.spyOn(slaMonitor as any, 'updateSLATracker').mockResolvedValue(undefined);

      await slaMonitor.startSLATracking(
        mockRule.id,
        'task-123',
        'task',
        { priority: 'high' },
        'org-789'
      );

      // Update with new data
      const updatedData = { priority: 'low' };
      await slaMonitor.updateSLATracking('task-123', 'task', updatedData);

      expect(updateSpy).toHaveBeenCalled();
    });
  });

  describe('calculateThresholdTime', () => {
    it('should calculate threshold time correctly', () => {
      const conditions = [
        {
          field: 'priority',
          threshold: 240, // 4 hours
          operator: 'greater_than' as const
        }
      ];
      const entityData = { priority: 'high' };
      const startTime = '2023-01-01T10:00:00Z';

      const thresholdTime = (slaMonitor as any).calculateThresholdTime(conditions, entityData, startTime);
      
      expect(thresholdTime).toBe('2023-01-01T14:00:00.000Z'); // 4 hours later
    });

    it('should handle multiple conditions', () => {
      const conditions = [
        {
          field: 'priority',
          threshold: 240, // 4 hours
          operator: 'greater_than' as const
        },
        {
          field: 'type',
          threshold: 480, // 8 hours
          operator: 'less_than' as const
        }
      ];
      const entityData = { priority: 'high', type: 'bug' };
      const startTime = '2023-01-01T10:00:00Z';

      const thresholdTime = (slaMonitor as any).calculateThresholdTime(conditions, entityData, startTime);
      
      expect(thresholdTime).toBe('2023-01-01T18:00:00.000Z'); // 8 hours later (max threshold)
    });
  });

  describe('getFieldValue', () => {
    it('should get simple field value', () => {
      const data = { priority: 'high', status: 'open' };
      const value = (slaMonitor as any).getFieldValue('priority', data);
      
      expect(value).toBe('high');
    });

    it('should get nested field value', () => {
      const data = {
        task: {
          details: {
            priority: 'high'
          }
        }
      };
      const value = (slaMonitor as any).getFieldValue('task.details.priority', data);
      
      expect(value).toBe('high');
    });

    it('should return undefined for non-existent field', () => {
      const data = { priority: 'high' };
      const value = (slaMonitor as any).getFieldValue('nonexistent', data);
      
      expect(value).toBeUndefined();
    });
  });

  describe('getSLAStatistics', () => {
    it('should return SLA statistics for organization', async () => {
      // Mock some trackers
      const mockTrackers = new Map();
      mockTrackers.set('tracker-1', {
        organizationId: 'org-789',
        status: 'active'
      });
      mockTrackers.set('tracker-2', {
        organizationId: 'org-789',
        status: 'breached'
      });
      mockTrackers.set('tracker-3', {
        organizationId: 'org-789',
        status: 'resolved',
        startTime: '2023-01-01T10:00:00Z'
      });
      mockTrackers.set('tracker-4', {
        organizationId: 'other-org',
        status: 'active'
      });

      (slaMonitor as any).slaTrackers = mockTrackers;

      const stats = await slaMonitor.getSLAStatistics('org-789');

      expect(stats.totalTracked).toBe(3);
      expect(stats.activeTrackers).toBe(1);
      expect(stats.breachedTrackers).toBe(1);
      expect(stats.resolvedTrackers).toBe(1);
      expect(stats.averageResolutionTime).toBeGreaterThan(0);
    });

    it('should return zero statistics for organization with no trackers', async () => {
      const stats = await slaMonitor.getSLAStatistics('empty-org');

      expect(stats.totalTracked).toBe(0);
      expect(stats.activeTrackers).toBe(0);
      expect(stats.breachedTrackers).toBe(0);
      expect(stats.resolvedTrackers).toBe(0);
      expect(stats.averageResolutionTime).toBe(0);
    });
  });

  describe('handleSLABreach', () => {
    it('should handle SLA breach and trigger events', async () => {
      const mockAutomationEngine = {
        evaluateRules: vi.fn().mockResolvedValue(undefined)
      };
      slaMonitor.setAutomationEngine(mockAutomationEngine as any);

      const mockTracker = {
        id: 'tracker-123',
        ruleId: 'rule-123',
        entityId: 'task-123',
        entityType: 'task',
        slaConfig: mockSLAConfig,
        startTime: '2023-01-01T10:00:00Z',
        thresholdTime: '2023-01-01T14:00:00Z',
        status: 'active',
        escalationLevel: 0,
        organizationId: 'org-789',
        metadata: {}
      };

      const updateSpy = vi.spyOn(slaMonitor as any, 'updateSLATracker').mockResolvedValue(undefined);

      await (slaMonitor as any).handleSLABreach(mockTracker);

      expect(mockTracker.status).toBe('breached');
      expect(mockAutomationEngine.evaluateRules).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'sla.breach',
          organizationId: 'org-789'
        })
      );
      expect(updateSpy).toHaveBeenCalledWith(mockTracker);
    });
  });

  describe('executeEscalation', () => {
    it('should execute escalation actions', async () => {
      const mockAutomationEngine = {
        evaluateRules: vi.fn().mockResolvedValue(undefined)
      };
      slaMonitor.setAutomationEngine(mockAutomationEngine as any);

      const mockTracker = {
        id: 'tracker-123',
        ruleId: 'rule-123',
        entityId: 'task-123',
        entityType: 'task',
        slaConfig: mockSLAConfig,
        status: 'breached',
        escalationLevel: 0,
        organizationId: 'org-789'
      };

      const escalationRule = {
        level: 1,
        delay: 60,
        actions: [
          {
            id: 'action-1',
            type: 'notify' as const,
            config: {
              recipients: ['manager@example.com'],
              message: 'Escalation required'
            }
          }
        ]
      };

      // Add tracker to internal map
      (slaMonitor as any).slaTrackers.set(mockTracker.id, mockTracker);

      const updateSpy = vi.spyOn(slaMonitor as any, 'updateSLATracker').mockResolvedValue(undefined);

      await (slaMonitor as any).executeEscalation(mockTracker, escalationRule);

      expect(mockTracker.escalationLevel).toBe(1);
      expect(mockAutomationEngine.evaluateRules).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'sla.escalation',
          organizationId: 'org-789'
        })
      );
      expect(updateSpy).toHaveBeenCalledWith(mockTracker);
    });

    it('should skip escalation if tracker is no longer breached', async () => {
      const mockAutomationEngine = {
        evaluateRules: vi.fn().mockResolvedValue(undefined)
      };
      slaMonitor.setAutomationEngine(mockAutomationEngine as any);

      const mockTracker = {
        id: 'tracker-123',
        status: 'resolved' // No longer breached
      };

      const escalationRule = {
        level: 1,
        delay: 60,
        actions: []
      };

      // Add tracker to internal map
      (slaMonitor as any).slaTrackers.set(mockTracker.id, mockTracker);

      await (slaMonitor as any).executeEscalation(mockTracker, escalationRule);

      expect(mockAutomationEngine.evaluateRules).not.toHaveBeenCalled();
    });
  });

  describe('generateTrackerId', () => {
    it('should generate unique tracker IDs', () => {
      const id1 = (slaMonitor as any).generateTrackerId();
      const id2 = (slaMonitor as any).generateTrackerId();
      
      expect(id1).toMatch(/^sla_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^sla_\d+_[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });
  });

  describe('cleanup', () => {
    it('should stop monitoring and clear trackers', async () => {
      // Add some trackers
      (slaMonitor as any).slaTrackers.set('tracker-1', { id: 'tracker-1' });
      (slaMonitor as any).slaTrackers.set('tracker-2', { id: 'tracker-2' });

      await slaMonitor.cleanup();

      expect((slaMonitor as any).slaTrackers.size).toBe(0);
      expect((slaMonitor as any).checkInterval).toBeNull();
    });
  });
});