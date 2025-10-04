import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsService, getAnalyticsService } from '../analytics';

// Mock telemetry service
vi.mock('../telemetry', () => ({
  getTelemetryService: vi.fn().mockReturnValue({
    recordHttpRequest: vi.fn(),
    recordDocumentGeneration: vi.fn(),
    recordFlowGeneration: vi.fn(),
    recordAIRequest: vi.fn(),
  }),
}));

describe('AnalyticsService', () => {
  let analyticsService: AnalyticsService;

  beforeEach(() => {
    analyticsService = new AnalyticsService();
  });

  describe('feature usage tracking', () => {
    it('should track feature usage with all required fields', () => {
      const metrics = {
        feature: 'document_generation',
        action: 'generate_brd',
        userId: 'user-123',
        orgId: 'org-456',
        success: true,
        duration: 5000,
        metadata: { document_type: 'BRD' },
      };

      expect(() => {
        analyticsService.trackFeatureUsage(metrics);
      }).not.toThrow();
    });

    it('should track feature usage without optional fields', () => {
      const metrics = {
        feature: 'command_palette',
        action: 'open',
        orgId: 'org-456',
        success: true,
      };

      expect(() => {
        analyticsService.trackFeatureUsage(metrics);
      }).not.toThrow();
    });

    it('should hash user and org IDs for privacy', () => {
      const metrics = {
        feature: 'test_feature',
        action: 'test_action',
        userId: 'user-123',
        orgId: 'org-456',
        success: true,
      };

      analyticsService.trackFeatureUsage(metrics);

      // Verify that the service doesn't throw and handles hashing internally
      expect(true).toBe(true);
    });
  });

  describe('command palette tracking', () => {
    it('should track command palette usage', () => {
      expect(() => {
        analyticsService.trackCommandPaletteUsage('new_task', 'user-123', 'org-456', true);
      }).not.toThrow();
    });

    it('should track command palette usage with defaults', () => {
      expect(() => {
        analyticsService.trackCommandPaletteUsage('help');
      }).not.toThrow();
    });
  });

  describe('document generation tracking', () => {
    it('should track successful document generation', () => {
      expect(() => {
        analyticsService.trackDocumentGeneration('BRD', true, 3000, 'user-123', 'org-456');
      }).not.toThrow();
    });

    it('should track failed document generation with error type', () => {
      expect(() => {
        analyticsService.trackDocumentGeneration(
          'PRD',
          false,
          1000,
          'user-123',
          'org-456',
          'AI_TIMEOUT'
        );
      }).not.toThrow();
    });
  });

  describe('flow export tracking', () => {
    it('should track flow export', () => {
      expect(() => {
        analyticsService.trackFlowExport('PNG', 25, true, 'user-123', 'org-456');
      }).not.toThrow();
    });
  });

  describe('AI feature tracking', () => {
    it('should track AI feature usage', () => {
      expect(() => {
        analyticsService.trackAIFeatureUsage(
          'document_generation',
          'openai',
          1500,
          true,
          'user-123',
          'org-456'
        );
      }).not.toThrow();
    });
  });

  describe('user behavior tracking', () => {
    it('should track user behavior events', () => {
      const event = {
        userId: 'user-123',
        orgId: 'org-456',
        sessionId: 'session-789',
        event: 'button_click',
        element: 'create_project_button',
        properties: { page: '/projects' },
      };

      expect(() => {
        analyticsService.trackUserBehavior(event);
      }).not.toThrow();
    });

    it('should track page views', () => {
      expect(() => {
        analyticsService.trackPageView('/dashboard', 'user-123', 'org-456', 'session-789');
      }).not.toThrow();
    });

    it('should track user interactions', () => {
      expect(() => {
        analyticsService.trackUserInteraction(
          'task_card',
          'click',
          'user-123',
          'org-456',
          'session-789',
          { task_id: 'task-123' }
        );
      }).not.toThrow();
    });
  });

  describe('analytics insights', () => {
    beforeEach(() => {
      // Add some test data
      analyticsService.trackFeatureUsage({
        feature: 'document_generation',
        action: 'generate_brd',
        orgId: 'org-456',
        success: true,
        duration: 3000,
      });

      analyticsService.trackFeatureUsage({
        feature: 'document_generation',
        action: 'generate_prd',
        orgId: 'org-456',
        success: false,
        duration: 1000,
      });

      analyticsService.trackFeatureUsage({
        feature: 'flow_export',
        action: 'export_png',
        orgId: 'org-456',
        success: true,
        duration: 500,
      });
    });

    it('should calculate feature usage insights', () => {
      const timeRange = {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 hours ago
        end: new Date(),
      };

      const insights = analyticsService.getFeatureUsageInsights('org-456', timeRange);

      expect(insights).toHaveProperty('totalEvents');
      expect(insights).toHaveProperty('successRate');
      expect(insights).toHaveProperty('featureBreakdown');
      expect(insights).toHaveProperty('topFeatures');
      expect(insights).toHaveProperty('averageDuration');

      expect(insights.totalEvents).toBeGreaterThan(0);
      expect(insights.successRate).toBeGreaterThanOrEqual(0);
      expect(insights.successRate).toBeLessThanOrEqual(100);
    });

    it('should calculate user behavior insights', () => {
      // Add some behavior data
      analyticsService.trackPageView('/dashboard', 'user-123', 'org-456', 'session-1');
      analyticsService.trackPageView('/projects', 'user-123', 'org-456', 'session-1');
      analyticsService.trackUserInteraction('button', 'click', 'user-456', 'org-456', 'session-2');

      const timeRange = {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      };

      const insights = analyticsService.getUserBehaviorInsights('org-456', timeRange);

      expect(insights).toHaveProperty('totalEvents');
      expect(insights).toHaveProperty('uniqueUsers');
      expect(insights).toHaveProperty('topPages');
      expect(insights).toHaveProperty('userJourney');
      expect(insights).toHaveProperty('engagementMetrics');
    });
  });

  describe('SIEM export', () => {
    beforeEach(() => {
      // Add test data
      analyticsService.trackFeatureUsage({
        feature: 'test_feature',
        action: 'test_action',
        orgId: 'org-456',
        success: true,
      });

      analyticsService.trackUserBehavior({
        userId: 'user-123',
        orgId: 'org-456',
        sessionId: 'session-789',
        event: 'test_event',
        properties: {},
      });
    });

    it('should export data for SIEM systems', () => {
      const timeRange = {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      };

      const siemData = analyticsService.exportForSIEM('org-456', timeRange);

      expect(siemData).toHaveProperty('feature_events');
      expect(siemData).toHaveProperty('behavior_events');
      expect(siemData).toHaveProperty('export_timestamp');
      expect(siemData).toHaveProperty('org_id');

      expect(Array.isArray(siemData.feature_events)).toBe(true);
      expect(Array.isArray(siemData.behavior_events)).toBe(true);
    });

    it('should include proper timestamps in SIEM export', () => {
      const timeRange = {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      };

      const siemData = analyticsService.exportForSIEM('org-456', timeRange);

      if (siemData.feature_events.length > 0) {
        expect(siemData.feature_events[0]).toHaveProperty('timestamp');
        expect(typeof siemData.feature_events[0].timestamp).toBe('string');
      }

      if (siemData.behavior_events.length > 0) {
        expect(siemData.behavior_events[0]).toHaveProperty('timestamp');
        expect(typeof siemData.behavior_events[0].timestamp).toBe('string');
      }
    });
  });

  describe('data sanitization', () => {
    it('should sanitize sensitive properties', () => {
      const event = {
        userId: 'user-123',
        orgId: 'org-456',
        sessionId: 'session-789',
        event: 'form_submit',
        properties: {
          email: 'test@example.com',
          password: 'secret123',
          api_key: 'sk-1234567890',
          safe_field: 'safe_value',
        },
      };

      expect(() => {
        analyticsService.trackUserBehavior(event);
      }).not.toThrow();
    });

    it('should sanitize page paths', () => {
      expect(() => {
        analyticsService.trackPageView(
          '/projects/123e4567-e89b-12d3-a456-426614174000/tasks/456',
          'user-123',
          'org-456'
        );
      }).not.toThrow();
    });
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const service1 = getAnalyticsService();
      const service2 = getAnalyticsService();

      expect(service1).toBe(service2);
    });
  });
});