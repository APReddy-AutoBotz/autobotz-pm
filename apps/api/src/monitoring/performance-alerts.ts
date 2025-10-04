/**
 * Performance monitoring and alerting system
 * Implements real-time performance tracking with automated alerts
 */

import { EventEmitter } from 'events';

export interface PerformanceAlert {
  id: string;
  type: 'budget_violation' | 'performance_degradation' | 'error_spike' | 'resource_exhaustion';
  severity: 'low' | 'medium' | 'high' | 'critical';
  metric: string;
  threshold: number;
  actualValue: number;
  route?: string;
  timestamp: number;
  description: string;
  metadata?: Record<string, any>;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: string;
  condition: 'greater_than' | 'less_than' | 'equals' | 'not_equals';
  threshold: number;
  duration: number; // Duration in ms before triggering
  severity: PerformanceAlert['severity'];
  enabled: boolean;
  routes?: string[]; // Specific routes to monitor
  actions: AlertAction[];
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'slack' | 'log' | 'auto_scale';
  config: Record<string, any>;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  route?: string;
  userId?: string;
  metadata?: Record<string, any>;
}

class PerformanceAlertManager extends EventEmitter {
  private alerts: PerformanceAlert[] = [];
  private rules: AlertRule[] = [];
  private metrics: PerformanceMetric[] = [];
  private metricBuffer = new Map<string, PerformanceMetric[]>();
  private alertCooldowns = new Map<string, number>();
  private readonly maxMetricsHistory = 10000;
  private readonly bufferFlushInterval = 5000; // 5 seconds

  constructor() {
    super();
    this.setupDefaultRules();
    this.startMetricBufferFlush();
  }

