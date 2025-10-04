# Observability and Analytics System

This module provides comprehensive observability and analytics capabilities for the AutoBotZ PM API, including OpenTelemetry tracing, structured logging, metrics dashboards, PII redaction, performance monitoring, and user behavior analytics.

## Features

### 🔍 OpenTelemetry Tracing
- Distributed tracing with Jaeger integration
- Automatic instrumentation for HTTP requests, database queries, and external API calls
- Custom span creation and error tracking
- PII sanitization in trace attributes

### 📊 Metrics and Performance Monitoring
- Prometheus metrics export
- P95 latency tracking and alerting
- Error rate monitoring with automatic classification
- Request throughput and concurrent user tracking
- Performance budgets and SLA monitoring

### 📈 Feature-Level Analytics
- Command palette usage tracking
- Document generation success rates
- Flow export usage patterns
- AI feature utilization metrics
- User behavior journey analysis

### 🔒 Privacy and Security
- Automatic PII detection and redaction
- Data anonymization for AI processing
- Secure hash generation for sensitive identifiers
- SIEM-compatible data export
- Audit logging for all observability activities

### 🚨 Alerting System
- Configurable alert rules with multiple conditions
- Webhook, email, and Slack integrations
- Cooldown periods and alert suppression
- Organization-scoped alerting
- Default rules for common issues

## Quick Start

### 1. Environment Configuration

```bash
# Telemetry Configuration
ENABLE_TRACING=true
ENABLE_METRICS=true
JAEGER_ENDPOINT=http://localhost:14268/api/traces
PROMETHEUS_PORT=9090
TRACE_SAMPLE_RATE=1.0

# Analytics Configuration
ENABLE_ANALYTICS=true
ENABLE_ALERTING=true

# Privacy Configuration
ENABLE_PII_REDACTION=true
```

### 2. Initialize Observability

```typescript
import { initializeObservability } from './observability';

await initializeObservability({
  telemetry: {
    serviceName: 'autobotz-pm-api',
    serviceVersion: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    jaegerEndpoint: process.env.JAEGER_ENDPOINT,
    prometheusPort: process.env.PROMETHEUS_PORT ? parseInt(process.env.PROMETHEUS_PORT) : undefined,
    enableTracing: process.env.ENABLE_TRACING !== 'false',
    enableMetrics: process.env.ENABLE_METRICS !== 'false',
    sampleRate: parseFloat(process.env.TRACE_SAMPLE_RATE || '1.0'),
  },
  enableAlerting: process.env.ENABLE_ALERTING !== 'false',
});
```

### 3. Add Middleware

```typescript
import { setupObservabilityMiddleware } from './observability';

const app = express();
setupObservabilityMiddleware(app);
```

### 4. Add Routes

```typescript
import { observabilityRoutes } from './observability';

app.use('/api/observability', observabilityRoutes);
```

## API Endpoints

### Analytics
- `GET /api/observability/analytics/features` - Feature usage insights
- `GET /api/observability/analytics/behavior` - User behavior analytics
- `POST /api/observability/track/event` - Manual event tracking
- `POST /api/observability/track/interaction` - User interaction tracking

### Performance Monitoring
- `GET /api/observability/performance/system` - System performance metrics
- `GET /api/observability/performance/routes/:route` - Route-specific metrics
- `GET /api/observability/performance/alerts` - Active performance alerts

### Data Export
- `GET /api/observability/export/siem` - SIEM-compatible data export
- `GET /api/observability/export/monitoring` - Monitoring system export

### Health and Maintenance
- `GET /api/observability/health` - Service health status
- `POST /api/observability/maintenance/cleanup` - Clean up old data

## Usage Examples

### Track Feature Usage

```typescript
import { getAnalyticsService } from './observability';

const analytics = getAnalyticsService();

analytics.trackDocumentGeneration('BRD', true, 3000, 'user-123', 'org-456');
analytics.trackCommandPaletteUsage('new_task', 'user-123', 'org-456');
analytics.trackFlowExport('PNG', 25, true, 'user-123', 'org-456');
```

### Record Performance Metrics

```typescript
import { getPerformanceMonitor } from './observability';

const monitor = getPerformanceMonitor();

monitor.recordRequestPerformance('/api/documents', 'POST', 2500, 201, 'org-456');

const metrics = monitor.getSystemMetrics();
console.log(`P95 Latency: ${metrics.overallLatency.p95}ms`);
console.log(`Error Rate: ${(metrics.overallErrorRate.rate * 100).toFixed(2)}%`);
```

### Create Custom Traces

