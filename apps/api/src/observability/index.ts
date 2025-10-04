// Main observability module exports
export { TelemetryService, initializeTelemetry, getTelemetryService } from './telemetry';
export { AnalyticsService, getAnalyticsService } from './analytics';
export { PerformanceMonitor, getPerformanceMonitor } from './performance-monitor';
export { AlertingService, getAlertingService } from './alerting';

export {
  telemetryMiddleware,
  performanceMiddleware,
  analyticsMiddleware,
  errorTrackingMiddleware,
  requestContextMiddleware,
  healthCheckMiddleware,
  setupObservabilityMiddleware,
} from './middleware';

export { default as observabilityRoutes } from './routes';

// Types
export type {
  TelemetryConfig,
  AnalyticsEvent,
  FeatureUsageMetrics,
  UserBehaviorEvent,
  PerformanceMetrics,
  ErrorRateMetrics,
  PerformanceAlert,
  AlertRule,
  AlertCondition,
  AlertAction,
  AlertInstance,
} from './telemetry';

export type { ObservabilityRequest } from './middleware';

// Initialization function for the entire observability system
export async function initializeObservability(config: {
  telemetry: {
    serviceName: string;
    serviceVersion: string;
    environment: string;
    jaegerEndpoint?: string;
    prometheusPort?: number;
    enableTracing: boolean;
    enableMetrics: boolean;
    sampleRate: number;
  };
  enableAlerting?: boolean;
}) {
  // Initialize telemetry
  const telemetryService = initializeTelemetry(config.telemetry);
  await telemetryService.initialize();

  // Initialize other services (they're singletons, so just getting them initializes them)
  getAnalyticsService();
  getPerformanceMonitor();
  
  if (config.enableAlerting !== false) {
    getAlertingService();
  }

  return {
    telemetry: telemetryService,
    analytics: getAnalyticsService(),
    performance: getPerformanceMonitor(),
    alerting: config.enableAlerting !== false ? getAlertingService() : null,
  };
}

// Shutdown function
export async function shutdownObservability() {
  const telemetryService = getTelemetryService();
  await telemetryService.shutdown();
}