import type { Request, Response } from 'express';
import { z } from 'zod';

// Focus event schema for validation
const FocusEventSchema = z.object({
  timestamp: z.number(),
  type: z.enum(['focus', 'blur', 'focus_loss', 'restoration', 'error']),
  element: z.string(),
  component: z.string().optional(),
  cause: z.enum(['user', 'rerender', 'script', 'unknown']).optional(),
  userAgent: z.string(),
  sessionId: z.string(),
  url: z.string(),
  stackTrace: z.string().optional(),
  metadata: z.record(z.any()).optional()
});

const FocusEventBatchSchema = z.object({
  events: z.array(FocusEventSchema)
});

export type FocusEvent = z.infer<typeof FocusEventSchema>;
export type FocusEventBatch = z.infer<typeof FocusEventBatchSchema>;

export class FocusMonitoringService {
  private events: FocusEvent[] = [];
  private readonly maxBatchSize = 1000;
  private readonly flushInterval = 30000; // 30 seconds
  private flushTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startFlushTimer();
  }

  async recordFocusEvents(batch: FocusEventBatch): Promise<void> {
    try {
      // Validate incoming events
      const validatedBatch = FocusEventBatchSchema.parse(batch);
      
      // Add to internal buffer
      this.events.push(...validatedBatch.events);
      
      // Flush if batch size exceeded
      if (this.events.length >= this.maxBatchSize) {
        await this.flush();
      }
      
      // Update metrics
      await this.updateMetrics(validatedBatch.events);
      
    } catch (error) {
      console.error('Failed to record focus events:', error);
      throw error;
    }
  }

  async getFocusHealth(): Promise<FocusHealthReport> {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    // Get recent events for health calculation
    const recentEvents = await this.getEventsInTimeRange(oneHourAgo, now);
    
    const focusLossEvents = recentEvents.filter(e => e.type === 'focus_loss');
    const restorationEvents = recentEvents.filter(e => e.type === 'restoration');
    const errorEvents = recentEvents.filter(e => e.type === 'error');
    
    const focusLossRate = recentEvents.length > 0 
      ? focusLossEvents.length / recentEvents.length 
      : 0;
    
    const restorationSuccessRate = focusLossEvents.length > 0
      ? restorationEvents.length / focusLossEvents.length
      : 1;
    
    const errorRate = recentEvents.length > 0
      ? errorEvents.length / recentEvents.length
      : 0;

    const overall = this.calculateOverallHealth(focusLossRate, restorationSuccessRate, errorRate);
    
    return {
      overall,
      focusLossRate,
      restorationRate: restorationSuccessRate,
      errorRate,
      totalEvents: recentEvents.length,
      activeUsers: this.getActiveUserCount(recentEvents),
      affectedComponents: this.getAffectedComponents(focusLossEvents),
      timestamp: now.toISOString()
    };
  }

  async getMetrics(timeRange: { start: Date; end: Date }): Promise<FocusMetrics> {
    const events = await this.getEventsInTimeRange(timeRange.start, timeRange.end);
    
    return {
      totalEvents: events.length,
      focusLossCount: events.filter(e => e.type === 'focus_loss').length,
      restorationCount: events.filter(e => e.type === 'restoration').length,
      errorCount: events.filter(e => e.type === 'error').length,
      browserBreakdown: this.groupEventsByBrowser(events),
      componentBreakdown: this.groupEventsByComponent(events),
      timeSeriesData: this.generateTimeSeriesData(events, timeRange),
      topIssues: this.identifyTopIssues(events)
    };
  }

  private async updateMetrics(events: FocusEvent[]): Promise<void> {
    // Update real-time metrics for monitoring dashboards
    const metrics = {
      focus_events_total: events.length,
      focus_loss_total: events.filter(e => e.type === 'focus_loss').length,
      focus_restoration_total: events.filter(e => e.type === 'restoration').length,
      focus_errors_total: events.filter(e => e.type === 'error').length
    };

    // Send to metrics collection system (Prometheus, DataDog, etc.)
    await this.sendMetrics(metrics);
  }

  private async flush(): Promise<void> {
    if (this.events.length === 0) return;

    try {
      // Store events in database or send to analytics service
      await this.persistEvents(this.events);
      
      // Clear buffer
      this.events = [];
      
    } catch (error) {
      console.error('Failed to flush focus events:', error);
    }
  }

  private startFlushTimer(): void {
    this.flushTimer = setInterval(() => {
      this.flush().catch(console.error);
    }, this.flushInterval);
  }

  private calculateOverallHealth(
    focusLossRate: number, 
    restorationRate: number, 
    errorRate: number
  ): 'healthy' | 'degraded' | 'unhealthy' {
    if (focusLossRate > 0.1 || restorationRate < 0.8 || errorRate > 0.05) {
      return 'unhealthy';
    }
    if (focusLossRate > 0.05 || restorationRate < 0.95 || errorRate > 0.01) {
      return 'degraded';
    }
    return 'healthy';
  }

  private getActiveUserCount(events: FocusEvent[]): number {
    const uniqueSessions = new Set(events.map(e => e.sessionId));
    return uniqueSessions.size;
  }

  private getAffectedComponents(events: FocusEvent[]): string[] {
    const components = new Set(
      events
        .map(e => e.component)
        .filter(Boolean) as string[]
    );
    return Array.from(components);
  }

  private groupEventsByBrowser(events: FocusEvent[]): Record<string, number> {
    const browserCounts: Record<string, number> = {};
    
    events.forEach(event => {
      const browser = this.extractBrowserFromUserAgent(event.userAgent);
      browserCounts[browser] = (browserCounts[browser] || 0) + 1;
    });
    
    return browserCounts;
  }

  private groupEventsByComponent(events: FocusEvent[]): Record<string, number> {
    const componentCounts: Record<string, number> = {};
    
    events.forEach(event => {
      if (event.component) {
        componentCounts[event.component] = (componentCounts[event.component] || 0) + 1;
      }
    });
    
    return componentCounts;
  }

  private generateTimeSeriesData(events: FocusEvent[], timeRange: { start: Date; end: Date }) {
    const buckets: Record<string, number> = {};
    const bucketSize = 5 * 60 * 1000; // 5 minutes
    
    events.forEach(event => {
      const bucketTime = Math.floor(event.timestamp / bucketSize) * bucketSize;
      const bucketKey = new Date(bucketTime).toISOString();
      buckets[bucketKey] = (buckets[bucketKey] || 0) + 1;
    });
    
    return buckets;
  }

  private identifyTopIssues(events: FocusEvent[]): Array<{ issue: string; count: number; severity: string }> {
    const issues: Record<string, number> = {};
    
    events.filter(e => e.type === 'focus_loss' || e.type === 'error').forEach(event => {
      const key = `${event.component || 'unknown'}:${event.cause || 'unknown'}`;
      issues[key] = (issues[key] || 0) + 1;
    });
    
    return Object.entries(issues)
      .map(([issue, count]) => ({
        issue,
        count,
        severity: count > 10 ? 'high' : count > 5 ? 'medium' : 'low'
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private extractBrowserFromUserAgent(userAgent: string): string {
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    return 'Other';
  }

  private async getEventsInTimeRange(start: Date, end: Date): Promise<FocusEvent[]> {
    // Implementation would query database or cache
    // For now, return filtered in-memory events
    return this.events.filter(event => 
      event.timestamp >= start.getTime() && event.timestamp <= end.getTime()
    );
  }

  private async persistEvents(events: FocusEvent[]): Promise<void> {
    // Implementation would store in database
    console.log(`Persisting ${events.length} focus events`);
  }

  private async sendMetrics(metrics: Record<string, number>): Promise<void> {
    // Implementation would send to metrics system
    console.log('Sending metrics:', metrics);
  }

  destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush().catch(console.error);
  }
}

// Types for monitoring data
export interface FocusHealthReport {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  focusLossRate: number;
  restorationRate: number;
  errorRate: number;
  totalEvents: number;
  activeUsers: number;
  affectedComponents: string[];
  timestamp: string;
}

export interface FocusMetrics {
  totalEvents: number;
  focusLossCount: number;
  restorationCount: number;
  errorCount: number;
  browserBreakdown: Record<string, number>;
  componentBreakdown: Record<string, number>;
  timeSeriesData: Record<string, number>;
  topIssues: Array<{ issue: string; count: number; severity: string }>;
}

// Express route handlers
export const focusMonitoringHandlers = {
  recordEvents: async (req: Request, res: Response) => {
    try {
      const service = new FocusMonitoringService();
      await service.recordFocusEvents(req.body);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Focus event recording error:', error);
      res.status(400).json({ error: 'Invalid focus event data' });
    }
  },

  getHealth: async (req: Request, res: Response) => {
    try {
      const service = new FocusMonitoringService();
      const health = await service.getFocusHealth();
      res.json(health);
    } catch (error) {
      console.error('Focus health check error:', error);
      res.status(500).json({ error: 'Failed to get focus health' });
    }
  },

  getMetrics: async (req: Request, res: Response) => {
    try {
      const { start, end } = req.query;
      const timeRange = {
        start: start ? new Date(start as string) : new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: end ? new Date(end as string) : new Date()
      };
      
      const service = new FocusMonitoringService();
      const metrics = await service.getMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error('Focus metrics error:', error);
      res.status(500).json({ error: 'Failed to get focus metrics' });
    }
  }
};