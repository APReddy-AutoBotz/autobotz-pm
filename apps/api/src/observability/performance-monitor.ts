import { getTelemetryService } from './telemetry';
import { getAnalyticsService } from './analytics';

export interface PerformanceMetrics {
  p50: number;
  p95: number;
  p99: number;
  mean: number;
  min: number;
  max: number;
  count: number;
}

export interface ErrorRateMetrics {
  total: number;
  errors: number;
  rate: number;
  errorsByType: Record<string, number>;
}

export interface PerformanceAlert {
  type: 'latency' | 'error_rate' | 'throughput';
  severity: 'warning' | 'critical';
  message: string;
  value: number;
  threshold: number;
  timestamp: Date;
  orgId?: string;
}

export class PerformanceMonitor {
  private telemetry = getTelemetryService();
  private analytics = getAnalyticsService();
  private latencyData: Map<string, number[]> = new Map();
  private errorData: Map<string, { total: number; errors: number; errorTypes: Record<string, number> }> = new Map();
  private alerts: PerformanceAlert[] = [];

  // Performance thresholds
  private readonly thresholds = {
    p95Latency: 2000, // 2 seconds
    errorRate: 0.05, // 5%
    criticalErrorRate: 0.10, // 10%
  };

  // Record request performance
  recordRequestPerformance(
    route: string,
    method: string,
    duration: number,
    statusCode: number,
    orgId?: string
  ): void {
    const key = `${method}:${this.sanitizeRoute(route)}`;
    
    // Record latency
    if (!this.latencyData.has(key)) {
      this.latencyData.set(key, []);
    }
    this.latencyData.get(key)!.push(duration);

    // Record error data
    if (!this.errorData.has(key)) {
      this.errorData.set(key, { total: 0, errors: 0, errorTypes: {} });
    }
    
    const errorData = this.errorData.get(key)!;
    errorData.total++;
    
    if (statusCode >= 400) {
      errorData.errors++;
      const errorType = this.getErrorType(statusCode);
      errorData.errorTypes[errorType] = (errorData.errorTypes[errorType] || 0) + 1;
    }

    // Record telemetry
    this.telemetry.recordHttpRequest(method, route, statusCode, duration, orgId);

    // Check for performance issues
    this.checkPerformanceThresholds(key, duration, statusCode, orgId);

    // Clean up old data periodically
    this.cleanupOldData(key);
  }

  // Get performance metrics for a route
  getRouteMetrics(route: string, method: string): {
    latency: PerformanceMetrics;
    errorRate: ErrorRateMetrics;
  } {
    const key = `${method}:${this.sanitizeRoute(route)}`;
    
    return {
      latency: this.calculateLatencyMetrics(key),
      errorRate: this.calculateErrorRateMetrics(key),
    };
  }

  // Get overall system performance
  getSystemMetrics(): {
    overallLatency: PerformanceMetrics;
    overallErrorRate: ErrorRateMetrics;
    routeBreakdown: Array<{
      route: string;
      latency: PerformanceMetrics;
      errorRate: ErrorRateMetrics;
    }>;
  } {
    const allLatencies: number[] = [];
    let totalRequests = 0;
    let totalErrors = 0;
    const allErrorTypes: Record<string, number> = {};

    // Aggregate all route data
    for (const [key, latencies] of this.latencyData.entries()) {
      allLatencies.push(...latencies);
      
      const errorData = this.errorData.get(key);
      if (errorData) {
        totalRequests += errorData.total;
        totalErrors += errorData.errors;
        
        for (const [type, count] of Object.entries(errorData.errorTypes)) {
          allErrorTypes[type] = (allErrorTypes[type] || 0) + count;
        }
      }
    }

    const routeBreakdown = Array.from(this.latencyData.keys()).map(key => {
      const [method, route] = key.split(':', 2);
      return {
        route: `${method} ${route}`,
        latency: this.calculateLatencyMetrics(key),
        errorRate: this.calculateErrorRateMetrics(key),
      };
    });

    return {
      overallLatency: this.calculateMetricsFromArray(allLatencies),
      overallErrorRate: {
        total: totalRequests,
        errors: totalErrors,
        rate: totalRequests > 0 ? totalErrors / totalRequests : 0,
        errorsByType: allErrorTypes,
      },
      routeBreakdown,
    };
  }

