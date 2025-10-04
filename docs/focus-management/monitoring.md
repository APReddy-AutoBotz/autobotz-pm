# Focus Management Monitoring

## Overview

This guide covers production monitoring setup for detecting and tracking focus-related issues in the AutoBotZ PM platform.

## Monitoring Architecture

### Focus Event Tracking
The system tracks focus events and potential issues through:
- Client-side event collection
- Server-side aggregation and analysis
- Real-time alerting for critical issues
- Historical trend analysis

### Key Metrics

#### Focus Health Metrics
- **Focus Loss Rate**: Percentage of focus events that result in unexpected loss
- **Restoration Success Rate**: Percentage of successful focus restorations
- **Input Abandonment Rate**: Users leaving inputs due to focus issues
- **Re-render Impact**: Performance impact of focus management

#### User Experience Metrics
- **Typing Interruption Rate**: Frequency of typing interruptions
- **Form Completion Rate**: Success rate of form submissions
- **User Session Duration**: Impact on overall session engagement
- **Error Rate**: Focus-related JavaScript errors

## Implementation

### Client-Side Monitoring

```typescript
// Focus event collector
class FocusMonitor {
  private events: FocusEvent[] = [];
  private config = {
    batchSize: 50,
    flushInterval: 30000, // 30 seconds
    endpoint: '/api/monitoring/focus-events'
  };

  trackFocusEvent(event: FocusEventData) {
    this.events.push({
      ...event,
      timestamp: Date.now(),
      userAgent: navigator.userAgent,
      sessionId: this.getSessionId()
    });

    if (this.events.length >= this.config.batchSize) {
      this.flush();
    }
  }

  private async flush() {
    if (this.events.length === 0) return;

    try {
      await fetch(this.config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: this.events })
      });
      this.events = [];
    } catch (error) {
      console.warn('Failed to send focus events:', error);
    }
  }
}
```

### Server-Side Aggregation

```typescript
// Focus metrics service
export class FocusMetricsService {
  async recordFocusEvents(events: FocusEvent[]) {
    const metrics = this.aggregateEvents(events);
    
    // Store in time-series database
    await this.storeMetrics(metrics);
    
    // Check for alerts
    await this.checkAlerts(metrics);
  }

  private aggregateEvents(events: FocusEvent[]) {
    return {
      focusLossCount: events.filter(e => e.type === 'focus_loss').length,
      restorationCount: events.filter(e => e.type === 'restoration').length,
      errorCount: events.filter(e => e.type === 'error').length,
      avgRestorationTime: this.calculateAvgRestorationTime(events),
      browserBreakdown: this.groupByBrowser(events),
      componentBreakdown: this.groupByComponent(events)
    };
  }

  private async checkAlerts(metrics: FocusMetrics) {
    // Alert if focus loss rate exceeds threshold
    if (metrics.focusLossRate > 0.05) { // 5% threshold
      await this.sendAlert({
        type: 'HIGH_FOCUS_LOSS_RATE',
        value: metrics.focusLossRate,
        threshold: 0.05
      });
    }

    // Alert if restoration success rate drops
    if (metrics.restorationSuccessRate < 0.95) { // 95% threshold
      await this.sendAlert({
        type: 'LOW_RESTORATION_SUCCESS',
        value: metrics.restorationSuccessRate,
        threshold: 0.95
      });
    }
  }
}
```

## Dashboard Configuration

### Key Performance Indicators (KPIs)

#### Focus Health Dashboard
```json
{
  "dashboard": "Focus Health",
  "panels": [
    {
      "title": "Focus Loss Rate",
      "type": "stat",
      "targets": [
        {
          "expr": "rate(focus_loss_total[5m])",
          "legendFormat": "Focus Loss Rate"
        }
      ],
      "thresholds": [
        { "value": 0.02, "color": "green" },
        { "value": 0.05, "color": "yellow" },
        { "value": 0.1, "color": "red" }
      ]
    },
    {
      "title": "Restoration Success Rate",
      "type": "stat",
      "targets": [
        {
          "expr": "rate(focus_restoration_success_total[5m]) / rate(focus_restoration_attempts_total[5m])",
          "legendFormat": "Success Rate"
        }
      ]
    },
    {
      "title": "Focus Events by Browser",
      "type": "pie",
      "targets": [
        {
          "expr": "sum by (browser) (focus_events_total)",
          "legendFormat": "{{browser}}"
        }
      ]
    }
  ]
}
```

### Alert Rules

#### Critical Alerts
```yaml
groups:
  - name: focus_management
    rules:
      - alert: HighFocusLossRate
        expr: rate(focus_loss_total[5m]) > 0.05
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "High focus loss rate detected"
          description: "Focus loss rate is {{ $value | humanizePercentage }} over the last 5 minutes"

      - alert: FocusRestorationFailure
        expr: rate(focus_restoration_success_total[5m]) / rate(focus_restoration_attempts_total[5m]) < 0.95
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Focus restoration success rate below threshold"
          description: "Restoration success rate is {{ $value | humanizePercentage }}"

      - alert: FocusErrorSpike
        expr: rate(focus_errors_total[1m]) > 0.1
        for: 30s
        labels:
          severity: critical
        annotations:
          summary: "Spike in focus-related errors"
          description: "Focus error rate is {{ $value }} errors per second"
```

