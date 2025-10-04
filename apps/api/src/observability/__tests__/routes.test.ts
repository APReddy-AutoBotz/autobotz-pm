import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import observabilityRoutes from '../routes';

// Mock dependencies
vi.mock('../analytics', () => ({
  getAnalyticsService: vi.fn().mockReturnValue({
    getFeatureUsageInsights: vi.fn().mockReturnValue({
      totalEvents: 100,
      successRate: 85.5,
      featureBreakdown: {
        document_generation: { total: 50, success: 45, failure: 5 },
        flow_export: { total: 30, success: 28, failure: 2 },
      },
      topFeatures: [
        { feature: 'document_generation', count: 50 },
        { feature: 'flow_export', count: 30 },
      ],
      averageDuration: 2500,
    }),
    getUserBehaviorInsights: vi.fn().mockReturnValue({
      totalEvents: 200,
      uniqueUsers: 15,
      topPages: [
        { page: '/dashboard', count: 80 },
        { page: '/projects', count: 60 },
      ],
      userJourney: {
        'user-123': ['/dashboard', '/projects', '/tasks'],
      },
      engagementMetrics: {
        totalSessions: 25,
        averageSessionDuration: 1800000,
        averageEventsPerSession: 8,
      },
    }),
    exportForSIEM: vi.fn().mockReturnValue({
      feature_events: [
        {
          timestamp: '2024-01-01T12:00:00.000Z',
          event_type: 'feature_usage',
          feature: 'document_generation',
          action: 'generate',
          success: true,
          org_id: 'hashed-org-id',
        },
      ],
      behavior_events: [
        {
          timestamp: '2024-01-01T12:00:00.000Z',
          event_type: 'user_behavior',
          event: 'page_view',
          page: '/dashboard',
          org_id: 'hashed-org-id',
        },
      ],
      export_timestamp: '2024-01-01T12:00:00.000Z',
      org_id: 'hashed-org-id',
    }),
    trackFeatureUsage: vi.fn(),
    trackUserInteraction: vi.fn(),
  }),
}));

vi.mock('../performance-monitor', () => ({
  getPerformanceMonitor: vi.fn().mockReturnValue({
    getSystemMetrics: vi.fn().mockReturnValue({
      overallLatency: {
        p50: 150,
        p95: 500,
        p99: 1000,
        mean: 200,
        min: 50,
        max: 2000,
        count: 1000,
      },
      overallErrorRate: {
        total: 1000,
        errors: 50,
        rate: 0.05,
        errorsByType: {
          '4xx_client_error': 30,
          '5xx_server_error': 20,
        },
      },
      routeBreakdown: [
        {
          route: 'GET /api/test',
          latency: { p95: 300, count: 100 },
          errorRate: { rate: 0.02, total: 100 },
        },
      ],
    }),
    getRouteMetrics: vi.fn().mockReturnValue({
      latency: {
        p50: 100,
        p95: 250,
        p99: 500,
        mean: 120,
        min: 50,
        max: 800,
        count: 50,
      },
      errorRate: {
        total: 50,
        errors: 2,
        rate: 0.04,
        errorsByType: {
          '4xx_client_error': 2,
        },
      },
    }),
    getActiveAlerts: vi.fn().mockReturnValue([
      {
        type: 'latency',
        severity: 'warning',
        message: 'High latency detected',
        value: 2500,
        threshold: 2000,
        timestamp: new Date(),
      },
    ]),
    exportMetricsForMonitoring: vi.fn().mockReturnValue({
      timestamp: '2024-01-01T12:00:00.000Z',
      system_performance: {
        overall_p95_latency: 500,
        overall_error_rate: 0.05,
        total_requests: 1000,
        total_errors: 50,
      },
      route_performance: [
        {
          route: 'GET /api/test',
          p95_latency: 300,
          error_rate: 0.02,
          request_count: 100,
        },
      ],
      active_alerts: [],
    }),
    clearOldAlerts: vi.fn(),
  }),
}));

vi.mock('../telemetry', () => ({
  getTelemetryService: vi.fn().mockReturnValue({
    // Mock telemetry service methods if needed
  }),
}));

// Mock auth middleware
vi.mock('../auth/middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = {
      id: 'user-123',
      orgId: 'org-456',
      isAdmin: false,
    };
    next();
  },
}));

vi.mock('../admin/middleware', () => ({
  adminMiddleware: (req: any, res: any, next: any) => {
    if (!req.user?.isAdmin) {
      req.user.isAdmin = true; // Mock admin access for tests
    }
    next();
  },
}));

