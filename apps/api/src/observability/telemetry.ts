import { NodeSDK } from '@opentelemetry/sdk-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-node';
import { trace, metrics, SpanStatusCode, SpanKind } from '@opentelemetry/api';
import { createHash } from 'crypto';

export interface TelemetryConfig {
  serviceName: string;
  serviceVersion: string;
  environment: string;
  jaegerEndpoint?: string;
  prometheusPort?: number;
  enableTracing: boolean;
  enableMetrics: boolean;
  sampleRate: number;
}

export class TelemetryService {
  private sdk: NodeSDK | null = null;
  private tracer = trace.getTracer('autobotz-pm-api');
  private meter = metrics.getMeter('autobotz-pm-api');
  private config: TelemetryConfig;

  // Metrics
  private requestCounter = this.meter.createCounter('http_requests_total', {
    description: 'Total number of HTTP requests'
  });

  private requestDuration = this.meter.createHistogram('http_request_duration_ms', {
    description: 'HTTP request duration in milliseconds'
  });

  private aiRequestCounter = this.meter.createCounter('ai_requests_total', {
    description: 'Total number of AI requests'
  });

  private aiTokensUsed = this.meter.createCounter('ai_tokens_used_total', {
    description: 'Total AI tokens consumed'
  });

  private documentGenerationCounter = this.meter.createCounter('document_generation_total', {
    description: 'Total document generations'
  });

  private flowGenerationCounter = this.meter.createCounter('flow_generation_total', {
    description: 'Total flow generations'
  });

  private errorCounter = this.meter.createCounter('errors_total', {
    description: 'Total number of errors'
  });

  constructor(config: TelemetryConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    if (!this.config.enableTracing && !this.config.enableMetrics) {
      return;
    }

    const resource = new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: this.config.serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: this.config.serviceVersion,
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: this.config.environment,
    });

    const instrumentations = [getNodeAutoInstrumentations()];
    const spanProcessors = [];
    const metricReaders = [];

    // Configure tracing
    if (this.config.enableTracing && this.config.jaegerEndpoint) {
      const jaegerExporter = new JaegerExporter({
        endpoint: this.config.jaegerEndpoint,
      });
      spanProcessors.push(new BatchSpanProcessor(jaegerExporter));
    }

    // Configure metrics
    if (this.config.enableMetrics) {
      if (this.config.prometheusPort) {
        const prometheusExporter = new PrometheusExporter({
          port: this.config.prometheusPort,
        });
        metricReaders.push(prometheusExporter);
      }

      metricReaders.push(
        new PeriodicExportingMetricReader({
          exporter: new PrometheusExporter(),
          exportIntervalMillis: 10000,
        })
      );
    }

    this.sdk = new NodeSDK({
      resource,
      instrumentations,
      spanProcessors,
      metricReaders,
    });

    await this.sdk.start();
  }

  async shutdown(): Promise<void> {
    if (this.sdk) {
      await this.sdk.shutdown();
    }
  }

  // Tracing methods
  startSpan(name: string, attributes?: Record<string, string | number | boolean>) {
    return this.tracer.startSpan(name, {
      kind: SpanKind.SERVER,
      attributes: this.sanitizeAttributes(attributes),
    });
  }

  recordError(span: any, error: Error, attributes?: Record<string, any>) {
    span.recordException(error);
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: error.message,
    });
    
    if (attributes) {
      span.setAttributes(this.sanitizeAttributes(attributes));
    }

    this.errorCounter.add(1, {
      error_type: error.constructor.name,
      error_message: this.hashSensitiveData(error.message),
    });
  }

  // Metrics recording
  recordHttpRequest(method: string, route: string, statusCode: number, duration: number, orgId?: string) {
    const labels = {
      method,
      route: this.sanitizeRoute(route),
      status_code: statusCode.toString(),
      org_id: orgId ? this.hashSensitiveData(orgId) : 'unknown',
    };

    this.requestCounter.add(1, labels);
    this.requestDuration.record(duration, labels);
  }

  recordAIRequest(provider: string, model: string, tokens: number, success: boolean, orgId: string) {
    const labels = {
      provider,
      model,
      success: success.toString(),
      org_id: this.hashSensitiveData(orgId),
    };

    this.aiRequestCounter.add(1, labels);
    this.aiTokensUsed.add(tokens, labels);
  }

  recordDocumentGeneration(type: string, success: boolean, duration: number, orgId: string) {
    const labels = {
      document_type: type,
      success: success.toString(),
      org_id: this.hashSensitiveData(orgId),
    };

    this.documentGenerationCounter.add(1, labels);
  }

  recordFlowGeneration(source: string, success: boolean, nodeCount: number, orgId: string) {
    const labels = {
      source,
      success: success.toString(),
      org_id: this.hashSensitiveData(orgId),
    };

    this.flowGenerationCounter.add(1, labels);
  }

  // PII sanitization
  private sanitizeAttributes(attributes?: Record<string, any>): Record<string, any> {
    if (!attributes) return {};

    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['email', 'password', 'token', 'key', 'secret', 'api_key'];

    for (const [key, value] of Object.entries(attributes)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = sensitiveKeys.some(sensitive => lowerKey.includes(sensitive));
      
      if (isSensitive) {
        sanitized[key] = this.hashSensitiveData(String(value));
      } else if (typeof value === 'string' && this.containsPII(value)) {
        sanitized[key] = this.redactPII(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private sanitizeRoute(route: string): string {
    // Replace dynamic segments with placeholders
    return route
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[a-zA-Z0-9_-]{20,}/g, '/:token');
  }

  private containsPII(text: string): boolean {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const phoneRegex = /(\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/;
    const ssnRegex = /\b\d{3}-?\d{2}-?\d{4}\b/;
    
    return emailRegex.test(text) || phoneRegex.test(text) || ssnRegex.test(text);
  }

  private redactPII(text: string): string {
    return text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_REDACTED]')
      .replace(/(\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/g, '[PHONE_REDACTED]')
      .replace(/\b\d{3}-?\d{2}-?\d{4}\b/g, '[SSN_REDACTED]');
  }

  private hashSensitiveData(data: string): string {
    return createHash('sha256').update(data).digest('hex').substring(0, 8);
  }
}

// Singleton instance
let telemetryService: TelemetryService | null = null;

export function initializeTelemetry(config: TelemetryConfig): TelemetryService {
  if (!telemetryService) {
    telemetryService = new TelemetryService(config);
  }
  return telemetryService;
}

export function getTelemetryService(): TelemetryService {
  if (!telemetryService) {
    throw new Error('Telemetry service not initialized');
  }
  return telemetryService;
}