  // Get active alerts
  getActiveAlerts(orgId?: string): PerformanceAlert[] {
    const cutoff = new Date(Date.now() - 5 * 60 * 1000); // Last 5 minutes
    return this.alerts
      .filter(alert => alert.timestamp > cutoff)
      .filter(alert => !orgId || alert.orgId === orgId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // Clear old alerts
  clearOldAlerts(): void {
    const cutoff = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
    this.alerts = this.alerts.filter(alert => alert.timestamp > cutoff);
  }

  // Export performance data for monitoring systems
  exportMetricsForMonitoring() {
    const systemMetrics = this.getSystemMetrics();
    const activeAlerts = this.getActiveAlerts();

    return {
      timestamp: new Date().toISOString(),
      system_performance: {
        overall_p95_latency: systemMetrics.overallLatency.p95,
        overall_error_rate: systemMetrics.overallErrorRate.rate,
        total_requests: systemMetrics.overallErrorRate.total,
        total_errors: systemMetrics.overallErrorRate.errors,
      },
      route_performance: systemMetrics.routeBreakdown.map(route => ({
        route: route.route,
        p95_latency: route.latency.p95,
        error_rate: route.errorRate.rate,
        request_count: route.errorRate.total,
      })),
      active_alerts: activeAlerts.map(alert => ({
        type: alert.type,
        severity: alert.severity,
        message: alert.message,
        value: alert.value,
        threshold: alert.threshold,
        timestamp: alert.timestamp.toISOString(),
      })),
    };
  }

  // Private helper methods
  private calculateLatencyMetrics(key: string): PerformanceMetrics {
    const latencies = this.latencyData.get(key) || [];
    return this.calculateMetricsFromArray(latencies);
  }

  private calculateErrorRateMetrics(key: string): ErrorRateMetrics {
    const errorData = this.errorData.get(key) || { total: 0, errors: 0, errorTypes: {} };
    return {
      total: errorData.total,
      errors: errorData.errors,
      rate: errorData.total > 0 ? errorData.errors / errorData.total : 0,
      errorsByType: errorData.errorTypes,
    };
  }

  private calculateMetricsFromArray(values: number[]): PerformanceMetrics {
    if (values.length === 0) {
      return { p50: 0, p95: 0, p99: 0, mean: 0, min: 0, max: 0, count: 0 };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;

    return {
      p50: this.percentile(sorted, 0.5),
      p95: this.percentile(sorted, 0.95),
      p99: this.percentile(sorted, 0.99),
      mean: values.reduce((sum, val) => sum + val, 0) / count,
      min: sorted[0],
      max: sorted[count - 1],
      count,
    };
  }

  private percentile(sortedArray: number[], p: number): number {
    const index = Math.ceil(sortedArray.length * p) - 1;
    return sortedArray[Math.max(0, index)];
  }

  private checkPerformanceThresholds(
    key: string,
    duration: number,
    statusCode: number,
    orgId?: string
  ): void {
    // Check latency threshold
    if (duration > this.thresholds.p95Latency) {
      this.createAlert({
        type: 'latency',
        severity: 'warning',
        message: `High latency detected for ${key}: ${duration}ms`,
        value: duration,
        threshold: this.thresholds.p95Latency,
        timestamp: new Date(),
        orgId,
      });
    }

    // Check error rate threshold
    const errorMetrics = this.calculateErrorRateMetrics(key);
    if (errorMetrics.rate > this.thresholds.criticalErrorRate) {
      this.createAlert({
        type: 'error_rate',
        severity: 'critical',
        message: `Critical error rate for ${key}: ${(errorMetrics.rate * 100).toFixed(2)}%`,
        value: errorMetrics.rate,
        threshold: this.thresholds.criticalErrorRate,
        timestamp: new Date(),
        orgId,
      });
    } else if (errorMetrics.rate > this.thresholds.errorRate) {
      this.createAlert({
        type: 'error_rate',
        severity: 'warning',
        message: `High error rate for ${key}: ${(errorMetrics.rate * 100).toFixed(2)}%`,
        value: errorMetrics.rate,
        threshold: this.thresholds.errorRate,
        timestamp: new Date(),
        orgId,
      });
    }
  }

  private createAlert(alert: PerformanceAlert): void {
    // Avoid duplicate alerts within 5 minutes
    const recentSimilar = this.alerts.find(existing => 
      existing.type === alert.type &&
      existing.orgId === alert.orgId &&
      (alert.timestamp.getTime() - existing.timestamp.getTime()) < 5 * 60 * 1000
    );

    if (!recentSimilar) {
      this.alerts.push(alert);
      
      // Track alert in analytics
      this.analytics.trackFeatureUsage({
        feature: 'performance_monitoring',
        action: 'alert_triggered',
        orgId: alert.orgId || 'system',
        success: true,
        metadata: {
          alert_type: alert.type,
          severity: alert.severity,
          value: alert.value,
          threshold: alert.threshold,
        }
      });
    }
  }

  private sanitizeRoute(route: string): string {
    return route
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[a-zA-Z0-9_-]{20,}/g, '/:token');
  }

  private getErrorType(statusCode: number): string {
    if (statusCode >= 500) return '5xx_server_error';
    if (statusCode >= 400) return '4xx_client_error';
    return 'unknown';
  }

  private cleanupOldData(key: string): void {
    // Keep only the last 1000 data points per route
    const latencies = this.latencyData.get(key);
    if (latencies && latencies.length > 1000) {
      this.latencyData.set(key, latencies.slice(-1000));
    }
  }
}

// Singleton instance
let performanceMonitor: PerformanceMonitor | null = null;

export function getPerformanceMonitor(): PerformanceMonitor {
  if (!performanceMonitor) {
    performanceMonitor = new PerformanceMonitor();
  }
  return performanceMonitor;
}