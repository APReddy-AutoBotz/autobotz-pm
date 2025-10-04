# API Rate Limiting and Cost Management Implementation

## Overview

This implementation provides comprehensive rate limiting and cost management for AI features in the AutoBotZ PM API. The system includes:

- **Rate Limiting**: 20 requests/minute per organization for AI endpoints
- **Token Usage Tracking**: Real-time tracking of AI token consumption and costs
- **Cost Thresholds**: Configurable warning and limit thresholds with automatic AI disabling
- **Usage Analytics**: Detailed reporting and analytics for administrators
- **Error Handling**: Graceful degradation and user-friendly error messages

## Architecture

### Core Components

1. **RateLimiter** (`src/middleware/rate-limiter.ts`)
   - Redis-based sliding window rate limiting
   - Organization-scoped limits
   - Configurable windows and request limits
   - Fail-open design for Redis unavailability

2. **TokenUsageTracker** (`src/middleware/rate-limiter.ts`)
   - Real-time usage tracking in Redis
   - Persistent storage in PostgreSQL
   - Daily and monthly aggregations
   - Cost calculation and threshold checking

3. **CostManagementService** (`src/services/cost-management.ts`)
   - Threshold management (warning/limit types)
   - Usage report generation
   - Analytics and trend analysis
   - Automatic alert generation

4. **AIRateLimitingMiddleware** (`src/middleware/ai-rate-limiting.ts`)
   - Combined middleware for AI endpoints
   - Automatic usage tracking
   - Cost threshold enforcement
   - AI disabling when limits exceeded

### Database Schema

```sql
-- AI usage tracking
CREATE TABLE ai_usage (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  tokens INTEGER NOT NULL,
  cost REAL NOT NULL,
  model TEXT NOT NULL,
  operation TEXT NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  metadata TEXT DEFAULT '{}',
  FOREIGN KEY (org_id) REFERENCES organizations(id)
);

-- Cost thresholds
CREATE TABLE cost_thresholds (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'warning' | 'limit'
  amount REAL NOT NULL,
  period TEXT NOT NULL, -- 'daily' | 'monthly'
  enabled BOOLEAN DEFAULT TRUE,
  actions TEXT DEFAULT '{}', -- JSON: {notify, disableAI, webhook}
  FOREIGN KEY (org_id) REFERENCES organizations(id)
);

-- Cost alerts
CREATE TABLE cost_alerts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  threshold_id TEXT NOT NULL,
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  current_usage REAL NOT NULL,
  percentage REAL NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES organizations(id),
  FOREIGN KEY (threshold_id) REFERENCES cost_thresholds(id)
);
```

### Redis Data Structure

```
# Rate limiting (sliding window)
rate_limit:{key}:{window} -> counter (TTL: window duration)

# Usage tracking (real-time counters)
usage:{orgId}:{date} -> {tokens, cost, requests} (TTL: 32 days)
usage:{orgId}:{month} -> {tokens, cost, requests} (TTL: 13 months)
```

## API Endpoints

### Rate Limiting
- Applied automatically to all `/api/ai/*` endpoints
- Returns 429 with retry timing when exceeded
- Headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

### Cost Management Routes (`/api/cost/`)

#### GET `/usage/current`
Returns current daily and monthly usage for the organization.

```json
{
  "daily": {
    "tokens": 1500,
    "cost": 0.03,
    "requests": 5
  },
  "monthly": {
    "tokens": 45000,
    "cost": 0.90,
    "requests": 150
  }
}
```

#### GET `/usage/report?period=monthly&date=2024-01-15`
Generates detailed usage report with trends.

```json
{
  "orgId": "org-123",
  "period": {
    "start": "2024-01-01T00:00:00.000Z",
    "end": "2024-01-31T23:59:59.999Z",
    "type": "monthly"
  },
  "usage": {
    "totalTokens": 50000,
    "totalCost": 1.00,
    "totalRequests": 200,
    "breakdown": [
      {
        "model": "gpt-4",
        "tokens": 30000,
        "cost": 0.60,
        "requests": 120
      }
    ]
  },
  "trends": {
    "previousPeriod": {
      "tokens": 40000,
      "cost": 0.80,
      "requests": 160
    },
    "growth": {
      "tokens": 25.0,
      "cost": 25.0,
      "requests": 25.0
    }
  }
}
```

#### GET `/usage/analytics?days=30`
Returns usage analytics with daily breakdown and top models/operations.

#### POST `/thresholds`
Creates a new cost threshold.

```json
{
  "type": "warning", // or "limit"
  "amount": 100.00,
  "period": "monthly", // or "daily"
  "enabled": true,
  "actions": {
    "notify": true,
    "disableAI": false,
    "webhook": "https://example.com/webhook"
  }
}
```

#### GET `/thresholds/status`
Returns current threshold violations and AI status.