  private setupDefaultRules(): void {
    this.rules = [
      {
        id: 'lcp-budget',
        name: 'LCP Budget Violation',
        metric: 'lcp',
        condition: 'greater_than',
        threshold: 1500, // 1.5s
        duration: 0,
        severity: 'high',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.PERFORMANCE_WEBHOOK_URL } },
        ],
      },
      {
        id: 'tti-budget',
        name: 'TTI Budget Violation',
        metric: 'tti',
        condition: 'greater_than',
        threshold: 2000, // 2.0s
        duration: 0,
        severity: 'high',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.PERFORMANCE_WEBHOOK_URL } },
        ],
      },
      {
        id: 'cls-budget',
        name: 'CLS Budget Violation',
        metric: 'cls',
        condition: 'greater_than',
        threshold: 0.02,
        duration: 0,
        severity: 'medium',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
        ],
      },
      {
        id: 'js-size-budget',
        name: 'JavaScript Bundle Size Budget Violation',
        metric: 'jsSize',
        condition: 'greater_than',
        threshold: 1.2, // 1.2MB
        duration: 0,
        severity: 'medium',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.PERFORMANCE_WEBHOOK_URL } },
        ],
      },
      {
        id: 'api-response-time',
        name: 'API Response Time Degradation',
        metric: 'api_response_time',
        condition: 'greater_than',
        threshold: 1000, // 1s
        duration: 30000, // 30s
        severity: 'high',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.PERFORMANCE_WEBHOOK_URL } },
          { type: 'auto_scale', config: { target: 'api', factor: 1.5 } },
        ],
      },
      {
        id: 'error-rate-spike',
        name: 'Error Rate Spike',
        metric: 'error_rate',
        condition: 'greater_than',
        threshold: 5, // 5%
        duration: 60000, // 1 minute
        severity: 'critical',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.CRITICAL_WEBHOOK_URL } },
          { type: 'email', config: { recipients: process.env.ALERT_EMAIL_RECIPIENTS?.split(',') } },
        ],
      },
      {
        id: 'memory-usage',
        name: 'High Memory Usage',
        metric: 'memory_usage_percent',
        condition: 'greater_than',
        threshold: 85, // 85%
        duration: 120000, // 2 minutes
        severity: 'high',
        enabled: true,
        actions: [
          { type: 'log', config: {} },
          { type: 'webhook', config: { url: process.env.PERFORMANCE_WEBHOOK_URL } },
        ],
      },
    ];
  }

  private startMetricBufferFlush(): void {
    setInterval(() => {
      this.flushMetricBuffer();
    }, this.bufferFlushInterval);
  }

  private flushMetricBuffer(): void {
    for (const [metricName, bufferedMetrics] of this.metricBuffer.entries()) {
      if (bufferedMetrics.length === 0) continue;

      // Calculate aggregated values
      const avgValue = bufferedMetrics.reduce((sum, m) => sum + m.value, 0) / bufferedMetrics.length;
      const maxValue = Math.max(...bufferedMetrics.map(m => m.value));
      const minValue = Math.min(...bufferedMetrics.map(m => m.value));

      // Check rules for aggregated metrics
      this.checkRulesForMetric({
        name: metricName,
        value: avgValue,
        timestamp: Date.now(),
        metadata: {
          aggregation: 'average',
          count: bufferedMetrics.length,
          max: maxValue,
          min: minValue,
        },
      });

      // Clear buffer
      this.metricBuffer.set(metricName, []);
    }
  }

  /**
   * Record a performance metric
   */
  recordMetric(metric: PerformanceMetric): void {
    // Add to metrics history
    this.metrics.push(metric);
    if (this.metrics.length > this.maxMetricsHistory) {
      this.metrics.shift();
    }

    // Add to buffer for aggregation
    if (!this.metricBuffer.has(metric.name)) {
      this.metricBuffer.set(metric.name, []);
    }
    this.metricBuffer.get(metric.name)!.push(metric);

    // Check rules immediately for critical metrics
    if (this.isCriticalMetric(metric.name)) {
      this.checkRulesForMetric(metric);
    }

    this.emit('metric_recorded', metric);
  }

  private isCriticalMetric(metricName: string): boolean {
    const criticalMetrics = ['lcp', 'tti', 'cls', 'jsSize', 'error_rate'];
    return criticalMetrics.includes(metricName);
  }

  private checkRulesForMetric(metric: PerformanceMetric): void {
    const applicableRules = this.rules.filter(rule => 
      rule.enabled && 
      rule.metric === metric.name &&
      (!rule.routes || rule.routes.includes(metric.route || ''))
    );

    for (const rule of applicableRules) {
      if (this.evaluateRule(rule, metric)) {
        this.triggerAlert(rule, metric);
      }
    }
  }

  private evaluateRule(rule: AlertRule, metric: PerformanceMetric): boolean {
    const { condition, threshold, duration } = rule;
    const { value, timestamp } = metric;

    // Check condition
    let conditionMet = false;
    switch (condition) {
      case 'greater_than':
        conditionMet = value > threshold;
        break;
      case 'less_than':
        conditionMet = value < threshold;
        break;
      case 'equals':
        conditionMet = value === threshold;
        break;
      case 'not_equals':
        conditionMet = value !== threshold;
        break;
    }

    if (!conditionMet) return false;

    // Check duration if specified
    if (duration > 0) {
      const recentMetrics = this.metrics.filter(m => 
        m.name === metric.name &&
        m.timestamp >= timestamp - duration &&
        m.route === metric.route
      );

      // All recent metrics must meet the condition
      return recentMetrics.every(m => {
        switch (condition) {
          case 'greater_than': return m.value > threshold;
          case 'less_than': return m.value < threshold;
          case 'equals': return m.value === threshold;
          case 'not_equals': return m.value !== threshold;
          default: return false;
        }
      });
    }

    return true;
  }

  private triggerAlert(rule: AlertRule, metric: PerformanceMetric): void {
    const cooldownKey = `${rule.id}-${metric.route || 'global'}`;
    const now = Date.now();
    
    // Check cooldown (prevent spam)
    const lastAlert = this.alertCooldowns.get(cooldownKey);
    const cooldownPeriod = this.getCooldownPeriod(rule.severity);
    
    if (lastAlert && now - lastAlert < cooldownPeriod) {
      return;
    }

    const alert: PerformanceAlert = {
      id: `alert-${now}-${Math.random().toString(36).substr(2, 9)}`,
      type: this.getAlertType(rule.metric),
      severity: rule.severity,
      metric: rule.metric,
      threshold: rule.threshold,
      actualValue: metric.value,
      route: metric.route,
      timestamp: now,
      description: this.generateAlertDescription(rule, metric),
      metadata: {
        ruleId: rule.id,
        ruleName: rule.name,
        userId: metric.userId,
        ...metric.metadata,
      },
    };

    this.alerts.push(alert);
    this.alertCooldowns.set(cooldownKey, now);

    // Execute alert actions
    this.executeAlertActions(rule.actions, alert);

    this.emit('alert_triggered', alert);
  }

  private getCooldownPeriod(severity: PerformanceAlert['severity']): number {
    switch (severity) {
      case 'critical': return 60000; // 1 minute
      case 'high': return 300000; // 5 minutes
      case 'medium': return 900000; // 15 minutes
      case 'low': return 1800000; // 30 minutes
      default: return 300000;
    }
  }

  private getAlertType(metric: string): PerformanceAlert['type'] {
    if (['lcp', 'tti', 'cls', 'jsSize'].includes(metric)) {
      return 'budget_violation';
    }
    if (metric.includes('error')) {
      return 'error_spike';
    }
    if (metric.includes('memory') || metric.includes('cpu')) {
      return 'resource_exhaustion';
    }
    return 'performance_degradation';
  }

  private generateAlertDescription(rule: AlertRule, metric: PerformanceMetric): string {
    const route = metric.route ? ` on route ${metric.route}` : '';
    return `${rule.name}: ${metric.name} = ${metric.value.toFixed(2)} exceeds threshold of ${rule.threshold}${route}`;
  }

  private async executeAlertActions(actions: AlertAction[], alert: PerformanceAlert): Promise<void> {
    for (const action of actions) {
      try {
        await this.executeAction(action, alert);
      } catch (error) {
        console.error('Failed to execute alert action:', action.type, error);
      }
    }
  }

  private async executeAction(action: AlertAction, alert: PerformanceAlert): Promise<void> {
    switch (action.type) {
      case 'log':
        console.warn(`PERFORMANCE ALERT [${alert.severity.toUpperCase()}]:`, alert.description);
        break;

      case 'webhook':
        if (action.config.url) {
          await fetch(action.config.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              alert,
              timestamp: new Date().toISOString(),
              source: 'AutoBotZ Performance Monitor',
            }),
          });
        }
        break;

      case 'email':
        if (action.config.recipients?.length > 0) {
          // Email implementation would go here
          console.log('Email alert sent to:', action.config.recipients);
        }
        break;

      case 'slack':
        if (action.config.webhook_url) {
          await fetch(action.config.webhook_url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: `🚨 Performance Alert: ${alert.description}`,
              attachments: [{
                color: this.getSlackColor(alert.severity),
                fields: [
                  { title: 'Metric', value: alert.metric, short: true },
                  { title: 'Value', value: alert.actualValue.toString(), short: true },
                  { title: 'Threshold', value: alert.threshold.toString(), short: true },
                  { title: 'Route', value: alert.route || 'Global', short: true },
                ],
                ts: Math.floor(alert.timestamp / 1000),
              }],
            }),
          });
        }
        break;

      case 'auto_scale':
        // Auto-scaling logic would go here
        console.log('Auto-scaling triggered:', action.config);
        break;
    }
  }

  private getSlackColor(severity: PerformanceAlert['severity']): string {
    switch (severity) {
      case 'critical': return 'danger';
      case 'high': return 'warning';
      case 'medium': return '#ffcc00';
      case 'low': return 'good';
      default: return '#cccccc';
    }
  }

  /**
   * Get recent alerts
   */
  getAlerts(limit: number = 100, severity?: PerformanceAlert['severity']): PerformanceAlert[] {
    let filtered = this.alerts;
    
    if (severity) {
      filtered = filtered.filter(alert => alert.severity === severity);
    }

    return filtered
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get performance metrics
   */
  getMetrics(
    metricName?: string,
    route?: string,
    since?: number,
    limit: number = 1000
  ): PerformanceMetric[] {
    let filtered = this.metrics;

    if (metricName) {
      filtered = filtered.filter(m => m.name === metricName);
    }

    if (route) {
      filtered = filtered.filter(m => m.route === route);
    }

    if (since) {
      filtered = filtered.filter(m => m.timestamp >= since);
    }

    return filtered
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(timeWindow: number = 3600000): {
    alerts: { total: number; by_severity: Record<string, number> };
    metrics: { total: number; by_metric: Record<string, number> };
    top_issues: Array<{ metric: string; route?: string; count: number }>;
  } {
    const since = Date.now() - timeWindow;
    const recentAlerts = this.alerts.filter(a => a.timestamp >= since);
    const recentMetrics = this.metrics.filter(m => m.timestamp >= since);

    const alertsBySeverity = recentAlerts.reduce((acc, alert) => {
      acc[alert.severity] = (acc[alert.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const metricsByName = recentMetrics.reduce((acc, metric) => {
      acc[metric.name] = (acc[metric.name] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const issueGroups = recentAlerts.reduce((acc, alert) => {
      const key = `${alert.metric}-${alert.route || 'global'}`;
      if (!acc[key]) {
        acc[key] = { metric: alert.metric, route: alert.route, count: 0 };
      }
      acc[key].count++;
      return acc;
    }, {} as Record<string, { metric: string; route?: string; count: number }>);

    const topIssues = Object.values(issueGroups)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      alerts: {
        total: recentAlerts.length,
        by_severity: alertsBySeverity,
      },
      metrics: {
        total: recentMetrics.length,
        by_metric: metricsByName,
      },
      top_issues: topIssues,
    };
  }

  /**
   * Add or update alert rule
   */
  setAlertRule(rule: AlertRule): void {
    const existingIndex = this.rules.findIndex(r => r.id === rule.id);
    if (existingIndex >= 0) {
      this.rules[existingIndex] = rule;
    } else {
      this.rules.push(rule);
    }
  }

  /**
   * Remove alert rule
   */
  removeAlertRule(ruleId: string): void {
    this.rules = this.rules.filter(r => r.id !== ruleId);
  }

  /**
   * Get alert rules
   */
  getAlertRules(): AlertRule[] {
    return [...this.rules];
  }
}

export const performanceAlertManager = new PerformanceAlertManager();