# Usage Metering and SaaS Features

This module implements comprehensive usage tracking, billing integration, and SaaS plan management for AutoBotZ PM.

## Features

### 📊 Usage Tracking
- **Real-time Metrics**: Track seats, projects, AI tokens, storage, documents, API calls, exports, and imports
- **Automatic Recording**: Middleware automatically records usage for API calls and resource creation
- **Flexible Periods**: Support for daily, weekly, and monthly usage aggregation
- **Metadata Support**: Rich metadata tracking for detailed usage analysis

### 💰 Billing Integration
- **Plan-based Limits**: Starter, Pro, and Enterprise plans with different limits
- **Overage Calculation**: Automatic calculation of usage overages with configurable rates
- **Billing Export**: Export usage data in formats compatible with external billing systems
- **Cost Projection**: Real-time cost tracking and monthly projections

### 🚨 Threshold Management
- **Custom Thresholds**: Set usage thresholds per metric per organization
- **Smart Alerts**: Configurable alert percentages (e.g., alert at 80% of limit)
- **Auto-throttling**: Optional automatic throttling when limits are exceeded
- **Alert Management**: Acknowledge and track usage alerts

### 🎛️ Feature Gates
- **Plan-based Features**: Enable/disable features based on subscription plan
- **Dynamic Flags**: Runtime feature flag evaluation based on current plan
- **Middleware Integration**: Automatic feature access control via middleware

### 📈 Dashboard & Analytics
- **Usage Dashboard**: Comprehensive view of current usage across all metrics
- **Trend Analysis**: Track usage trends (up/down/stable) over time
- **CSV Export**: Export usage data for external analysis
- **Cost Visibility**: Real-time cost tracking and projections

## Plan Structure

### Starter Plan (Free)
- **Seats**: 5 users
- **Projects**: 3 projects
- **AI Tokens**: 10,000/month
- **Storage**: 1GB
- **Documents**: 50/month
- **API Calls**: 1,000/month
- **Features**: Basic Kanban, Basic Documents, CSV Export

### Pro Plan ($29/month)
- **Seats**: 25 users
- **Projects**: 15 projects
- **AI Tokens**: 100,000/month
- **Storage**: 10GB
- **Documents**: 500/month
- **API Calls**: 10,000/month
- **Features**: All Starter + AI Documents, Process Flows, Templates, API Access

### Enterprise Plan ($99/month)
- **Seats**: Unlimited
- **Projects**: Unlimited
- **AI Tokens**: 1,000,000/month
- **Storage**: 100GB
- **Documents**: Unlimited
- **API Calls**: 100,000/month
- **Features**: All Pro + SSO, SCIM, Advanced Security, Custom Branding, Priority Support

## API Endpoints

### Usage Recording
```http
POST /api/usage/record
Content-Type: application/json

{
  "metric": "ai_tokens",
  "value": 150,
  "metadata": {
    "provider": "openai",
    "model": "gpt-4"
  }
}
```

### Current Usage
```http
GET /api/usage/current?metric=ai_tokens&period=monthly
```

### Usage Dashboard
```http
GET /api/usage/dashboard
```

### Export Dashboard as CSV
```http
GET /api/usage/dashboard/csv
```

### Set Usage Threshold
```http
POST /api/usage/thresholds
Content-Type: application/json

{
  "metric": "ai_tokens",
  "threshold": 80000,
  "alertPercentage": 0.8,
  "autoThrottle": false
}
```

### Check Plan Limits
```http
GET /api/usage/limits/check/ai_tokens
```

### Get Feature Flags
```http
GET /api/usage/features
```

### Export Billing Data
```http
GET /api/usage/billing/export?startDate=2024-01-01T00:00:00.000Z&endDate=2024-01-31T23:59:59.999Z
```

### Get Usage Alerts
```http
GET /api/usage/alerts
```

### Acknowledge Alert
```http
POST /api/usage/alerts/{alertId}/acknowledge
```

## Middleware Usage

### Automatic API Usage Recording
```typescript
import { recordApiUsage } from './usage-metering/middleware';

app.use(recordApiUsage);
```

### Feature Access Control
```typescript
import { checkPlanLimits } from './usage-metering/middleware';

app.post('/api/ai/generate', 
  checkPlanLimits('ENABLE_AI_FEATURES'),
  (req, res) => {
    // AI generation logic
  }
);
```

### Usage Limit Enforcement
```typescript
import { checkUsageLimits } from './usage-metering/middleware';

app.post('/api/documents', 
  checkUsageLimits('documents'),
  (req, res) => {
    // Document creation logic
  }
);
```