```json
{
  "violations": [
    {
      "threshold": {
        "id": "threshold-123",
        "type": "warning",
        "amount": 50.00
      },
      "currentUsage": 75.00,
      "percentage": 150.0,
      "exceeded": true
    }
  ],
  "aiDisabled": false
}
```

#### GET `/usage/export?period=monthly`
Exports usage data as CSV file.

## Configuration

### Environment Variables

```bash
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=optional

# Cost Management
ENABLE_COST_TRACKING=true
ENABLE_THRESHOLD_CHECKING=true

# Rate Limiting
AI_RATE_LIMIT_REQUESTS=20
AI_RATE_LIMIT_WINDOW_MS=60000
```

### Rate Limiting Configuration

```typescript
// AI endpoints: 20 requests/minute per organization
const aiRateLimiter = createAIRateLimiter(redis);

// General API: 100 requests/minute per organization
const generalRateLimiter = createGeneralRateLimiter(redis);
```

## Usage Examples

### Basic Rate Limiting

```typescript
import { createAIRateLimiter } from './middleware/rate-limiter';

const rateLimiter = createAIRateLimiter(redis);
app.use('/api/ai', rateLimiter.middleware());
```

### Cost Management Integration

```typescript
import { createAIRateLimitingMiddleware } from './middleware/ai-rate-limiting';

const aiMiddleware = createAIRateLimitingMiddleware({
  redis,
  enableCostTracking: true,
  enableThresholdChecking: true
});

app.use('/api/ai', aiMiddleware.fullMiddleware());
```

### Manual Usage Tracking

```typescript
import { CostManagementService } from './services/cost-management';

const costService = new CostManagementService(redis);

// Record AI usage
await costService.recordTokenUsage(
  'org-123',
  1000, // tokens
  0.02, // cost
  'gpt-4', // model
  'document_generation' // operation
);

// Check if AI should be disabled
const isDisabled = await costService.isAIDisabled('org-123');
```

## Error Handling

### Rate Limit Exceeded (429)

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again later.",
    "details": {
      "limit": 20,
      "windowMs": 60000,
      "retryAfter": 45,
      "retryAfterHuman": "45 seconds"
    },
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

### AI Disabled Due to Cost Limits (403)

```json
{
  "error": {
    "code": "AI_DISABLED_COST_LIMIT",
    "message": "AI features have been disabled due to cost threshold limits. Please contact your administrator.",
    "details": {
      "reason": "Cost threshold exceeded",
      "action": "Contact administrator to review cost thresholds"
    },
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

## Monitoring and Alerting

### Key Metrics to Monitor

1. **Rate Limit Hit Rate**: Percentage of requests hitting rate limits
2. **Cost Growth**: Month-over-month cost increases
3. **Threshold Violations**: Frequency of warning/limit threshold breaches
4. **AI Availability**: Percentage of time AI is available vs disabled
5. **Usage Patterns**: Peak usage times and model preferences

### Alert Conditions

1. **High Rate Limit Hit Rate** (>10%): May indicate need for limit adjustment
2. **Rapid Cost Growth** (>50% month-over-month): Requires investigation
3. **Frequent AI Disabling**: Suggests threshold tuning needed
4. **Redis Connection Issues**: Affects rate limiting reliability

## Testing

The implementation includes comprehensive tests:

- **Unit Tests**: Individual component functionality
- **Integration Tests**: End-to-end workflows
- **Load Tests**: Rate limiting under high load
- **Failure Tests**: Redis unavailability scenarios

### Running Tests

```bash
# Run all rate limiting tests
npm test -- --run src/middleware/__tests__/rate-limiter.test.ts

# Run cost management tests
npm test -- --run src/services/__tests__/cost-management.test.ts

# Run integration tests
npm test -- --run src/__tests__/cost-management-integration.test.ts
```

## Performance Considerations

1. **Redis Performance**: Uses efficient Redis operations (INCR, HMSET, pipelines)
2. **Database Optimization**: Indexed queries on orgId and timestamp
3. **Fail-Open Design**: Continues operation if Redis is unavailable
4. **Async Processing**: Usage tracking doesn't block API responses
5. **Memory Efficiency**: TTL on Redis keys prevents memory leaks

## Security Considerations

1. **Organization Isolation**: All operations are scoped to organization
2. **Input Validation**: All API inputs are validated with Zod schemas
3. **Rate Limiting**: Prevents abuse and DoS attacks
4. **Error Information**: Limited error details to prevent information leakage
5. **Authentication**: All endpoints require valid authentication

## Future Enhancements

1. **Dynamic Rate Limits**: Adjust limits based on organization tier
2. **Predictive Alerting**: ML-based cost prediction and early warnings
3. **Usage Optimization**: Recommendations for cost reduction
4. **Advanced Analytics**: More detailed usage patterns and insights
5. **Webhook Integration**: Real-time notifications for threshold violations