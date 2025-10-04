import { Request, Response, NextFunction } from 'express';
import { performanceMonitoring } from '../monitoring/performance-service';

export interface PerformanceMiddlewareOptions {
  trackApiCalls?: boolean;
  trackMemoryUsage?: boolean;
  trackConcurrentRequests?: boolean;
}

class ConcurrentRequestTracker {
  private activeRequests = new Map<string, number>();
  private maxConcurrent = 0;

  incrementRequest(orgId: string = 'global'): void {
    const current = this.activeRequests.get(orgId) || 0;
    const newCount = current + 1;
    this.activeRequests.set(orgId, newCount);
    
    if (newCount > this.maxConcurrent) {
      this.maxConcurrent = newCount;
    }

    performanceMonitoring.recordMetric({
      name: 'concurrent_requests',
      value: newCount,
      unit: 'count',
      tags: { organizationId: orgId }
    });
  }

  decrementRequest(orgId: string = 'global'): void {
    const current = this.activeRequests.get(orgId) || 0;
    const newCount = Math.max(0, current - 1);
    this.activeRequests.set(orgId, newCount);

    performanceMonitoring.recordMetric({
      name: 'concurrent_requests',
      value: newCount,
      unit: 'count',
      tags: { organizationId: orgId }
    });
  }

  getCurrentCount(orgId: string = 'global'): number {
    return this.activeRequests.get(orgId) || 0;
  }

  getMaxConcurrent(): number {
    return this.maxConcurrent;
  }
}

const concurrentTracker = new ConcurrentRequestTracker();

export function performanceMiddleware(options: PerformanceMiddlewareOptions = {}) {
  const {
    trackApiCalls = true,
    trackMemoryUsage = true,
    trackConcurrentRequests = true
  } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    const orgId = (req as any).user?.organizationId;

    // Track concurrent requests
    if (trackConcurrentRequests) {
      concurrentTracker.incrementRequest(orgId);
    }

    // Track memory usage periodically
    if (trackMemoryUsage) {
      const memUsage = process.memoryUsage();
      performanceMonitoring.recordMetric({
        name: 'memory_usage_rss',
        value: memUsage.rss,
        unit: 'bytes',
        tags: { type: 'rss' },
        organizationId: orgId
      });

      performanceMonitoring.recordMetric({
        name: 'memory_usage_heap_used',
        value: memUsage.heapUsed,
        unit: 'bytes',
        tags: { type: 'heap_used' },
        organizationId: orgId
      });

      const memoryUsagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      performanceMonitoring.recordMetric({
        name: 'memory_usage_percent',
        value: memoryUsagePercent,
        unit: 'percent',
        tags: { type: 'heap_percent' },
        organizationId: orgId
      });
    }

    // Override res.end to capture response time
    const originalEnd = res.end;
    res.end = function(chunk?: any, encoding?: any) {
      const duration = Date.now() - startTime;

      if (trackApiCalls) {
        performanceMonitoring.recordMetric({
          name: 'api_response_time',
          value: duration,
          unit: 'ms',
          tags: {
            method: req.method,
            route: req.route?.path || req.path,
            status: res.statusCode.toString()
          },
          organizationId: orgId
        });

        performanceMonitoring.recordMetric({
          name: 'api_request_count',
          value: 1,
          unit: 'count',
          tags: {
            method: req.method,
            route: req.route?.path || req.path,
            status: res.statusCode.toString()
          },
          organizationId: orgId
        });
      }

      if (trackConcurrentRequests) {
        concurrentTracker.decrementRequest(orgId);
      }

      originalEnd.call(this, chunk, encoding);
    };

    next();
  };
}

export function trackDocumentGeneration(
  organizationId: string,
  documentType: string,
  duration: number,
  success: boolean
): void {
  performanceMonitoring.recordMetric({
    name: 'document_generation_duration',
    value: duration,
    unit: 'ms',
    tags: {
      documentType,
      success: success.toString()
    },
    organizationId
  });

  performanceMonitoring.recordMetric({
    name: 'document_generation_count',
    value: 1,
    unit: 'count',
    tags: {
      documentType,
      success: success.toString()
    },
    organizationId
  });
}

export function trackFlowRendering(
  organizationId: string,
  nodeCount: number,
  renderTime: number
): void {
  performanceMonitoring.recordMetric({
    name: 'flow_render_time',
    value: renderTime,
    unit: 'ms',
    tags: {
      nodeCount: nodeCount.toString(),
      complexity: nodeCount > 30 ? 'high' : nodeCount > 15 ? 'medium' : 'low'
    },
    organizationId
  });

  performanceMonitoring.recordMetric({
    name: 'flow_node_count',
    value: nodeCount,
    unit: 'count',
    tags: {},
    organizationId
  });
}

export { concurrentTracker };