### Resource Usage Recording
```typescript
import { recordResourceUsage } from './usage-metering/middleware';

app.post('/api/documents', 
  recordResourceUsage('documents'),
  (req, res) => {
    res.json({ id: 'doc-123', title: 'New Document' });
    // Usage automatically recorded after successful response
  }
);
```

### AI Token Usage Recording
```typescript
import { recordAITokenUsage } from './usage-metering/middleware';

app.post('/api/ai/generate', 
  recordAITokenUsage,
  (req, res) => {
    res.json({ 
      result: 'Generated content',
      usage: { tokens: 150, provider: 'openai' }
    });
    // Token usage automatically recorded from response
  }
);
```

### Storage Usage Recording
```typescript
import { recordStorageUsage } from './usage-metering/middleware';

app.post('/api/files/upload', 
  recordStorageUsage((req) => req.file.size),
  (req, res) => {
    // File upload logic
  }
);
```

## Database Schema

The usage metering system uses the following database tables:

### usage_metrics
- Stores daily/weekly/monthly usage data per organization
- Supports all metric types with flexible metadata
- Indexed for efficient querying and aggregation

### usage_thresholds
- Configurable thresholds per metric per organization
- Supports alert percentages and auto-throttling
- Enables proactive usage management

### usage_alerts
- Tracks usage alerts and acknowledgments
- Supports warning and critical severity levels
- Maintains audit trail of alert responses

## Cost Calculation

### Base Costs
- **Starter**: $0/month
- **Pro**: $29/month  
- **Enterprise**: $99/month

### Overage Rates
- **AI Tokens**: $0.001 per token over limit
- **Storage**: $0.01 per MB over limit
- **Additional Seats**: $5 per seat over limit (Pro plan only)

### Example Calculation
```typescript
// Pro plan with overages
const baseCost = 29; // Pro plan base
const aiTokenOverage = Math.max(0, 120000 - 100000) * 0.001; // $20
const storageOverage = Math.max(0, 12000 - 10000) * 0.01; // $20
const totalCost = baseCost + aiTokenOverage + storageOverage; // $69
```

## Testing

The module includes comprehensive tests:

- **Unit Tests**: Service methods, middleware functions, and utilities
- **Integration Tests**: Complete API workflows and database interactions
- **Billing Tests**: Cost calculations, overage handling, and plan upgrades
- **Validation Tests**: Data validation, plan limits, and feature flags

Run tests:
```bash
npm test -- src/usage-metering/__tests__ --run
```

## Configuration

### Environment Variables
```env
# Enable usage metering
ENABLE_USAGE_METERING=true

# Cost tracking
ENABLE_COST_TRACKING=true
ENABLE_THRESHOLD_CHECKING=true

# Billing integration
BILLING_WEBHOOK_URL=https://billing.example.com/webhook
BILLING_API_KEY=your-billing-api-key

# Alert settings
USAGE_ALERT_EMAIL=admin@example.com
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```

### Plan Configuration
Plans and limits are configured in `types.ts` and can be customized per deployment:

```typescript
export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  starter: {
    seats: 5,
    projects: 3,
    aiTokensPerMonth: 10000,
    // ... other limits
  }
  // ... other plans
};
```

## Security Considerations

- **Data Isolation**: All usage data is scoped to organization ID
- **Access Control**: Billing data export requires admin permissions
- **Rate Limiting**: Built-in protection against usage recording abuse
- **Audit Trail**: All usage changes are logged for compliance
- **Encryption**: Sensitive billing data is encrypted at rest

## Performance

- **Efficient Aggregation**: Optimized database queries for usage calculations
- **Async Recording**: Non-blocking usage recording to avoid API slowdown
- **Caching**: Redis caching for frequently accessed usage data
- **Batch Processing**: Bulk operations for large usage datasets

## Monitoring

The system provides comprehensive monitoring:

- **Usage Trends**: Track usage patterns over time
- **Cost Alerts**: Automated alerts for unusual cost spikes
- **Performance Metrics**: API response times and error rates
- **Billing Health**: Monitor billing integration status

## Future Enhancements

- **Usage Forecasting**: Predict future usage based on trends
- **Custom Billing Cycles**: Support for annual billing and custom periods
- **Usage Optimization**: Recommendations for cost optimization
- **Advanced Analytics**: Detailed usage breakdowns and insights
- **Multi-currency Support**: Support for different billing currencies