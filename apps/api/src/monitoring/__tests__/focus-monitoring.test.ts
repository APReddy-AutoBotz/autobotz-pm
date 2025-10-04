import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { FocusMonitoringService, FocusEvent } from '../focus-monitoring';

describe('FocusMonitoringService', () => {
  let service: FocusMonitoringService;
  let mockEvents: FocusEvent[];

  beforeEach(() => {
    service = new FocusMonitoringService();
    mockEvents = [
      {
        timestamp: Date.now() - 1000,
        type: 'focus',
        element: 'input#email',
        component: 'LoginForm',
        cause: 'user',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        sessionId: 'session-123',
        url: 'https://app.autobotz.com/login'
      },
      {
        timestamp: Date.now() - 500,
        type: 'focus_loss',
        element: 'input#email',
        component: 'LoginForm',
        cause: 'rerender',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        sessionId: 'session-123',
        url: 'https://app.autobotz.com/login'
      },
      {
        timestamp: Date.now() - 200,
        type: 'restoration',
        element: 'input#email',
        component: 'LoginForm',
        cause: 'script',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        sessionId: 'session-123',
        url: 'https://app.autobotz.com/login'
      }
    ];
  });

  afterEach(() => {
    service.destroy();
  });

  describe('recordFocusEvents', () => {
    it('should accept valid focus events', async () => {
      const batch = { events: mockEvents };
      
      await expect(service.recordFocusEvents(batch)).resolves.not.toThrow();
    });

    it('should reject invalid focus events', async () => {
      const invalidBatch = {
        events: [
          {
            timestamp: 'invalid',
            type: 'invalid_type',
            element: 'input#email'
          }
        ]
      };
      
      await expect(service.recordFocusEvents(invalidBatch as any)).rejects.toThrow();
    });

    it('should validate required fields', async () => {
      const incompleteEvent = {
        events: [
          {
            timestamp: Date.now(),
            type: 'focus'
            // missing required fields
          }
        ]
      };
      
      await expect(service.recordFocusEvents(incompleteEvent as any)).rejects.toThrow();
    });
  });

  describe('getFocusHealth', () => {
    it('should return health report with correct structure', async () => {
      // Record some events first
      await service.recordFocusEvents({ events: mockEvents });
      
      const health = await service.getFocusHealth();
      
      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('focusLossRate');
      expect(health).toHaveProperty('restorationRate');
      expect(health).toHaveProperty('errorRate');
      expect(health).toHaveProperty('totalEvents');
      expect(health).toHaveProperty('activeUsers');
      expect(health).toHaveProperty('affectedComponents');
      expect(health).toHaveProperty('timestamp');
      
      expect(['healthy', 'degraded', 'unhealthy']).toContain(health.overall);
      expect(typeof health.focusLossRate).toBe('number');
      expect(typeof health.restorationRate).toBe('number');
      expect(typeof health.errorRate).toBe('number');
    });

    it('should calculate focus loss rate correctly', async () => {
      const testEvents = [
        { ...mockEvents[0], type: 'focus' as const },
        { ...mockEvents[1], type: 'focus_loss' as const },
        { ...mockEvents[2], type: 'focus' as const }
      ];
      
      await service.recordFocusEvents({ events: testEvents });
      
      const health = await service.getFocusHealth();
      
      // 1 focus_loss out of 3 total events = 33.33%
      expect(health.focusLossRate).toBeCloseTo(0.333, 2);
    });

    it('should calculate restoration success rate correctly', async () => {
      const testEvents = [
        { ...mockEvents[0], type: 'focus_loss' as const },
        { ...mockEvents[1], type: 'focus_loss' as const },
        { ...mockEvents[2], type: 'restoration' as const }
      ];
      
      await service.recordFocusEvents({ events: testEvents });
      
      const health = await service.getFocusHealth();
      
      // 1 restoration out of 2 focus_loss events = 50%
      expect(health.restorationRate).toBe(0.5);
    });

    it('should identify affected components', async () => {
      const testEvents = [
        { ...mockEvents[0], component: 'LoginForm', type: 'focus_loss' as const },
        { ...mockEvents[1], component: 'SearchForm', type: 'focus_loss' as const }
      ];
      
      await service.recordFocusEvents({ events: testEvents });
      
      const health = await service.getFocusHealth();
      
      expect(health.affectedComponents).toContain('LoginForm');
      expect(health.affectedComponents).toContain('SearchForm');
    });
  });

  describe('getMetrics', () => {
    it('should return metrics with correct structure', async () => {
      await service.recordFocusEvents({ events: mockEvents });
      
      const timeRange = {
        start: new Date(Date.now() - 60000),
        end: new Date()
      };
      
      const metrics = await service.getMetrics(timeRange);
      
      expect(metrics).toHaveProperty('totalEvents');
      expect(metrics).toHaveProperty('focusLossCount');
      expect(metrics).toHaveProperty('restorationCount');
      expect(metrics).toHaveProperty('errorCount');
      expect(metrics).toHaveProperty('browserBreakdown');
      expect(metrics).toHaveProperty('componentBreakdown');
      expect(metrics).toHaveProperty('timeSeriesData');
      expect(metrics).toHaveProperty('topIssues');
      
      expect(typeof metrics.totalEvents).toBe('number');
      expect(typeof metrics.browserBreakdown).toBe('object');
      expect(Array.isArray(metrics.topIssues)).toBe(true);
    });

    it('should group events by browser correctly', async () => {
      const chromeEvents = [
        { ...mockEvents[0], userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' },
        { ...mockEvents[1], userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' }
      ];
      
      const firefoxEvents = [
        { ...mockEvents[2], userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0' }
      ];
      
      await service.recordFocusEvents({ events: [...chromeEvents, ...firefoxEvents] });
      
      const timeRange = {
        start: new Date(Date.now() - 60000),
        end: new Date()
      };
      
      const metrics = await service.getMetrics(timeRange);
      
      expect(metrics.browserBreakdown.Chrome).toBe(2);
      expect(metrics.browserBreakdown.Firefox).toBe(1);
    });

    it('should identify top issues correctly', async () => {
      const issueEvents = Array.from({ length: 15 }, (_, i) => ({
        ...mockEvents[0],
        type: 'focus_loss' as const,
        component: 'ProblematicComponent',
        cause: 'rerender' as const,
        timestamp: Date.now() - i * 1000
      }));
      
      await service.recordFocusEvents({ events: issueEvents });
      
      const timeRange = {
        start: new Date(Date.now() - 60000),
        end: new Date()
      };
      
      const metrics = await service.getMetrics(timeRange);
      
      expect(metrics.topIssues.length).toBeGreaterThan(0);
      expect(metrics.topIssues[0].issue).toBe('ProblematicComponent:rerender');
      expect(metrics.topIssues[0].count).toBe(15);
      expect(metrics.topIssues[0].severity).toBe('high');
    });
  });

  describe('health status calculation', () => {
    it('should return healthy status for good metrics', async () => {
      const goodEvents = [
        { ...mockEvents[0], type: 'focus' as const },
        { ...mockEvents[1], type: 'focus' as const },
        { ...mockEvents[2], type: 'focus' as const }
      ];
      
      await service.recordFocusEvents({ events: goodEvents });
      
      const health = await service.getFocusHealth();
      
      expect(health.overall).toBe('healthy');
    });

    it('should return unhealthy status for high focus loss rate', async () => {
      const badEvents = Array.from({ length: 20 }, (_, i) => ({
        ...mockEvents[0],
        type: i % 2 === 0 ? 'focus_loss' as const : 'focus' as const,
        timestamp: Date.now() - i * 1000
      }));
      
      await service.recordFocusEvents({ events: badEvents });
      
      const health = await service.getFocusHealth();
      
      expect(health.overall).toBe('unhealthy');
    });

    it('should return degraded status for moderate issues', async () => {
      const moderateEvents = [
        ...Array.from({ length: 18 }, () => ({ ...mockEvents[0], type: 'focus' as const })),
        ...Array.from({ length: 2 }, () => ({ ...mockEvents[1], type: 'focus_loss' as const }))
      ];
      
      await service.recordFocusEvents({ events: moderateEvents });
      
      const health = await service.getFocusHealth();
      
      expect(health.overall).toBe('degraded');
    });
  });

  describe('event validation', () => {
    it('should accept all valid event types', async () => {
      const validTypes = ['focus', 'blur', 'focus_loss', 'restoration', 'error'] as const;
      
      for (const type of validTypes) {
        const event = { ...mockEvents[0], type };
        await expect(service.recordFocusEvents({ events: [event] })).resolves.not.toThrow();
      }
    });

    it('should accept all valid cause types', async () => {
      const validCauses = ['user', 'rerender', 'script', 'unknown'] as const;
      
      for (const cause of validCauses) {
        const event = { ...mockEvents[0], cause };
        await expect(service.recordFocusEvents({ events: [event] })).resolves.not.toThrow();
      }
    });

    it('should handle optional fields correctly', async () => {
      const minimalEvent = {
        timestamp: Date.now(),
        type: 'focus' as const,
        element: 'input#test',
        userAgent: 'test-agent',
        sessionId: 'test-session',
        url: 'https://test.com'
      };
      
      await expect(service.recordFocusEvents({ events: [minimalEvent] })).resolves.not.toThrow();
    });
  });
});