## Health Checks

### Focus System Health Endpoint

```typescript
// Health check endpoint
app.get('/api/monitoring/focus-health', async (req, res) => {
  try {
    const health = await focusHealthService.getSystemHealth();
    
    res.json({
      status: health.overall,
      timestamp: new Date().toISOString(),
      checks: {
        focusLossRate: {
          status: health.focusLossRate < 0.05 ? 'healthy' : 'degraded',
          value: health.focusLossRate,
          threshold: 0.05
        },
        restorationRate: {
          status: health.restorationRate > 0.95 ? 'healthy' : 'degraded',
          value: health.restorationRate,
          threshold: 0.95
        },
        errorRate: {
          status: health.errorRate < 0.01 ? 'healthy' : 'degraded',
          value: health.errorRate,
          threshold: 0.01
        }
      },
      metrics: {
        totalEvents: health.totalEvents,
        activeUsers: health.activeUsers,
        affectedComponents: health.affectedComponents
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});
```

## Automated Monitoring

### Focus Issue Detection

```typescript
// Automated issue detection
export class FocusIssueDetector {
  async detectIssues() {
    const issues = [];
    
    // Detect components with high focus loss
    const problematicComponents = await this.findProblematicComponents();
    if (problematicComponents.length > 0) {
      issues.push({
        type: 'PROBLEMATIC_COMPONENTS',
        components: problematicComponents,
        severity: 'high'
      });
    }
    
    // Detect browser-specific issues
    const browserIssues = await this.detectBrowserIssues();
    if (browserIssues.length > 0) {
      issues.push({
        type: 'BROWSER_SPECIFIC_ISSUES',
        browsers: browserIssues,
        severity: 'medium'
      });
    }
    
    // Detect performance degradation
    const performanceIssues = await this.detectPerformanceIssues();
    if (performanceIssues.length > 0) {
      issues.push({
        type: 'PERFORMANCE_DEGRADATION',
        issues: performanceIssues,
        severity: 'medium'
      });
    }
    
    return issues;
  }

  private async findProblematicComponents() {
    const query = `
      SELECT component_name, 
             COUNT(*) as focus_loss_count,
             COUNT(*) / SUM(COUNT(*)) OVER() as focus_loss_rate
      FROM focus_events 
      WHERE event_type = 'focus_loss' 
        AND timestamp > NOW() - INTERVAL '1 hour'
      GROUP BY component_name
      HAVING focus_loss_rate > 0.1
      ORDER BY focus_loss_rate DESC
    `;
    
    return await this.db.query(query);
  }
}
```

## Reporting

### Daily Focus Health Report

```typescript
// Daily report generator
export class FocusReportGenerator {
  async generateDailyReport(date: Date) {
    const metrics = await this.getFocusMetrics(date);
    
    return {
      date: date.toISOString().split('T')[0],
      summary: {
        totalFocusEvents: metrics.totalEvents,
        focusLossRate: metrics.focusLossRate,
        restorationSuccessRate: metrics.restorationSuccessRate,
        affectedUsers: metrics.affectedUsers,
        topIssues: metrics.topIssues
      },
      trends: {
        focusLossRateTrend: metrics.focusLossRateTrend,
        restorationRateTrend: metrics.restorationRateTrend,
        userImpactTrend: metrics.userImpactTrend
      },
      recommendations: this.generateRecommendations(metrics)
    };
  }

  private generateRecommendations(metrics: FocusMetrics) {
    const recommendations = [];
    
    if (metrics.focusLossRate > 0.05) {
      recommendations.push({
        priority: 'high',
        action: 'Investigate components with high focus loss rate',
        components: metrics.problematicComponents
      });
    }
    
    if (metrics.browserSpecificIssues.length > 0) {
      recommendations.push({
        priority: 'medium',
        action: 'Address browser-specific focus issues',
        browsers: metrics.browserSpecificIssues
      });
    }
    
    return recommendations;
  }
}
```

## Integration with Existing Monitoring

### Grafana Integration
- Import focus management dashboard templates
- Configure data sources for focus metrics
- Set up alert notification channels
- Create custom panels for specific use cases

### Application Performance Monitoring (APM)
- Integrate with existing APM tools (New Relic, DataDog, etc.)
- Add focus-specific custom metrics
- Set up distributed tracing for focus events
- Monitor impact on overall application performance

### Log Aggregation
- Configure log shipping for focus events
- Set up log parsing and indexing
- Create search queries for focus issue investigation
- Implement log-based alerting for critical issues