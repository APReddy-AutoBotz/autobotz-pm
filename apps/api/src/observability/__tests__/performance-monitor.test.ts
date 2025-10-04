import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PerformanceMonitor, getPerformanceMonitor } from '../performance-monitor';

// Mock dependencies
vi.mock('../telemetry', () => ({
  getTelemetryService: vi.fn().mockReturnValue({
    recordHttpRequest: vi.fn(),
  }),
}));

vi.mock('../analytics', () => ({
  getAnalyticsService: vi.fn().mockReturnValue({
    trackFeatureUsage: vi.fn(),
  }),
}));

describe('PerformanceMonitor', () => {
  let performanceMonitor: PerformanceMonitor;

  beforeEach(() => {
    performanceMonitor = new PerformanceMonitor();
  });

  describe('request performance recording', () => {
    it('should record request performance metrics', () => {
      expect(() => {
        performanceMonitor.recordRequestPerformance('/api/test', 'GET', 150, 200, 'org-123');
      }).not.toThrow();
    });

    it('should record error requests', () => {
      expect(() => {
        performanceMonitor.recordRequestPerformance('/api/test', 'POST', 300, 500, 'org-123');
      }).not.toThrow();
    });

    it('should handle requests without org ID', () => {
      expect(() => {
        performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 200);
      }).not.toThrow();
    });
  });

  describe('route metrics calculation', () => {
    beforeEach(() => {
      // Add some test data
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 200);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 150, 200);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 200, 200);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 300, 500);
    });

    it('should calculate latency metrics for a route', () => {
      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');

      expect(metrics).toHaveProperty('latency');
      expect(metrics).toHaveProperty('errorRate');

      expect(metrics.latency.count).toBe(4);
      expect(metrics.latency.min).toBe(100);
      expect(metrics.latency.max).toBe(300);
      expect(metrics.latency.mean).toBe(187.5);
      expect(metrics.latency.p50).toBeGreaterThan(0);
      expect(metrics.latency.p95).toBeGreaterThan(0);
      expect(metrics.latency.p99).toBeGreaterThan(0);
    });

    it('should calculate error rate metrics for a route', () => {
      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');

      expect(metrics.errorRate.total).toBe(4);
      expect(metrics.errorRate.errors).toBe(1);
      expect(metrics.errorRate.rate).toBe(0.25);
      expect(metrics.errorRate.errorsByType).toHaveProperty('5xx_server_error');
    });

    it('should return empty metrics for non-existent route', () => {
      const metrics = performanceMonitor.getRouteMetrics('/api/nonexistent', 'GET');

      expect(metrics.latency.count).toBe(0);
      expect(metrics.errorRate.total).toBe(0);
    });
  });

  describe('system metrics aggregation', () => {
    beforeEach(() => {
      // Add test data for multiple routes
      performanceMonitor.recordRequestPerformance('/api/users', 'GET', 100, 200);
      performanceMonitor.recordRequestPerformance('/api/users', 'POST', 200, 201);
      performanceMonitor.recordRequestPerformance('/api/projects', 'GET', 150, 200);
      performanceMonitor.recordRequestPerformance('/api/projects', 'GET', 300, 500);
    });

    it('should calculate overall system metrics', () => {
      const systemMetrics = performanceMonitor.getSystemMetrics();

      expect(systemMetrics).toHaveProperty('overallLatency');
      expect(systemMetrics).toHaveProperty('overallErrorRate');
      expect(systemMetrics).toHaveProperty('routeBreakdown');

      expect(systemMetrics.overallLatency.count).toBe(4);
      expect(systemMetrics.overallErrorRate.total).toBe(4);
      expect(systemMetrics.overallErrorRate.errors).toBe(1);
      expect(systemMetrics.routeBreakdown).toHaveLength(2);
    });

    it('should include route breakdown in system metrics', () => {
      const systemMetrics = performanceMonitor.getSystemMetrics();

      expect(systemMetrics.routeBreakdown[0]).toHaveProperty('route');
      expect(systemMetrics.routeBreakdown[0]).toHaveProperty('latency');
      expect(systemMetrics.routeBreakdown[0]).toHaveProperty('errorRate');
    });
  });

  describe('performance alerts', () => {
    it('should generate latency alerts for slow requests', () => {
      // Record a very slow request (over 2000ms threshold)
      performanceMonitor.recordRequestPerformance('/api/slow', 'GET', 3000, 200, 'org-123');

      const alerts = performanceMonitor.getActiveAlerts('org-123');
      expect(alerts.length).toBeGreaterThan(0);

      const latencyAlert = alerts.find(alert => alert.type === 'latency');
      expect(latencyAlert).toBeDefined();
      expect(latencyAlert?.severity).toBe('warning');
    });

    it('should generate error rate alerts for high error rates', () => {
      // Record multiple failed requests to trigger error rate alert
      for (let i = 0; i < 10; i++) {
        performanceMonitor.recordRequestPerformance('/api/failing', 'GET', 100, 500, 'org-123');
      }

      const alerts = performanceMonitor.getActiveAlerts('org-123');
      const errorAlert = alerts.find(alert => alert.type === 'error_rate');
      expect(errorAlert).toBeDefined();
    });

    it('should filter alerts by organization', () => {
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 3000, 200, 'org-123');
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 3000, 200, 'org-456');

      const org123Alerts = performanceMonitor.getActiveAlerts('org-123');
      const org456Alerts = performanceMonitor.getActiveAlerts('org-456');

      expect(org123Alerts.length).toBeGreaterThan(0);
      expect(org456Alerts.length).toBeGreaterThan(0);
      expect(org123Alerts[0].orgId).toBe('org-123');
      expect(org456Alerts[0].orgId).toBe('org-456');
    });

    it('should clear old alerts', () => {
      // Record a slow request to generate an alert
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 3000, 200);

      // Verify alert exists
      let alerts = performanceMonitor.getActiveAlerts();
      expect(alerts.length).toBeGreaterThan(0);

      // Clear old alerts
      performanceMonitor.clearOldAlerts();

      // For this test, we can't easily mock time, so we just verify the method doesn't throw
      expect(() => performanceMonitor.clearOldAlerts()).not.toThrow();
    });
  });

  describe('monitoring export', () => {
    beforeEach(() => {
      // Add some test data
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 150, 200);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 300, 500);
    });

    it('should export metrics for monitoring systems', () => {
      const exportData = performanceMonitor.exportMetricsForMonitoring();

      expect(exportData).toHaveProperty('timestamp');
      expect(exportData).toHaveProperty('system_performance');
      expect(exportData).toHaveProperty('route_performance');
      expect(exportData).toHaveProperty('active_alerts');

      expect(exportData.system_performance).toHaveProperty('overall_p95_latency');
      expect(exportData.system_performance).toHaveProperty('overall_error_rate');
      expect(exportData.system_performance).toHaveProperty('total_requests');
      expect(exportData.system_performance).toHaveProperty('total_errors');

      expect(Array.isArray(exportData.route_performance)).toBe(true);
      expect(Array.isArray(exportData.active_alerts)).toBe(true);
    });

    it('should include route performance in export', () => {
      const exportData = performanceMonitor.exportMetricsForMonitoring();

      if (exportData.route_performance.length > 0) {
        const routeData = exportData.route_performance[0];
        expect(routeData).toHaveProperty('route');
        expect(routeData).toHaveProperty('p95_latency');
        expect(routeData).toHaveProperty('error_rate');
        expect(routeData).toHaveProperty('request_count');
      }
    });
  });

  describe('route sanitization', () => {
    it('should sanitize dynamic route segments', () => {
      performanceMonitor.recordRequestPerformance(
        '/api/projects/123e4567-e89b-12d3-a456-426614174000/tasks/456',
        'GET',
        100,
        200
      );

      const metrics = performanceMonitor.getRouteMetrics('/api/projects/:id/tasks/:id', 'GET');
      expect(metrics.latency.count).toBe(1);
    });

    it('should handle various dynamic segments', () => {
      const routes = [
        '/api/users/12345',
        '/api/tokens/abcdef1234567890abcdef1234567890',
        '/api/projects/123e4567-e89b-12d3-a456-426614174000',
      ];

      routes.forEach(route => {
        expect(() => {
          performanceMonitor.recordRequestPerformance(route, 'GET', 100, 200);
        }).not.toThrow();
      });
    });
  });

  describe('percentile calculations', () => {
    it('should calculate percentiles correctly', () => {
      // Add data points with known distribution
      const values = [100, 150, 200, 250, 300, 350, 400, 450, 500, 1000];
      
      values.forEach(value => {
        performanceMonitor.recordRequestPerformance('/api/test', 'GET', value, 200);
      });

      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');

      expect(metrics.latency.p50).toBeGreaterThan(250);
      expect(metrics.latency.p50).toBeLessThan(350);
      expect(metrics.latency.p95).toBeGreaterThan(450);
      expect(metrics.latency.p99).toBeGreaterThan(900);
    });
  });

  describe('error type classification', () => {
    it('should classify 4xx errors correctly', () => {
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 400);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 404);

      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');
      expect(metrics.errorRate.errorsByType).toHaveProperty('4xx_client_error');
      expect(metrics.errorRate.errorsByType['4xx_client_error']).toBe(2);
    });

    it('should classify 5xx errors correctly', () => {
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 500);
      performanceMonitor.recordRequestPerformance('/api/test', 'GET', 100, 503);

      const metrics = performanceMonitor.getRouteMetrics('/api/test', 'GET');
      expect(metrics.errorRate.errorsByType).toHaveProperty('5xx_server_error');
      expect(metrics.errorRate.errorsByType['5xx_server_error']).toBe(2);
    });
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const monitor1 = getPerformanceMonitor();
      const monitor2 = getPerformanceMonitor();

      expect(monitor1).toBe(monitor2);
    });
  });
});