import { getTelemetryService } from './telemetry';
import { createHash } from 'crypto';

export interface AnalyticsEvent {
  event: string;
  userId?: string;
  orgId: string;
  properties: Record<string, any>;
  timestamp: Date;
}

export interface FeatureUsageMetrics {
  feature: string;
  action: string;
  userId?: string;
  orgId: string;
  success: boolean;
  duration?: number;
  metadata?: Record<string, any>;
  timestamp: Date;
}

export interface UserBehaviorEvent {
  userId?: string;
  orgId: string;
  sessionId: string;
  event: string;
  page?: string;
  element?: string;
  properties: Record<string, any>;
  timestamp: Date;
}

export class AnalyticsService {
  private telemetry = getTelemetryService();
  private events: AnalyticsEvent[] = [];
  private featureMetrics: FeatureUsageMetrics[] = [];
  private behaviorEvents: UserBehaviorEvent[] = [];

  // Feature-level analytics tracking
  trackFeatureUsage(metrics: Omit<FeatureUsageMetrics, 'timestamp'>): void {
    const event: FeatureUsageMetrics = {
      ...metrics,
      timestamp: new Date(),
      userId: metrics.userId ? this.hashUserId(metrics.userId) : undefined,
      orgId: this.hashOrgId(metrics.orgId),
    };

    this.featureMetrics.push(event);

    // Record telemetry metrics
    this.telemetry.recordHttpRequest(
      'FEATURE_USAGE',
      `/features/${metrics.feature}/${metrics.action}`,
      metrics.success ? 200 : 500,
      metrics.duration || 0,
      metrics.orgId
    );

    // Track specific feature metrics
    this.trackSpecificFeature(event);
  }

  // Command palette usage tracking
  trackCommandPaletteUsage(action: string, userId?: string, orgId?: string, success: boolean = true): void {
    this.trackFeatureUsage({
      feature: 'command_palette',
      action,
      userId,
      orgId: orgId || 'unknown',
      success,
      metadata: { source: 'keyboard_shortcut' }
    });
  }

  // Document generation success rates
  trackDocumentGeneration(
    type: string,
    success: boolean,
    duration: number,
    userId?: string,
    orgId?: string,
    errorType?: string
  ): void {
    this.trackFeatureUsage({
      feature: 'document_generation',
      action: `generate_${type.toLowerCase()}`,
      userId,
      orgId: orgId || 'unknown',
      success,
      duration,
      metadata: {
        document_type: type,
        error_type: errorType,
      }
    });

    this.telemetry.recordDocumentGeneration(type, success, duration, orgId || 'unknown');
  }

  // Flow export usage tracking
  trackFlowExport(
    format: string,
    nodeCount: number,
    success: boolean,
    userId?: string,
    orgId?: string
  ): void {
    this.trackFeatureUsage({
      feature: 'flow_export',
      action: `export_${format}`,
      userId,
      orgId: orgId || 'unknown',
      success,
      metadata: {
        format,
        node_count: nodeCount,
      }
    });
  }

  // AI feature usage tracking
  trackAIFeatureUsage(
    feature: string,
    provider: string,
    tokens: number,
    success: boolean,
    userId?: string,
    orgId?: string
  ): void {
    this.trackFeatureUsage({
      feature: 'ai_features',
      action: feature,
      userId,
      orgId: orgId || 'unknown',
      success,
      metadata: {
        provider,
        tokens_used: tokens,
      }
    });
  }

  // User behavior analytics
  trackUserBehavior(event: Omit<UserBehaviorEvent, 'timestamp'>): void {
    const behaviorEvent: UserBehaviorEvent = {
      ...event,
      timestamp: new Date(),
      userId: event.userId ? this.hashUserId(event.userId) : undefined,
      orgId: this.hashOrgId(event.orgId),
      properties: this.sanitizeProperties(event.properties),
    };

    this.behaviorEvents.push(behaviorEvent);
  }

  // Page view tracking
  trackPageView(page: string, userId?: string, orgId?: string, sessionId?: string): void {
    this.trackUserBehavior({
      userId,
      orgId: orgId || 'unknown',
      sessionId: sessionId || 'unknown',
      event: 'page_view',
      page: this.sanitizePage(page),
      properties: {
        timestamp: new Date().toISOString(),
      }
    });
  }

