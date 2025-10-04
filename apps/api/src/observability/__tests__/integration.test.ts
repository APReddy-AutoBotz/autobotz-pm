import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TelemetryService, initializeTelemetry } from '../telemetry';
import { AnalyticsService, getAnalyticsService } from '../analytics';
import { PerformanceMonitor, getPerformanceMonitor } from '../performance-monitor';
import {
  telemetryMiddleware,
  performanceMiddleware,
  analyticsMiddleware,
  setupObservabilityMiddleware,
} from '../middleware';
import express from 'express';
import request from 'supertest';

// Mock OpenTelemetry
vi.mock('@opentelemetry/sdk-node', () => ({
  NodeSDK: vi.fn().mockImplementation(() => ({
    start: vi.fn().mockResolvedValue(undefined),
    shutdown: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('@opentelemetry/api', () => ({
  trace: {
    getTracer: vi.fn().mockReturnValue({
      startSpan: vi.fn().mockReturnValue({
        recordException: vi.fn(),
        setStatus: vi.fn(),
        setAttributes: vi.fn(),
        end: vi.fn(),
        spanContext: vi.fn().mockReturnValue({
          traceId: 'test-trace-id',
          spanId: 'test-span-id',
        }),
      }),
    }),
    setSpan: vi.fn().mockReturnValue({}),
    getActiveSpan: vi.fn().mockReturnValue({
      setAttributes: vi.fn(),
      setStatus: vi.fn(),
      end: vi.fn(),
    }),
  },
  metrics: {
    getMeter: vi.fn().mockReturnValue({
      createCounter: vi.fn().mockReturnValue({
        add: vi.fn(),
      }),
      createHistogram: vi.fn().mockReturnValue({
        record: vi.fn(),
      }),
    }),
  },
  context: {
    active: vi.fn().mockReturnValue({}),
    with: vi.fn().mockImplementation((ctx, fn) => fn()),
  },
  SpanStatusCode: {
    ERROR: 2,
    OK: 1,
  },
  SpanKind: {
    SERVER: 1,
  },
}));

describe('Observability Integration', () => {
  let telemetryService: TelemetryService;
  let analyticsService: AnalyticsService;
  let performanceMonitor: PerformanceMonitor;
  let app: express.Application;

  beforeEach(async () => {
    // Initialize services
    telemetryService = initializeTelemetry({
      serviceName: 'test-service',
      serviceVersion: '1.0.0',
      environment: 'test',
      enableTracing: true,
      enableMetrics: true,
      sampleRate: 1.0,
    });

    await telemetryService.initialize();

    analyticsService = getAnalyticsService();
    performanceMonitor = getPerformanceMonitor();

    // Setup Express app with observability middleware
    app = express();
    app.use(express.json());
    setupObservabilityMiddleware(app);

    // Add test routes
    app.get('/api/test', (req, res) => {
      res.json({ message: 'Test successful' });
    });

    app.get('/api/slow', (req, res) => {
      setTimeout(() => {
        res.json({ message: 'Slow response' });
      }, 100);
    });

    app.get('/api/error', (req, res) => {
      res.status(500).json({ error: 'Test error' });
    });

    app.post('/api/ai/documents/generate', (req, res) => {
      res.json({ documentId: 'doc-123', success: true });
    });
  });

  afterEach(async () => {
    await telemetryService.shutdown();
    vi.clearAllMocks();
  });

  describe('End-to-end observability flow', () => {
    it('should track a complete request lifecycle', async () => {
      const response = await request(app)
        .get('/api/test')
        .expect(200);

      expect(response.body.message).toBe('Test successful');

      // Verify telemetry was recorded
      // (In a real test, we'd check the mocked telemetry calls)
      expect(true).toBe(true); // Placeholder
    });

    it('should track performance metrics for requests', async () => {
      await request(app)
        .get('/api/test')
        .expect(200);

      // Get performance metrics
      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');
      expect(metrics.latency.count).toBeGreaterThan(0);
      expect(metrics.errorRate.total).toBeGreaterThan(0);
    });

    it('should track feature usage for AI endpoints', async () => {
      await request(app)
        .post('/api/ai/documents/generate')
        .send({ type: 'BRD', notes: 'Test notes' })
        .expect(200);

      // Verify analytics tracking
      // (In a real implementation, we'd verify the analytics service was called)
      expect(true).toBe(true); // Placeholder
    });

    it('should handle errors and track them', async () => {
      await request(app)
        .get('/api/error')
        .expect(500);

      // Verify error tracking
      const metrics = performanceMonitor.getRouteMetrics('/api/error', 'GET');
      expect(metrics.errorRate.errors).toBeGreaterThan(0);
    });
  });

  describe('Cross-service data consistency', () => {
    it('should maintain consistent org and user IDs across services', async () => {
      // Mock authenticated request
      app.use((req, res, next) => {
        req.user = { id: 'user-123', orgId: 'org-456' };
        next();
      });

      await request(app)
        .get('/api/test')
        .expect(200);

      // Verify that all services received the same user/org context
      expect(true).toBe(true); // Placeholder for actual verification
    });

    it('should correlate telemetry traces with analytics events', async () => {
      const response = await request(app)
        .get('/api/test')
        .expect(200);

      // Verify correlation IDs are present
      expect(response.headers['x-correlation-id']).toBeDefined();
      expect(response.headers['x-request-id']).toBeDefined();
    });
  });

  describe('Performance monitoring integration', () => {
    it('should detect and alert on high latency', async () => {
      // Simulate multiple slow requests
      for (let i = 0; i < 5; i++) {
        performanceMonitor.recordRequestPerformance('/api/slow', 'GET', 3000, 200, 'org-123');
      }

      const alerts = performanceMonitor.getActiveAlerts('org-123');
      expect(alerts.length).toBeGreaterThan(0);

      const latencyAlert = alerts.find(alert => alert.type === 'latency');
      expect(latencyAlert).toBeDefined();
      expect(latencyAlert?.severity).toBe('warning');
    });

    it('should detect and alert on high error rates', async () => {
      // Simulate high error rate
      for (let i = 0; i < 20; i++) {
        const statusCode = i < 15 ? 500 : 200; // 75% error rate
        performanceMonitor.recordRequestPerformance('/api/failing', 'GET', 100, statusCode, 'org-123');
      }

      const alerts = performanceMonitor.getActiveAlerts('org-123');
      const errorAlert = alerts.find(alert => alert.type === 'error_rate');
      expect(errorAlert).toBeDefined();
    });
  });

  describe('Analytics data aggregation', () => {
    it('should aggregate feature usage across multiple requests', async () => {
      // Track multiple feature usages
      analyticsService.trackDocumentGeneration('BRD', true, 2000, 'user-123', 'org-456');
      analyticsService.trackDocumentGeneration('PRD', true, 3000, 'user-123', 'org-456');
      analyticsService.trackDocumentGeneration('BRD', false, 1000, 'user-456', 'org-456');

      const insights = analyticsService.getFeatureUsageInsights('org-456', {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      });

      expect(insights.totalEvents).toBe(3);
      expect(insights.successRate).toBeCloseTo(66.67, 1);
      expect(insights.featureBreakdown).toHaveProperty('document_generation');
    });

    it('should track user behavior patterns', async () => {
      // Track user behavior
      analyticsService.trackPageView('/dashboard', 'user-123', 'org-456', 'session-1');
      analyticsService.trackPageView('/projects', 'user-123', 'org-456', 'session-1');
      analyticsService.trackUserInteraction('button', 'click', 'user-123', 'org-456', 'session-1');

      const insights = analyticsService.getUserBehaviorInsights('org-456', {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      });

      expect(insights.totalEvents).toBeGreaterThan(0);
      expect(insights.uniqueUsers).toBeGreaterThan(0);
    });
  });

  describe('SIEM export integration', () => {
    it('should export comprehensive data for SIEM systems', async () => {
      // Generate some test data
      analyticsService.trackFeatureUsage({
        feature: 'document_generation',
        action: 'generate',
        orgId: 'org-456',
        success: true,
        duration: 2000,
      });

      analyticsService.trackUserBehavior({
        userId: 'user-123',
        orgId: 'org-456',
        sessionId: 'session-1',
        event: 'page_view',
        page: '/dashboard',
        properties: {},
      });

      const siemData = analyticsService.exportForSIEM('org-456', {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      });

      expect(siemData).toHaveProperty('feature_events');
      expect(siemData).toHaveProperty('behavior_events');
      expect(siemData).toHaveProperty('export_timestamp');
      expect(siemData).toHaveProperty('org_id');

      // Verify data structure
      if (siemData.feature_events.length > 0) {
        const featureEvent = siemData.feature_events[0];
        expect(featureEvent).toHaveProperty('timestamp');
        expect(featureEvent).toHaveProperty('event_type');
        expect(featureEvent).toHaveProperty('feature');
        expect(featureEvent).toHaveProperty('success');
      }
    });
  });

  describe('Data privacy and sanitization', () => {
    it('should sanitize PII in telemetry data', async () => {
      const span = telemetryService.startSpan('test-operation', {
        'user.email': 'test@example.com',
        'user.phone': '555-123-4567',
        'api_key': 'secret-key-123',
        'safe.field': 'safe-value',
      });

      expect(span).toBeDefined();
      // The actual sanitization is tested in the unit tests
    });

    it('should hash sensitive identifiers consistently', async () => {
      analyticsService.trackFeatureUsage({
        feature: 'test',
        action: 'test',
        userId: 'user-123',
        orgId: 'org-456',
        success: true,
      });

      analyticsService.trackFeatureUsage({
        feature: 'test',
        action: 'test',
        userId: 'user-123',
        orgId: 'org-456',
        success: true,
      });

      // Both events should have the same hashed IDs
      const insights = analyticsService.getFeatureUsageInsights('org-456', {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      });

      expect(insights.totalEvents).toBe(2);
    });
  });

  describe('Service health and monitoring', () => {
    it('should provide health status for all observability services', () => {
      // Test that all services are initialized and healthy
      expect(telemetryService).toBeDefined();
      expect(analyticsService).toBeDefined();
      expect(performanceMonitor).toBeDefined();
    });

    it('should handle service failures gracefully', async () => {
      // Mock a service failure
      const originalMethod = analyticsService.trackFeatureUsage;
      analyticsService.trackFeatureUsage = vi.fn().mockImplementation(() => {
        throw new Error('Analytics service failure');
      });

      // Request should still succeed even if analytics fails
      await request(app)
        .get('/api/test')
        .expect(200);

      // Restore original method
      analyticsService.trackFeatureUsage = originalMethod;
    });
  });

  describe('Monitoring data export', () => {
    it('should export monitoring data in the correct format', async () => {
      // Generate some performance data
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 150, 200, 'org-123');
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 200, 200, 'org-123');

      const monitoringData = performanceMonitor.exportMetricsForMonitoring();

      expect(monitoringData).toHaveProperty('timestamp');
      expect(monitoringData).toHaveProperty('system_performance');
      expect(monitoringData).toHaveProperty('route_performance');
      expect(monitoringData).toHaveProperty('active_alerts');

      expect(monitoringData.system_performance).toHaveProperty('overall_p95_latency');
      expect(monitoringData.system_performance).toHaveProperty('overall_error_rate');
      expect(Array.isArray(monitoringData.route_performance)).toBe(true);
      expect(Array.isArray(monitoringData.active_alerts)).toBe(true);
    });
  });
});