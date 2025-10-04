import { Request, Response, NextFunction } from 'express';
import { getTelemetryService } from './telemetry';
import { getAnalyticsService } from './analytics';
import { getPerformanceMonitor } from './performance-monitor';
import { trace, context, SpanStatusCode } from '@opentelemetry/api';

export interface ObservabilityRequest extends Request {
  startTime?: number;
  traceId?: string;
  spanId?: string;
  userId?: string;
  orgId?: string;
  sessionId?: string;
}

// Telemetry middleware for automatic request tracing
export function telemetryMiddleware() {
  return (req: ObservabilityRequest, res: Response, next: NextFunction) => {
    const telemetry = getTelemetryService();
    const startTime = Date.now();
    req.startTime = startTime;

    // Start a new span for this request
    const span = telemetry.startSpan(`${req.method} ${req.route?.path || req.path}`, {
      'http.method': req.method,
      'http.url': req.url,
      'http.route': req.route?.path || req.path,
      'http.user_agent': req.get('User-Agent') || '',
      'user.id': req.userId || '',
      'org.id': req.orgId || '',
    });

    // Store trace information in request
    const activeContext = trace.setSpan(context.active(), span);
    req.traceId = span.spanContext().traceId;
    req.spanId = span.spanContext().spanId;

    // Override res.end to capture response data
    const originalEnd = res.end;
    res.end = function(chunk?: any, encoding?: any) {
      const duration = Date.now() - startTime;
      
      // Set span attributes
      span.setAttributes({
        'http.status_code': res.statusCode,
        'http.response_size': res.get('Content-Length') || 0,
        'http.duration_ms': duration,
      });

      // Mark span as error if status code indicates error
      if (res.statusCode >= 400) {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: `HTTP ${res.statusCode}`,
        });
      } else {
        span.setStatus({ code: SpanStatusCode.OK });
      }

      span.end();
      originalEnd.call(this, chunk, encoding);
    };

    context.with(activeContext, () => {
      next();
    });
  };
}

// Performance monitoring middleware
export function performanceMiddleware() {
  return (req: ObservabilityRequest, res: Response, next: NextFunction) => {
    const performanceMonitor = getPerformanceMonitor();
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      performanceMonitor.recordRequestPerformance(
        req.route?.path || req.path,
        req.method,
        duration,
        res.statusCode,
        req.orgId
      );
    });

    next();
  };
}

// Analytics middleware for user behavior tracking
export function analyticsMiddleware() {
  return (req: ObservabilityRequest, res: Response, next: NextFunction) => {
    const analytics = getAnalyticsService();

    // Extract user information from request
    req.userId = req.user?.id || req.headers['x-user-id'] as string;
    req.orgId = req.user?.orgId || req.headers['x-org-id'] as string;
    req.sessionId = req.headers['x-session-id'] as string || req.sessionID;

    // Track API usage
    res.on('finish', () => {
      // Track feature usage based on route
      const feature = extractFeatureFromRoute(req.route?.path || req.path);
      if (feature) {
        analytics.trackFeatureUsage({
          feature: feature.name,
          action: feature.action,
          userId: req.userId,
          orgId: req.orgId || 'unknown',
          success: res.statusCode < 400,
          duration: req.startTime ? Date.now() - req.startTime : undefined,
          metadata: {
            method: req.method,
            status_code: res.statusCode,
            route: req.route?.path || req.path,
          }
        });
      }

      // Track user behavior for non-API routes
      if (!req.path.startsWith('/api/')) {
        analytics.trackPageView(
          req.path,
          req.userId,
          req.orgId,
          req.sessionId
        );
      }
    });

    next();
  };
}

// Error tracking middleware
export function errorTrackingMiddleware() {
  return (error: Error, req: ObservabilityRequest, res: Response, next: NextFunction) => {
    const telemetry = getTelemetryService();
    const analytics = getAnalyticsService();

    // Get current span if available
    const span = trace.getActiveSpan();
    if (span) {
      telemetry.recordError(span, error, {
        'http.method': req.method,
        'http.url': req.url,
        'http.route': req.route?.path || req.path,
        'user.id': req.userId || '',
        'org.id': req.orgId || '',
        'error.type': error.constructor.name,
        'error.message': error.message,
      });
    }

    // Track error in analytics
    analytics.trackFeatureUsage({
      feature: 'error_handling',
      action: 'error_occurred',
      userId: req.userId,
      orgId: req.orgId || 'unknown',
      success: false,
      metadata: {
        error_type: error.constructor.name,
        error_message: error.message,
        route: req.route?.path || req.path,
        method: req.method,
        stack_trace: error.stack?.split('\n').slice(0, 5).join('\n'), // First 5 lines only
      }
    });

    next(error);
  };
}

// Request context middleware to add observability data to request
export function requestContextMiddleware() {
  return (req: ObservabilityRequest, res: Response, next: NextFunction) => {
    // Add correlation ID if not present
    if (!req.headers['x-correlation-id']) {
      req.headers['x-correlation-id'] = generateCorrelationId();
    }

    // Add request ID for tracking
    if (!req.headers['x-request-id']) {
      req.headers['x-request-id'] = generateRequestId();
    }

    // Set response headers for tracing
    res.setHeader('x-correlation-id', req.headers['x-correlation-id']);
    res.setHeader('x-request-id', req.headers['x-request-id']);

    if (req.traceId) {
      res.setHeader('x-trace-id', req.traceId);
    }

    next();
  };
}

// Health check middleware that doesn't generate telemetry noise
export function healthCheckMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip observability for health checks
    if (req.path === '/health' || req.path === '/healthz' || req.path === '/ready') {
      return next();
    }
    next();
  };
}

// Helper functions
function extractFeatureFromRoute(route: string): { name: string; action: string } | null {
  // Map API routes to features
  const routeFeatureMap: Record<string, { name: string; action: string }> = {
    '/api/ai/documents/generate': { name: 'document_generation', action: 'generate' },
    '/api/ai/flows/generate': { name: 'flow_generation', action: 'generate' },
    '/api/documents/:id/export': { name: 'document_export', action: 'export' },
    '/api/flows/:id/export': { name: 'flow_export', action: 'export' },
    '/api/ai/config': { name: 'ai_configuration', action: 'configure' },
    '/api/templates': { name: 'template_management', action: 'manage' },
    '/api/projects': { name: 'project_management', action: 'manage' },
    '/api/tasks': { name: 'task_management', action: 'manage' },
    '/api/boards': { name: 'board_management', action: 'manage' },
    '/api/auth/login': { name: 'authentication', action: 'login' },
    '/api/auth/register': { name: 'authentication', action: 'register' },
    '/api/import': { name: 'data_import', action: 'import' },
    '/api/export': { name: 'data_export', action: 'export' },
  };

  // Normalize route for matching
  const normalizedRoute = route
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
    .replace(/\/\d+/g, '/:id');

  return routeFeatureMap[normalizedRoute] || null;
}

function generateCorrelationId(): string {
  return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Combined middleware function for easy setup
export function setupObservabilityMiddleware(app: any) {
  app.use(healthCheckMiddleware());
  app.use(requestContextMiddleware());
  app.use(telemetryMiddleware());
  app.use(performanceMiddleware());
  app.use(analyticsMiddleware());
  app.use(errorTrackingMiddleware());
}