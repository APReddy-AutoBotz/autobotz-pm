import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PerformanceMonitoringService } from '../performance-service';

describe('PerformanceMonitoringService', () => {
  let service: PerformanceMonitoringService;

  beforeEach(() => {
    service = new PerformanceMonitoringService();
  });

  afterEach(() => {
    service.removeAllListeners();
  });

  describe('recordMetric', () => {
    it('should record a metric with generated id and timestamp', () => {
      const metric = {
        name: 'test_metric',
        value: 100,
        unit: 'ms',
        tags: { test: 'true' },
        organizationId: 'org-1'
      };

      service.recordMetric(metric);

      const metrics = service.getMetrics('test_metric', 'org-1');
      expect(metrics).toHaveLength(1);
      expect(metrics[0]).toMatchObject({
        name: 'test_metric',
        value: 100,
        unit: 'ms',
        tags: { test: 'true' },
        organizationId: 'org-1'
      });
      expect(metrics[0].id).toBeDefined();
      expect(metrics[0].timestamp).toBeInstanceOf(Date);
    });

    it('should emit metric event when recording', (done) => {
      const metric = {
        name: 'test_metric',
        value: 100,
        unit: 'ms',
        tags: {},
        organizationId: 'org-1'
      };

      service.on('metric', (recordedMetric) => {
        expect(recordedMetric.name).toBe('test_metric');
        expect(recordedMetric.value).toBe(100);
        done();
      });

      service.recordMetric(metric);
    });

    it('should limit metrics to 1000 per key', () => {
      const metric = {
        name: 'test_metric',
        value: 100,
        unit: 'ms',
        tags: {},
        organizationId: 'org-1'
      };

      // Record 1100 metrics
      for (let i = 0; i < 1100; i++) {
        service.recordMetric({ ...metric, value: i });
      }

      const metrics = service.getMetrics('test_metric', 'org-1');
      expect(metrics).toHaveLength(1000);
      
      // Should keep the latest metrics
      expect(metrics[0].value).toBe(100); // First kept metric
      expect(metrics[999].value).toBe(1099); // Last metric
    });
  });

  describe('getMetrics', () => {
    beforeEach(() => {
      // Record test metrics
      const baseTime = new Date('2023-01-01T10:00:00Z');
      
      for (let i = 0; i < 5; i++) {
        const timestamp = new Date(baseTime.getTime() + i * 60000); // 1 minute apart
        service.recordMetric({
          name: 'api_response_time',
          value: 100 + i * 10,
          unit: 'ms',
          tags: { endpoint: '/api/test' },
          organizationId: 'org-1'
        });
      }
    });

    it('should return all metrics for a name and organization', () => {
      const metrics = service.getMetrics('api_response_time', 'org-1');
      expect(metrics).toHaveLength(5);
      expect(metrics.every(m => m.name === 'api_response_time')).toBe(true);
      expect(metrics.every(m => m.organizationId === 'org-1')).toBe(true);
    });

    it('should filter metrics by time range', () => {
      const startTime = new Date('2023-01-01T10:02:00Z');
      const endTime = new Date('2023-01-01T10:04:00Z');
      
      const metrics = service.getMetrics('api_response_time', 'org-1', {
        start: startTime,
        end: endTime
      });

      expect(metrics.length).toBeLessThan(5);
      metrics.forEach(metric => {
        expect(metric.timestamp.getTime()).toBeGreaterThanOrEqual(startTime.getTime());
        expect(metric.timestamp.getTime()).toBeLessThanOrEqual(endTime.getTime());
      });
    });

    it('should return empty array for non-existent metrics', () => {
      const metrics = service.getMetrics('non_existent_metric', 'org-1');
      expect(metrics).toHaveLength(0);
    });
  });

  describe('alert rules', () => {
    it('should add alert rule and return it with id', () => {
      const rule = {
        name: 'High Response Time',
        metric: 'api_response_time',
        threshold: 1000,
        operator: 'gt' as const,
        enabled: true,
        organizationId: 'org-1'
      };

      const addedRule = service.addAlertRule(rule);
      
      expect(addedRule.id).toBeDefined();
      expect(addedRule.name).toBe(rule.name);
      expect(addedRule.metric).toBe(rule.metric);
      expect(addedRule.threshold).toBe(rule.threshold);
      expect(addedRule.operator).toBe(rule.operator);
    });

    it('should trigger alert when threshold is exceeded', (done) => {
      const rule = {
        name: 'High Response Time',
        metric: 'api_response_time',
        threshold: 500,
        operator: 'gt' as const,
        enabled: true,
        organizationId: 'org-1'
      };

      service.addAlertRule(rule);

      service.on('alert', (alert) => {
        expect(alert.metric.name).toBe('api_response_time');
        expect(alert.metric.value).toBe(1000);
        expect(alert.severity).toBeDefined();
        done();
      });

      service.recordMetric({
        name: 'api_response_time',
        value: 1000, // Exceeds threshold of 500
        unit: 'ms',
        tags: {},
        organizationId: 'org-1'
      });
    });

    it('should not trigger alert when rule is disabled', () => {
      const rule = {
        name: 'High Response Time',
        metric: 'api_response_time',
        threshold: 500,
        operator: 'gt' as const,
        enabled: false, // Disabled
        organizationId: 'org-1'
      };

      service.addAlertRule(rule);

      let alertTriggered = false;
      service.on('alert', () => {
        alertTriggered = true;
      });

      service.recordMetric({
        name: 'api_response_time',
        value: 1000,
        unit: 'ms',
        tags: {},
        organizationId: 'org-1'
      });

      // Wait a bit to ensure no alert is triggered
      setTimeout(() => {
        expect(alertTriggered).toBe(false);
      }, 10);
    });

    it('should calculate alert severity based on deviation', () => {
      const rule = {
        name: 'Test Rule',
        metric: 'test_metric',
        threshold: 100,
        operator: 'gt' as const,
        enabled: true,
        organizationId: 'org-1'
      };

      service.addAlertRule(rule);

      const testCases = [
        { value: 110, expectedSeverity: 'low' },    // 10% deviation
        { value: 140, expectedSeverity: 'medium' },  // 40% deviation
        { value: 180, expectedSeverity: 'high' },    // 80% deviation
        { value: 200, expectedSeverity: 'critical' } // 100% deviation
      ];

      testCases.forEach(({ value, expectedSeverity }) => {
        service.removeAllListeners('alert');
        
        service.on('alert', (alert) => {
          expect(alert.severity).toBe(expectedSeverity);
        });

        service.recordMetric({
          name: 'test_metric',
          value,
          unit: 'ms',
          tags: {},
          organizationId: 'org-1'
        });
      });
    });
  });

  describe('alert management', () => {
    beforeEach(() => {
      // Add a rule and trigger an alert
      service.addAlertRule({
        name: 'Test Rule',
        metric: 'test_metric',
        threshold: 100,
        operator: 'gt',
        enabled: true,
        organizationId: 'org-1'
      });

      service.recordMetric({
        name: 'test_metric',
        value: 200,
        unit: 'ms',
        tags: {},
        organizationId: 'org-1'
      });
    });

    it('should get alerts for organization', () => {
      const alerts = service.getAlerts('org-1');
      expect(alerts).toHaveLength(1);
      expect(alerts[0].metric.name).toBe('test_metric');
      expect(alerts[0].acknowledged).toBe(false);
    });

    it('should acknowledge alert', () => {
      const alerts = service.getAlerts('org-1');
      const alertId = alerts[0].id;

      service.acknowledgeAlert(alertId);

      const updatedAlerts = service.getAlerts('org-1');
      expect(updatedAlerts[0].acknowledged).toBe(true);
    });

    it('should emit alertAcknowledged event', (done) => {
      const alerts = service.getAlerts('org-1');
      const alertId = alerts[0].id;

      service.on('alertAcknowledged', (alert) => {
        expect(alert.id).toBe(alertId);
        expect(alert.acknowledged).toBe(true);
        done();
      });

      service.acknowledgeAlert(alertId);
    });

    it('should limit alerts to 100', () => {
      // Trigger many alerts
      for (let i = 0; i < 150; i++) {
        service.recordMetric({
          name: 'test_metric',
          value: 200 + i,
          unit: 'ms',
          tags: { iteration: i.toString() },
          organizationId: 'org-1'
        });
      }

      const alerts = service.getAlerts('org-1');
      expect(alerts.length).toBeLessThanOrEqual(100);
    });
  });

  describe('default alert rules', () => {
    it('should have default alert rules configured', () => {
      // Test that default rules trigger alerts
      const testCases = [
        { metric: 'document_generation_duration', value: 35000 }, // Over 30s threshold
        { metric: 'api_response_time', value: 3000 },            // Over 2s threshold
        { metric: 'flow_render_time', value: 6000 },             // Over 5s threshold
        { metric: 'memory_usage_percent', value: 90 }            // Over 85% threshold
      ];

      testCases.forEach(({ metric, value }) => {
        let alertTriggered = false;
        
        service.removeAllListeners('alert');
        service.on('alert', () => {
          alertTriggered = true;
        });

        service.recordMetric({
          name: metric,
          value,
          unit: metric === 'memory_usage_percent' ? 'percent' : 'ms',
          tags: {},
          organizationId: 'test-org'
        });

        expect(alertTriggered).toBe(true);
      });
    });
  });
});