  // User interaction tracking
  trackUserInteraction(
    element: string,
    action: string,
    userId?: string,
    orgId?: string,
    sessionId?: string,
    properties: Record<string, any> = {}
  ): void {
    this.trackUserBehavior({
      userId,
      orgId: orgId || 'unknown',
      sessionId: sessionId || 'unknown',
      event: 'user_interaction',
      element,
      properties: {
        action,
        ...properties,
      }
    });
  }

  // Get analytics insights
  getFeatureUsageInsights(orgId: string, timeRange: { start: Date; end: Date }) {
    const hashedOrgId = this.hashOrgId(orgId);
    const filteredMetrics = this.featureMetrics.filter(
      metric => 
        metric.orgId === hashedOrgId &&
        metric.timestamp >= timeRange.start &&
        metric.timestamp <= timeRange.end
    );

    return {
      totalEvents: filteredMetrics.length,
      successRate: this.calculateSuccessRate(filteredMetrics),
      featureBreakdown: this.getFeatureBreakdown(filteredMetrics),
      topFeatures: this.getTopFeatures(filteredMetrics),
      averageDuration: this.calculateAverageDuration(filteredMetrics),
    };
  }

  getUserBehaviorInsights(orgId: string, timeRange: { start: Date; end: Date }) {
    const hashedOrgId = this.hashOrgId(orgId);
    const filteredEvents = this.behaviorEvents.filter(
      event => 
        event.orgId === hashedOrgId &&
        event.timestamp >= timeRange.start &&
        event.timestamp <= timeRange.end
    );

    return {
      totalEvents: filteredEvents.length,
      uniqueUsers: new Set(filteredEvents.map(e => e.userId).filter(Boolean)).size,
      topPages: this.getTopPages(filteredEvents),
      userJourney: this.analyzeUserJourney(filteredEvents),
      engagementMetrics: this.calculateEngagementMetrics(filteredEvents),
    };
  }

  // Export data for SIEM systems
  exportForSIEM(orgId: string, timeRange: { start: Date; end: Date }) {
    const hashedOrgId = this.hashOrgId(orgId);
    
    const featureEvents = this.featureMetrics
      .filter(metric => 
        metric.orgId === hashedOrgId &&
        metric.timestamp >= timeRange.start &&
        metric.timestamp <= timeRange.end
      )
      .map(metric => ({
        timestamp: metric.timestamp.toISOString(),
        event_type: 'feature_usage',
        feature: metric.feature,
        action: metric.action,
        success: metric.success,
        duration: metric.duration,
        org_id: metric.orgId,
        user_id: metric.userId,
        metadata: metric.metadata,
      }));

    const behaviorEvents = this.behaviorEvents
      .filter(event => 
        event.orgId === hashedOrgId &&
        event.timestamp >= timeRange.start &&
        event.timestamp <= timeRange.end
      )
      .map(event => ({
        timestamp: event.timestamp.toISOString(),
        event_type: 'user_behavior',
        event: event.event,
        page: event.page,
        element: event.element,
        org_id: event.orgId,
        user_id: event.userId,
        session_id: event.sessionId,
        properties: event.properties,
      }));

    return {
      feature_events: featureEvents,
      behavior_events: behaviorEvents,
      export_timestamp: new Date().toISOString(),
      org_id: hashedOrgId,
    };
  }

  // Private helper methods
  private trackSpecificFeature(event: FeatureUsageMetrics): void {
    switch (event.feature) {
      case 'document_generation':
        this.telemetry.recordDocumentGeneration(
          event.metadata?.document_type || 'unknown',
          event.success,
          event.duration || 0,
          event.orgId
        );
        break;
      case 'flow_export':
        this.telemetry.recordFlowGeneration(
          'export',
          event.success,
          event.metadata?.node_count || 0,
          event.orgId
        );
        break;
      case 'ai_features':
        this.telemetry.recordAIRequest(
          event.metadata?.provider || 'unknown',
          'unknown',
          event.metadata?.tokens_used || 0,
          event.success,
          event.orgId
        );
        break;
    }
  }

  private calculateSuccessRate(metrics: FeatureUsageMetrics[]): number {
    if (metrics.length === 0) return 0;
    const successful = metrics.filter(m => m.success).length;
    return (successful / metrics.length) * 100;
  }