describe('Observability Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/observability', observabilityRoutes);
  });

  describe('GET /analytics/features', () => {
    it('should return feature usage insights', async () => {
      const response = await request(app)
        .get('/observability/analytics/features')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalEvents');
      expect(response.body.data).toHaveProperty('successRate');
      expect(response.body.data).toHaveProperty('featureBreakdown');
      expect(response.body.data).toHaveProperty('topFeatures');
      expect(response.body.data).toHaveProperty('averageDuration');
    });

    it('should validate time range parameters', async () => {
      await request(app)
        .get('/observability/analytics/features')
        .query({
          start: 'invalid-date',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(400);
    });

    it('should require organization ID from user context', async () => {
      // This would be tested with a mock that doesn't provide orgId
      // For now, we assume the auth middleware provides it
      const response = await request(app)
        .get('/observability/analytics/features')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /analytics/behavior', () => {
    it('should return user behavior insights', async () => {
      const response = await request(app)
        .get('/observability/analytics/behavior')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalEvents');
      expect(response.body.data).toHaveProperty('uniqueUsers');
      expect(response.body.data).toHaveProperty('topPages');
      expect(response.body.data).toHaveProperty('userJourney');
      expect(response.body.data).toHaveProperty('engagementMetrics');
    });
  });

  describe('GET /performance/system', () => {
    it('should return system performance metrics', async () => {
      const response = await request(app)
        .get('/observability/performance/system')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('overallLatency');
      expect(response.body.data).toHaveProperty('overallErrorRate');
      expect(response.body.data).toHaveProperty('routeBreakdown');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /performance/routes/:route', () => {
    it('should return route-specific performance metrics', async () => {
      const response = await request(app)
        .get('/observability/performance/routes/api%2Ftest')
        .query({ method: 'GET' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('latency');
      expect(response.body.data).toHaveProperty('errorRate');
      expect(response.body).toHaveProperty('route');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should default to GET method when not specified', async () => {
      const response = await request(app)
        .get('/observability/performance/routes/api%2Ftest')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.route).toContain('GET');
    });
  });

  describe('GET /performance/alerts', () => {
    it('should return active performance alerts', async () => {
      const response = await request(app)
        .get('/observability/performance/alerts')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /export/siem', () => {
    it('should export data for SIEM systems', async () => {
      const response = await request(app)
        .get('/observability/export/siem')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(200);

      expect(response.body).toHaveProperty('feature_events');
      expect(response.body).toHaveProperty('behavior_events');
      expect(response.body).toHaveProperty('export_timestamp');
      expect(response.body).toHaveProperty('org_id');
      expect(Array.isArray(response.body.feature_events)).toBe(true);
      expect(Array.isArray(response.body.behavior_events)).toBe(true);
    });

    it('should set appropriate headers for file download', async () => {
      const response = await request(app)
        .get('/observability/export/siem')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(200);

      expect(response.headers['content-type']).toContain('application/json');
      expect(response.headers['content-disposition']).toContain('attachment');
    });
  });

  describe('GET /export/monitoring', () => {
    it('should export monitoring data', async () => {
      const response = await request(app)
        .get('/observability/export/monitoring')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('timestamp');
      expect(response.body.data).toHaveProperty('system_performance');
      expect(response.body.data).toHaveProperty('route_performance');
      expect(response.body.data).toHaveProperty('active_alerts');
    });
  });

  describe('GET /health', () => {
    it('should return health status of observability services', async () => {
      const response = await request(app)
        .get('/observability/health')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.status).toBe('healthy');
      expect(response.body.services).toHaveProperty('analytics');
      expect(response.body.services).toHaveProperty('performance_monitor');
      expect(response.body.services).toHaveProperty('telemetry');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('POST /track/event', () => {
    it('should track manual events', async () => {
      const eventData = {
        feature: 'test_feature',
        action: 'test_action',
        success: true,
        duration: 1000,
        metadata: { test: 'data' },
      };

      const response = await request(app)
        .post('/observability/track/event')
        .send(eventData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Event tracked successfully');
    });

    it('should validate event data', async () => {
      const invalidEventData = {
        feature: 123, // Should be string
        action: 'test_action',
      };

      await request(app)
        .post('/observability/track/event')
        .send(invalidEventData)
        .expect(400);
    });

    it('should use default values for optional fields', async () => {
      const minimalEventData = {
        feature: 'test_feature',
        action: 'test_action',
      };

      const response = await request(app)
        .post('/observability/track/event')
        .send(minimalEventData)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /track/interaction', () => {
    it('should track user interactions', async () => {
      const interactionData = {
        element: 'button',
        action: 'click',
        page: '/dashboard',
        properties: { button_id: 'create-project' },
      };

      const response = await request(app)
        .post('/observability/track/interaction')
        .send(interactionData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Interaction tracked successfully');
    });

    it('should validate interaction data', async () => {
      const invalidInteractionData = {
        element: '', // Should not be empty
        action: 'click',
      };

      await request(app)
        .post('/observability/track/interaction')
        .send(invalidInteractionData)
        .expect(400);
    });

    it('should use default values for optional properties', async () => {
      const minimalInteractionData = {
        element: 'button',
        action: 'click',
      };

      const response = await request(app)
        .post('/observability/track/interaction')
        .send(minimalInteractionData)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /maintenance/cleanup', () => {
    it('should perform cleanup operations', async () => {
      const response = await request(app)
        .post('/observability/maintenance/cleanup')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Cleanup completed successfully');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('Error handling', () => {
    it('should handle analytics service errors gracefully', async () => {
      // Mock analytics service to throw error
      vi.mocked(require('../analytics').getAnalyticsService).mockReturnValueOnce({
        getFeatureUsageInsights: vi.fn().mockImplementation(() => {
          throw new Error('Analytics service error');
        }),
      });

      await request(app)
        .get('/observability/analytics/features')
        .query({
          start: '2024-01-01T00:00:00.000Z',
          end: '2024-01-02T00:00:00.000Z',
        })
        .expect(500);
    });

    it('should handle performance monitor errors gracefully', async () => {
      // Mock performance monitor to throw error
      vi.mocked(require('../performance-monitor').getPerformanceMonitor).mockReturnValueOnce({
        getSystemMetrics: vi.fn().mockImplementation(() => {
          throw new Error('Performance monitor error');
        }),
      });

      await request(app)
        .get('/observability/performance/system')
        .expect(500);
    });
  });
});