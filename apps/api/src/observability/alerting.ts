import { getPerformanceMonitor, PerformanceAlert } from './performance-monitor';
import { getAnalyticsService } from './analytics';
import { getTelemetryService } from './telemetry';

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  conditions: AlertCondition[];
  actions: AlertAction[];
  cooldownMinutes: number;
  severity: 'info' | 'warning' | 'critical';
  orgId?: string; // If specified, only applies to this org
}

export interface AlertCondition {
  metric: string;
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  timeWindowMinutes: number;
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'slack' | 'log';
  config: Record<string, any>;
}

export interface AlertInstance {
  id: string;
  ruleId: string;
  triggeredAt: Date;
  resolvedAt?: Date;
  status: 'active' | 'resolved' | 'suppressed';
  value: number;
  threshold: number;
  message: string;
  orgId?: string;
}

export class AlertingService {
  private performanceMonitor = getPerformanceMonitor();
  private analytics = getAnalyticsService();
  private telemetry = getTelemetryService();
  private rules: Map<string, AlertRule> = new Map();
  private activeAlerts: Map<string, AlertInstance> = new Map();
  private lastEvaluationTime: Map<string, Date> = new Map();

  constructor() {
    this.initializeDefaultRules();
    this.startEvaluationLoop();
  }

  // Rule management
  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
  }

  removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
    // Resolve any active alerts for this rule
    for (const [alertId, alert] of this.activeAlerts.entries()) {
      if (alert.ruleId === ruleId) {
        this.resolveAlert(alertId);
      }
    }
  }

  updateRule(ruleId: string, updates: Partial<AlertRule>): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      this.rules.set(ruleId, { ...rule, ...updates });
    }
  }

  getRules(orgId?: string): AlertRule[] {
    return Array.from(this.rules.values()).filter(
      rule => !orgId || !rule.orgId || rule.orgId === orgId
    );
  }

  // Alert management
  getActiveAlerts(orgId?: string): AlertInstance[] {
    return Array.from(this.activeAlerts.values()).filter(
      alert => alert.status === 'active' && (!orgId || alert.orgId === orgId)
    );
  }

  resolveAlert(alertId: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert && alert.status === 'active') {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();
      
      this.analytics.trackFeatureUsage({
        feature: 'alerting',
        action: 'alert_resolved',
        orgId: alert.orgId || 'system',
        success: true,
        metadata: {
          alert_id: alertId,
          rule_id: alert.ruleId,
          duration_minutes: alert.resolvedAt.getTime() - alert.triggeredAt.getTime(),
        }
      });
    }
  }

  suppressAlert(alertId: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.status = 'suppressed';
    }
  }

  // Evaluation engine
  private async evaluateRules(): Promise<void> {
    const now = new Date();
    
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      try {
        await this.evaluateRule(rule, now);
      } catch (error) {
        console.error(`Error evaluating alert rule ${rule.id}:`, error);
        
        this.analytics.trackFeatureUsage({
          feature: 'alerting',
          action: 'rule_evaluation_error',
          orgId: rule.orgId || 'system',
          success: false,
          metadata: {
            rule_id: rule.id,
            error_message: error instanceof Error ? error.message : 'Unknown error',
          }
        });
      }
    }
  }

  private async evaluateRule(rule: AlertRule, now: Date): Promise<void> {
    const lastEvaluation = this.lastEvaluationTime.get(rule.id);
    
    // Check cooldown
    if (lastEvaluation && (now.getTime() - lastEvaluation.getTime()) < rule.cooldownMinutes * 60 * 1000) {
      return;
    }

    let triggered = false;
    let value = 0;
    let message = '';

    // Evaluate all conditions (AND logic)
    for (const condition of rule.conditions) {
      const conditionResult = await this.evaluateCondition(condition, rule.orgId);
      
      if (!conditionResult.met) {
        triggered = false;
        break;
      }
      
      triggered = true;
      value = conditionResult.value;
      message = conditionResult.message;
    }

    if (triggered) {
      await this.triggerAlert(rule, value, message, now);
    } else {
      // Check if we should resolve any active alerts for this rule
      this.resolveAlertsForRule(rule.id);
    }

    this.lastEvaluationTime.set(rule.id, now);
  }

  private async evaluateCondition(condition: AlertCondition, orgId?: string): Promise<{
    met: boolean;
    value: number;
    message: string;
  }> {
    let value = 0;
    let message = '';

    switch (condition.metric) {
      case 'p95_latency':
        const systemMetrics = this.performanceMonitor.getSystemMetrics();
        value = systemMetrics.overallLatency.p95;
        message = `P95 latency is ${value}ms`;
        break;

      case 'error_rate':
        const errorMetrics = this.performanceMonitor.getSystemMetrics();
        value = errorMetrics.overallErrorRate.rate * 100;
        message = `Error rate is ${value.toFixed(2)}%`;
        break;

      case 'feature_success_rate':
        if (orgId) {
          const insights = this.analytics.getFeatureUsageInsights(orgId, {
            start: new Date(Date.now() - condition.timeWindowMinutes * 60 * 1000),
            end: new Date(),
          });
          value = insights.successRate;
          message = `Feature success rate is ${value.toFixed(2)}%`;
        }
        break;

      case 'active_users':
        if (orgId) {
          const behaviorInsights = this.analytics.getUserBehaviorInsights(orgId, {
            start: new Date(Date.now() - condition.timeWindowMinutes * 60 * 1000),
            end: new Date(),
          });
          value = behaviorInsights.uniqueUsers;
          message = `Active users: ${value}`;
        }
        break;

      case 'ai_token_usage':
        // This would require additional tracking in the analytics service
        // For now, we'll use a placeholder
        value = 0;
        message = 'AI token usage monitoring not implemented';
        break;

      default:
        return { met: false, value: 0, message: `Unknown metric: ${condition.metric}` };
    }

    const met = this.evaluateOperator(value, condition.operator, condition.threshold);
    return { met, value, message };
  }

  private evaluateOperator(value: number, operator: string, threshold: number): boolean {
    switch (operator) {
      case 'gt': return value > threshold;
      case 'gte': return value >= threshold;
      case 'lt': return value < threshold;
      case 'lte': return value <= threshold;
      case 'eq': return value === threshold;
      default: return false;
    }
  }

  private async triggerAlert(rule: AlertRule, value: number, message: string, triggeredAt: Date): Promise<void> {
    // Check if there's already an active alert for this rule
    const existingAlert = Array.from(this.activeAlerts.values()).find(
      alert => alert.ruleId === rule.id && alert.status === 'active'
    );

    if (existingAlert) {
      return; // Don't create duplicate alerts
    }

    const alertId = `alert_${rule.id}_${triggeredAt.getTime()}`;
    const alert: AlertInstance = {
      id: alertId,
      ruleId: rule.id,
      triggeredAt,
      status: 'active',
      value,
      threshold: rule.conditions[0]?.threshold || 0,
      message: `${rule.name}: ${message}`,
      orgId: rule.orgId,
    };

    this.activeAlerts.set(alertId, alert);

    // Execute alert actions
    for (const action of rule.actions) {
      try {
        await this.executeAction(action, alert, rule);
      } catch (error) {
        console.error(`Error executing alert action:`, error);
      }
    }

    // Track alert in analytics
    this.analytics.trackFeatureUsage({
      feature: 'alerting',
      action: 'alert_triggered',
      orgId: rule.orgId || 'system',
      success: true,
      metadata: {
        alert_id: alertId,
        rule_id: rule.id,
        severity: rule.severity,
        value,
        threshold: rule.conditions[0]?.threshold,
      }
    });
  }

  private resolveAlertsForRule(ruleId: string): void {
    for (const [alertId, alert] of this.activeAlerts.entries()) {
      if (alert.ruleId === ruleId && alert.status === 'active') {
        this.resolveAlert(alertId);
      }
    }
  }

  private async executeAction(action: AlertAction, alert: AlertInstance, rule: AlertRule): Promise<void> {
    switch (action.type) {
      case 'log':
        console.log(`ALERT: ${alert.message}`, {
          alertId: alert.id,
          ruleId: rule.id,
          severity: rule.severity,
          value: alert.value,
          threshold: alert.threshold,
          orgId: alert.orgId,
        });
        break;

      case 'webhook':
        if (action.config.url) {
          await this.sendWebhook(action.config.url, alert, rule);
        }
        break;

      case 'email':
        // Email implementation would go here
        console.log(`Email alert would be sent to: ${action.config.recipients}`);
        break;

      case 'slack':
        // Slack implementation would go here
        console.log(`Slack alert would be sent to: ${action.config.channel}`);
        break;

      default:
        console.warn(`Unknown alert action type: ${action.type}`);
    }
  }

  private async sendWebhook(url: string, alert: AlertInstance, rule: AlertRule): Promise<void> {
    const payload = {
      alert: {
        id: alert.id,
        message: alert.message,
        severity: rule.severity,
        value: alert.value,
        threshold: alert.threshold,
        triggeredAt: alert.triggeredAt.toISOString(),
        orgId: alert.orgId,
      },
      rule: {
        id: rule.id,
        name: rule.name,
        description: rule.description,
      },
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Webhook failed with status: ${response.status}`);
      }
    } catch (error) {
      console.error('Webhook delivery failed:', error);
      throw error;
    }
  }

  private initializeDefaultRules(): void {
    // High latency alert
    this.addRule({
      id: 'high_latency',
      name: 'High P95 Latency',
      description: 'Alert when P95 latency exceeds 2 seconds',
      enabled: true,
      conditions: [
        {
          metric: 'p95_latency',
          operator: 'gt',
          threshold: 2000,
          timeWindowMinutes: 5,
        },
      ],
      actions: [
        {
          type: 'log',
          config: {},
        },
      ],
      cooldownMinutes: 5,
      severity: 'warning',
    });

    // High error rate alert
    this.addRule({
      id: 'high_error_rate',
      name: 'High Error Rate',
      description: 'Alert when error rate exceeds 5%',
      enabled: true,
      conditions: [
        {
          metric: 'error_rate',
          operator: 'gt',
          threshold: 5,
          timeWindowMinutes: 5,
        },
      ],
      actions: [
        {
          type: 'log',
          config: {},
        },
      ],
      cooldownMinutes: 5,
      severity: 'critical',
    });

    // Low feature success rate alert
    this.addRule({
      id: 'low_feature_success_rate',
      name: 'Low Feature Success Rate',
      description: 'Alert when feature success rate drops below 80%',
      enabled: true,
      conditions: [
        {
          metric: 'feature_success_rate',
          operator: 'lt',
          threshold: 80,
          timeWindowMinutes: 15,
        },
      ],
      actions: [
        {
          type: 'log',
          config: {},
        },
      ],
      cooldownMinutes: 10,
      severity: 'warning',
    });
  }

  private startEvaluationLoop(): void {
    // Evaluate rules every minute
    setInterval(() => {
      this.evaluateRules().catch(error => {
        console.error('Error in alert evaluation loop:', error);
      });
    }, 60 * 1000);

    // Clean up old resolved alerts every hour
    setInterval(() => {
      this.cleanupOldAlerts();
    }, 60 * 60 * 1000);
  }

  private cleanupOldAlerts(): void {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
    
    for (const [alertId, alert] of this.activeAlerts.entries()) {
      if (alert.status === 'resolved' && alert.resolvedAt && alert.resolvedAt < cutoff) {
        this.activeAlerts.delete(alertId);
      }
    }
  }

  // Export methods for monitoring
  getAlertingMetrics() {
    const activeAlerts = this.getActiveAlerts();
    const ruleCount = this.rules.size;
    const alertsByRule = new Map<string, number>();
    const alertsBySeverity = new Map<string, number>();

    for (const alert of activeAlerts) {
      const rule = this.rules.get(alert.ruleId);
      if (rule) {
        alertsByRule.set(rule.name, (alertsByRule.get(rule.name) || 0) + 1);
        alertsBySeverity.set(rule.severity, (alertsBySeverity.get(rule.severity) || 0) + 1);
      }
    }

    return {
      totalRules: ruleCount,
      activeAlerts: activeAlerts.length,
      alertsByRule: Object.fromEntries(alertsByRule),
      alertsBySeverity: Object.fromEntries(alertsBySeverity),
      timestamp: new Date().toISOString(),
    };
  }
}

// Singleton instance
let alertingService: AlertingService | null = null;

export function getAlertingService(): AlertingService {
  if (!alertingService) {
    alertingService = new AlertingService();
  }
  return alertingService;
}