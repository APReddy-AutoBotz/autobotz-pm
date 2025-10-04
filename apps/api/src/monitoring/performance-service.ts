import { EventEmitter } from 'events';

export interface PerformanceMetric {
  id: string;
  name: string;
  value: number;
  unit: string;
  timestamp: Date;
  tags: Record<string, string>;
  organizationId?: string;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: string;
  threshold: number;
  operator: 'gt' | 'lt' | 'eq';
  enabled: boolean;
  organizationId?: string;
}

export interface PerformanceAlert {
  id: string;
  ruleId: string;
  metric: PerformanceMetric;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: Date;
  acknowledged: boolean;
}

export class PerformanceMonitoringService extends EventEmitter {
  private metrics: Map<string, PerformanceMetric[]> = new Map();
  private alertRules: Map<string, AlertRule> = new Map();
  private alerts: PerformanceAlert[] = [];

  constructor() {
    super();
    this.setupDefaultAlertRules();
  }

  recordMetric(metric: Omit<PerformanceMetric, 'id' | 'timestamp'>): void {
    const fullMetric: PerformanceMetric = {
      ...metric,
      id: this.generateId(),
      timestamp: new Date()
    };

    const key = `${metric.organizationId || 'global'}:${metric.name}`;
    if (!this.metrics.has(key)) {
      this.metrics.set(key, []);
    }

    const metricsList = this.metrics.get(key)!;
    metricsList.push(fullMetric);

    // Keep only last 1000 metrics per key
    if (metricsList.length > 1000) {
      metricsList.shift();
    }

    this.checkAlertRules(fullMetric);
    this.emit('metric', fullMetric);
  }

  getMetrics(
    name: string,
    organizationId?: string,
    timeRange?: { start: Date; end: Date }
  ): PerformanceMetric[] {
    const key = `${organizationId || 'global'}:${name}`;
    const metrics = this.metrics.get(key) || [];

    if (!timeRange) {
      return metrics;
    }

    return metrics.filter(
      m => m.timestamp >= timeRange.start && m.timestamp <= timeRange.end
    );
  }

  addAlertRule(rule: Omit<AlertRule, 'id'>): AlertRule {
    const fullRule: AlertRule = {
      ...rule,
      id: this.generateId()
    };

    this.alertRules.set(fullRule.id, fullRule);
    return fullRule;
  }

  getAlerts(organizationId?: string): PerformanceAlert[] {
    if (!organizationId) {
      return this.alerts;
    }

    return this.alerts.filter(
      alert => {
        const rule = this.alertRules.get(alert.ruleId);
        return rule?.organizationId === organizationId;
      }
    );
  }

  acknowledgeAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.emit('alertAcknowledged', alert);
    }
  }

  private checkAlertRules(metric: PerformanceMetric): void {
    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;
      if (rule.organizationId && rule.organizationId !== metric.organizationId) continue;
      if (rule.metric !== metric.name) continue;

      const shouldAlert = this.evaluateRule(rule, metric.value);
      if (shouldAlert) {
        this.createAlert(rule, metric);
      }
    }
  }

  private evaluateRule(rule: AlertRule, value: number): boolean {
    switch (rule.operator) {
      case 'gt':
        return value > rule.threshold;
      case 'lt':
        return value < rule.threshold;
      case 'eq':
        return value === rule.threshold;
      default:
        return false;
    }
  }

  private createAlert(rule: AlertRule, metric: PerformanceMetric): void {
    const alert: PerformanceAlert = {
      id: this.generateId(),
      ruleId: rule.id,
      metric,
      message: `${rule.name}: ${metric.name} is ${metric.value}${metric.unit}, threshold: ${rule.threshold}`,
      severity: this.calculateSeverity(rule, metric.value),
      timestamp: new Date(),
      acknowledged: false
    };

    this.alerts.push(alert);

    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts.shift();
    }

    this.emit('alert', alert);
  }

  private calculateSeverity(rule: AlertRule, value: number): PerformanceAlert['severity'] {
    const deviation = Math.abs(value - rule.threshold) / rule.threshold;
    
    if (deviation > 0.5) return 'critical';
    if (deviation > 0.3) return 'high';
    if (deviation > 0.1) return 'medium';
    return 'low';
  }

  private setupDefaultAlertRules(): void {
    // Document generation performance
    this.addAlertRule({
      name: 'Document Generation Timeout',
      metric: 'document_generation_duration',
      threshold: 30000, // 30 seconds
      operator: 'gt',
      enabled: true
    });

    // API response time
    this.addAlertRule({
      name: 'API Response Time High',
      metric: 'api_response_time',
      threshold: 2000, // 2 seconds
      operator: 'gt',
      enabled: true
    });

    // Flow rendering performance
    this.addAlertRule({
      name: 'Flow Rendering Slow',
      metric: 'flow_render_time',
      threshold: 5000, // 5 seconds
      operator: 'gt',
      enabled: true
    });

    // Memory usage
    this.addAlertRule({
      name: 'High Memory Usage',
      metric: 'memory_usage_percent',
      threshold: 85,
      operator: 'gt',
      enabled: true
    });
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }
}

export const performanceMonitoring = new PerformanceMonitoringService();