  private getFeatureBreakdown(metrics: FeatureUsageMetrics[]) {
    const breakdown: Record<string, { total: number; success: number; failure: number }> = {};
    
    metrics.forEach(metric => {
      if (!breakdown[metric.feature]) {
        breakdown[metric.feature] = { total: 0, success: 0, failure: 0 };
      }
      breakdown[metric.feature].total++;
      if (metric.success) {
        breakdown[metric.feature].success++;
      } else {
        breakdown[metric.feature].failure++;
      }
    });

    return breakdown;
  }

  private getTopFeatures(metrics: FeatureUsageMetrics[], limit: number = 10) {
    const featureCounts: Record<string, number> = {};
    metrics.forEach(metric => {
      featureCounts[metric.feature] = (featureCounts[metric.feature] || 0) + 1;
    });

    return Object.entries(featureCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit)
      .map(([feature, count]) => ({ feature, count }));
  }

  private calculateAverageDuration(metrics: FeatureUsageMetrics[]): number {
    const withDuration = metrics.filter(m => m.duration !== undefined);
    if (withDuration.length === 0) return 0;
    
    const total = withDuration.reduce((sum, m) => sum + (m.duration || 0), 0);
    return total / withDuration.length;
  }

  private getTopPages(events: UserBehaviorEvent[], limit: number = 10) {
    const pageCounts: Record<string, number> = {};
    events
      .filter(e => e.event === 'page_view' && e.page)
      .forEach(event => {
        pageCounts[event.page!] = (pageCounts[event.page!] || 0) + 1;
      });

    return Object.entries(pageCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit)
      .map(([page, count]) => ({ page, count }));
  }

  private analyzeUserJourney(events: UserBehaviorEvent[]) {
    const journeys: Record<string, string[]> = {};
    
    events
      .filter(e => e.userId && e.event === 'page_view')
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .forEach(event => {
        if (!journeys[event.userId!]) {
          journeys[event.userId!] = [];
        }
        if (event.page) {
          journeys[event.userId!].push(event.page);
        }
      });

    return journeys;
  }

  private calculateEngagementMetrics(events: UserBehaviorEvent[]) {
    const sessions: Record<string, { start: Date; end: Date; events: number }> = {};
    
    events.forEach(event => {
      if (!sessions[event.sessionId]) {
        sessions[event.sessionId] = {
          start: event.timestamp,
          end: event.timestamp,
          events: 0
        };
      }
      
      if (event.timestamp < sessions[event.sessionId].start) {
        sessions[event.sessionId].start = event.timestamp;
      }
      if (event.timestamp > sessions[event.sessionId].end) {
        sessions[event.sessionId].end = event.timestamp;
      }
      sessions[event.sessionId].events++;
    });

    const sessionDurations = Object.values(sessions).map(session => 
      session.end.getTime() - session.start.getTime()
    );

    return {
      totalSessions: Object.keys(sessions).length,
      averageSessionDuration: sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length,
      averageEventsPerSession: Object.values(sessions).reduce((sum, s) => sum + s.events, 0) / Object.keys(sessions).length,
    };
  }

  private sanitizeProperties(properties: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['password', 'token', 'key', 'secret', 'api_key', 'email'];

    for (const [key, value] of Object.entries(properties)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = sensitiveKeys.some(sensitive => lowerKey.includes(sensitive));
      
      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'string' && this.containsPII(value)) {
        sanitized[key] = this.redactPII(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private sanitizePage(page: string): string {
    // Remove sensitive path parameters
    return page
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[a-zA-Z0-9_-]{20,}/g, '/:token');
  }

  private containsPII(text: string): boolean {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const phoneRegex = /(\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/;
    return emailRegex.test(text) || phoneRegex.test(text);
  }

  private redactPII(text: string): string {
    return text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_REDACTED]')
      .replace(/(\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/g, '[PHONE_REDACTED]');
  }

  private hashUserId(userId: string): string {
    return createHash('sha256').update(userId).digest('hex').substring(0, 12);
  }

  private hashOrgId(orgId: string): string {
    return createHash('sha256').update(orgId).digest('hex').substring(0, 12);
  }
}

// Singleton instance
let analyticsService: AnalyticsService | null = null;

export function getAnalyticsService(): AnalyticsService {
  if (!analyticsService) {
    analyticsService = new AnalyticsService();
  }
  return analyticsService;
}