```typescript
import { getTelemetryService } from './observability';

const telemetry = getTelemetryService();

const span = telemetry.startSpan('document-generation', {
  'document.type': 'BRD',
  'user.id': 'user-123',
  'org.id': 'org-456',
});

try {
  // Your business logic here
  const result = await generateDocument();
  span.setAttributes({ 'document.id': result.id });
} catch (error) {
  telemetry.recordError(span, error);
  throw error;
} finally {
  span.end();
}
```

### Configure Custom Alerts

```typescript
import { getAlertingService } from './observability';

const alerting = getAlertingService();

alerting.addRule({
  id: 'custom_high_latency',
  name: 'Custom High Latency Alert',
  description: 'Alert when document generation takes too long',
  enabled: true,
  conditions: [
    {
      metric: 'p95_latency',
      operator: 'gt',
      threshold: 5000, // 5 seconds
      timeWindowMinutes: 10,
    },
  ],
  actions: [
    {
      type: 'webhook',
      config: {
        url: 'https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK',
      },
    },
  ],
  cooldownMinutes: 15,
  severity: 'critical',
  orgId: 'org-456', // Optional: organization-specific
});
```

## Data Privacy

The observability system automatically handles PII protection:

- **Email addresses** → `[EMAIL_REDACTED]`
- **Phone numbers** → `[PHONE_REDACTED]`
- **SSN patterns** → `[SSN_REDACTED]`
- **API keys/tokens** → Hashed with SHA-256
- **User/Org IDs** → Consistently hashed for correlation

## Monitoring Integration

### Prometheus Metrics

The system exports standard Prometheus metrics:

```
# HTTP request metrics
http_requests_total{method="GET",route="/api/documents",status_code="200",org_id="hashed"}
http_request_duration_ms{method="GET",route="/api/documents",status_code="200",org_id="hashed"}

# AI usage metrics
ai_requests_total{provider="openai",model="gpt-4",success="true",org_id="hashed"}
ai_tokens_used_total{provider="openai",model="gpt-4",success="true",org_id="hashed"}

# Feature usage metrics
document_generation_total{document_type="BRD",success="true",org_id="hashed"}
flow_generation_total{source="notes",success="true",org_id="hashed"}

# Error tracking
errors_total{error_type="ValidationError",org_id="hashed"}
```

### Jaeger Tracing

Traces include:
- HTTP request spans with sanitized attributes
- Database operation spans
- AI API call spans with token usage
- Custom business logic spans
- Error spans with stack traces (PII-redacted)

### SIEM Export

Export observability data for security monitoring:

```bash
curl -X GET "http://localhost:3002/api/observability/export/siem?start=2024-01-01T00:00:00.000Z&end=2024-01-02T00:00:00.000Z" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -o siem-export.json
```

## Performance Considerations

- **Sampling**: Configure trace sampling rate based on traffic volume
- **Data Retention**: Old alerts and metrics are automatically cleaned up
- **Memory Usage**: Metrics are stored in-memory with configurable limits
- **Network Impact**: Telemetry data is batched and compressed
- **CPU Overhead**: Minimal impact with optimized instrumentation

## Troubleshooting

### Common Issues

1. **High Memory Usage**: Reduce trace sampling rate or metric retention
2. **Missing Traces**: Check Jaeger endpoint configuration
3. **No Metrics**: Verify Prometheus exporter port is accessible
4. **PII Leakage**: Review custom span attributes and log messages
5. **Alert Spam**: Adjust cooldown periods and thresholds

### Debug Mode

Enable debug logging:

```bash
export DEBUG=observability:*
export LOG_LEVEL=debug
```

### Health Checks

Monitor service health:

```bash
curl http://localhost:3002/api/observability/health
```

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Telemetry     │    │   Analytics     │    │  Performance    │
│   Service       │    │   Service       │    │   Monitor       │
│                 │    │                 │    │                 │
│ • Tracing       │    │ • Feature Usage │    │ • Latency       │
│ • Metrics       │    │ • User Behavior │    │ • Error Rates   │
│ • PII Redaction │    │ • SIEM Export   │    │ • Alerts        │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   Middleware    │
                    │   Integration   │
                    │                 │
                    │ • Request Ctx   │
                    │ • Error Track   │
                    │ • Auto Metrics  │
                    └─────────────────┘
                                 │
                    ┌─────────────────┐
                    │   External      │
                    │   Systems       │
                    │                 │
                    │ • Jaeger        │
                    │ • Prometheus    │
                    │ • SIEM          │
                    └─────────────────┘
```

## Contributing

When adding new observability features:

1. **Add appropriate tests** in `__tests__/` directory
2. **Document PII handling** for any new data collection
3. **Update metrics** if adding new measurement points
4. **Consider performance impact** of new instrumentation
5. **Add configuration options** for feature toggles

## License

This observability system is part of the AutoBotZ PM project and follows the same license terms.