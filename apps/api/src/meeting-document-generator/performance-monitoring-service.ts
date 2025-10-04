// Performance Monitoring and Alerting Service
// Monitors system performance and sends alerts when thresholds are exceeded

import { EventEmitter } from 'events';
import { logger } from '../lib/logger.js';

type ProcessingStage = 'INGEST' | 'SEGMENT' | 'EXTRACT' | 'DRAFT' | 'POLISH' | 'RENDER';

export interface PerformanceThreshold {
  metric: string;
  warningThreshold: number;
  criticalThreshold: number;
  unit: string;
  checkInterval: number; // in milliseconds
}

export interface PerformanceAlert {
  id: string;
  severity: 'WARNING' | 'CRITICAL';
  metric: string;
  currentValue: number;
  threshold: number;
  message: string;
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
}

export interface SystemMetrics {
  timestamp: Date;
  processingTime: {
    average: number;
    p50: number;
    p95: number;
    p99: number;
  };
  throughput: {
    jobsPerMinute: number;
    jobsPerHour: number;
  };
  cachePerformance: {
    hitRate: number;
    avgLookupTime: number;
  };
  stagePerformance: Record<ProcessingStage, {
    avgDuration: number;
    successRate: number;
  }>;
  resourceUtilization: {
    memoryUsage: number;
    cpuUsage: number;
  };
}

export interface PerformanceReport {
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalJobs: number;
    successfulJobs: number;
    failedJobs: number;
    averageProcessingTime: number;
    targetAchievementRate: number; // % of jobs under 3 minutes
  };
  trends: {
    processingTimetrend: 'IMPROVING' | 'STABLE' | 'DEGRADING';
    throughputTrend: 'INCREASING' | 'STABLE' | 'DECREASING';
  };
  alerts: PerformanceAlert[];
  recommendations: string[];
}

export class PerformanceMonitoringService extends EventEmitter {
  private thresholds: Map<string, PerformanceThreshold> = new Map();
  private alerts: Map<string, PerformanceAlert> = new Map();
  private metricsHistory: SystemMetrics[] = [];
  private jobCompletionTimes: number[] = [];
  private monitoringIntervals: NodeJS.Timeout[] = [];
  private readonly TARGET_PROCESSING_TIME = 180; // 3 minutes in seconds

  constructor() {
    super();
    this.initializeDefaultThresholds();
  }

  /**
   * Initialize default performance thresholds
   */
  private initializeDefaultThresholds(): void {
    this.thresholds.set('processing-time', {
      metric: 'processing-time',
      warningThreshold: 180, // 3 minutes
      criticalThreshold: 300, // 5 minutes
      unit: 'seconds',
      checkInterval: 60000 // Check every minute
    });

    this.thresholds.set('cache-hit-rate', {
      metric: 'cache-hit-rate',
      warningThreshold: 0.5, // 50%
      criticalThreshold: 0.3, // 30%
      unit: 'percentage',
      checkInterval: 300000 // Check every 5 minutes
    });

    this.thresholds.set('success-rate', {
      metric: 'success-rate',
      warningThreshold: 0.9, // 90%
      criticalThreshold: 0.8, // 80%
      unit: 'percentage',
      checkInterval: 300000 // Check every 5 minutes
    });

    this.thresholds.set('memory-usage', {
      metric: 'memory-usage',
      warningThreshold: 0.8, // 80%
      criticalThreshold: 0.9, // 90%
      unit: 'percentage',
      checkInterval: 60000 // Check every minute
    });
  }

  /**
   * Start monitoring
   */
  startMonitoring(): void {
    logger.info('Starting performance monitoring...');

    // Set up monitoring intervals for each threshold
    for (const threshold of this.thresholds.values()) {
      const interval = setInterval(() => {
        this.checkThreshold(threshold).catch(error => {
          logger.error(`Error checking threshold ${threshold.metric}:`, error);
        });
      }, threshold.checkInterval);

      this.monitoringIntervals.push(interval);
    }

    // Clean up old data every hour
    const cleanupInterval = setInterval(() => {
      this.cleanupOldData();
    }, 3600000);

    this.monitoringIntervals.push(cleanupInterval);

    this.emit('monitoringStarted');
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    logger.info('Stopping performance monitoring...');

    for (const interval of this.monitoringIntervals) {
      clearInterval(interval);
    }

    this.monitoringIntervals = [];
    this.emit('monitoringStopped');
  }

  /**
   * Record job completion
   */
  recordJobCompletion(
    jobId: string,
    processingTime: number,
    success: boolean,
    stageMetrics?: Record<ProcessingStage, number>
  ): void {
    this.jobCompletionTimes.push(processingTime);

    // Keep only last 1000 completion times
    if (this.jobCompletionTimes.length > 1000) {
      this.jobCompletionTimes = this.jobCompletionTimes.slice(-1000);
    }

    // Check if job exceeded target time
    if (processingTime > this.TARGET_PROCESSING_TIME) {
      this.emit('targetExceeded', {
        jobId,
        processingTime,
        target: this.TARGET_PROCESSING_TIME,
        excess: processingTime - this.TARGET_PROCESSING_TIME
      });
    }

    // Emit completion event
    this.emit('jobCompleted', {
      jobId,
      processingTime,
      success,
      stageMetrics
    });
  }

  /**
   * Record system metrics
   */
  recordSystemMetrics(metrics: SystemMetrics): void {
    this.metricsHistory.push(metrics);

    // Keep only last 24 hours of metrics
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    this.metricsHistory = this.metricsHistory.filter(m => m.timestamp >= oneDayAgo);

    this.emit('metricsRecorded', metrics);
  }

  /**
   * Get current system metrics
   */
  getCurrentMetrics(): SystemMetrics {
    const now = new Date();
    
    // Calculate processing time percentiles
    const sortedTimes = [...this.jobCompletionTimes].sort((a, b) => a - b);
    const processingTime = {
      average: this.calculateAverage(this.jobCompletionTimes),
      p50: this.calculatePercentile(sortedTimes, 50),
      p95: this.calculatePercentile(sortedTimes, 95),
      p99: this.calculatePercentile(sortedTimes, 99)
    };

    // Calculate throughput
    const recentJobs = this.jobCompletionTimes.filter((_, index) => 
      index >= this.jobCompletionTimes.length - 60
    );
    const throughput = {
      jobsPerMinute: recentJobs.length,
      jobsPerHour: this.jobCompletionTimes.length
    };

    // Get resource utilization
    const memUsage = process.memoryUsage();
    const resourceUtilization = {
      memoryUsage: memUsage.heapUsed / memUsage.heapTotal,
      cpuUsage: process.cpuUsage().user / 1000000 // Convert to seconds
    };

    return {
      timestamp: now,
      processingTime,
      throughput,
      cachePerformance: {
        hitRate: 0, // Will be populated by cache service
        avgLookupTime: 0
      },
      stagePerformance: {} as any, // Will be populated by stage metrics
      resourceUtilization
    };
  }

  /**
   * Get target achievement rate
   */
  getTargetAchievementRate(): number {
    if (this.jobCompletionTimes.length === 0) {
      return 0;
    }

    const jobsUnderTarget = this.jobCompletionTimes.filter(
      time => time <= this.TARGET_PROCESSING_TIME
    ).length;

    return jobsUnderTarget / this.jobCompletionTimes.length;
  }

  /**
   * Generate performance report
   */
  generateReport(startDate: Date, endDate: Date): PerformanceReport {
    const relevantMetrics = this.metricsHistory.filter(
      m => m.timestamp >= startDate && m.timestamp <= endDate
    );

    const relevantJobs = this.jobCompletionTimes.filter((_, index) => {
      // Approximate filtering based on recent jobs
      return index >= this.jobCompletionTimes.length - 100;
    });

    const successfulJobs = relevantJobs.length;
    const totalJobs = relevantJobs.length; // Simplified
    const failedJobs = totalJobs - successfulJobs;

    const averageProcessingTime = this.calculateAverage(relevantJobs);
    const targetAchievementRate = this.getTargetAchievementRate();

    // Analyze trends
    const trends: any = this.analyzeTrends(relevantMetrics);

    // Get active alerts
    const activeAlerts = Array.from(this.alerts.values()).filter(
      a => !a.resolved && a.timestamp >= startDate && a.timestamp <= endDate
    );

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      averageProcessingTime,
      targetAchievementRate,
      trends
    );

    return {
      period: { start: startDate, end: endDate },
      summary: {
        totalJobs,
        successfulJobs,
        failedJobs,
        averageProcessingTime,
        targetAchievementRate
      },
      trends,
      alerts: activeAlerts,
      recommendations
    };
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): PerformanceAlert[] {
    return Array.from(this.alerts.values()).filter(a => !a.resolved);
  }

  /**
   * Resolve alert
   */
  resolveAlert(alertId: string): boolean {
    const alert = this.alerts.get(alertId);
    if (!alert) {
      return false;
    }

    alert.resolved = true;
    alert.resolvedAt = new Date();
    
    this.emit('alertResolved', alert);
    return true;
  }

  /**
   * Get performance statistics
   */
  getStatistics(): {
    currentMetrics: SystemMetrics;
    targetAchievementRate: number;
    activeAlerts: number;
    averageProcessingTime: number;
    p95ProcessingTime: number;
  } {
    const currentMetrics = this.getCurrentMetrics();
    const sortedTimes = [...this.jobCompletionTimes].sort((a, b) => a - b);

    return {
      currentMetrics,
      targetAchievementRate: this.getTargetAchievementRate(),
      activeAlerts: this.getActiveAlerts().length,
      averageProcessingTime: this.calculateAverage(this.jobCompletionTimes),
      p95ProcessingTime: this.calculatePercentile(sortedTimes, 95)
    };
  }

  // Private helper methods

  private async checkThreshold(threshold: PerformanceThreshold): Promise<void> {
    let currentValue: number;

    switch (threshold.metric) {
      case 'processing-time':
        currentValue = this.calculateAverage(this.jobCompletionTimes);
        break;
      case 'cache-hit-rate':
        // This would be populated by the cache service
        currentValue = 0.7; // Placeholder
        break;
      case 'success-rate':
        currentValue = 0.95; // Placeholder
        break;
      case 'memory-usage':
        const memUsage = process.memoryUsage();
        currentValue = memUsage.heapUsed / memUsage.heapTotal;
        break;
      default:
        return;
    }

    // Check thresholds
    if (currentValue > threshold.criticalThreshold) {
      this.createAlert(threshold, currentValue, 'CRITICAL');
    } else if (currentValue > threshold.warningThreshold) {
      this.createAlert(threshold, currentValue, 'WARNING');
    } else {
      // Resolve any existing alerts for this metric
      this.resolveAlertsForMetric(threshold.metric);
    }
  }

  private createAlert(
    threshold: PerformanceThreshold,
    currentValue: number,
    severity: 'WARNING' | 'CRITICAL'
  ): void {
    const alertId = `${threshold.metric}-${severity}`;
    
    // Check if alert already exists
    if (this.alerts.has(alertId) && !this.alerts.get(alertId)!.resolved) {
      return;
    }

    const alert: PerformanceAlert = {
      id: alertId,
      severity,
      metric: threshold.metric,
      currentValue,
      threshold: severity === 'CRITICAL' ? threshold.criticalThreshold : threshold.warningThreshold,
      message: `${threshold.metric} ${severity.toLowerCase()}: ${currentValue.toFixed(2)} ${threshold.unit} exceeds threshold of ${severity === 'CRITICAL' ? threshold.criticalThreshold : threshold.warningThreshold} ${threshold.unit}`,
      timestamp: new Date(),
      resolved: false
    };

    this.alerts.set(alertId, alert);
    this.emit('alert', alert);
    
    logger.warn(`Performance alert: ${alert.message}`);
  }

  private resolveAlertsForMetric(metric: string): void {
    for (const [alertId, alert] of this.alerts.entries()) {
      if (alert.metric === metric && !alert.resolved) {
        this.resolveAlert(alertId);
      }
    }
  }

  private analyzeTrends(metrics: SystemMetrics[]): {
    processingTimeTrend: 'IMPROVING' | 'STABLE' | 'DEGRADING';
    throughputTrend: 'INCREASING' | 'STABLE' | 'DECREASING';
  } {
    if (metrics.length < 2) {
      return {
        processingTimeTrend: 'STABLE',
        throughputTrend: 'STABLE'
      };
    }

    // Analyze processing time trend
    const recentProcessingTimes = metrics.slice(-10).map(m => m.processingTime.average);
    const processingTimeTrend = this.calculateTrend(recentProcessingTimes);

    // Analyze throughput trend
    const recentThroughput = metrics.slice(-10).map(m => m.throughput.jobsPerMinute);
    const throughputTrend = this.calculateTrend(recentThroughput);

    return {
      processingTimeTrend: processingTimeTrend < -0.1 ? 'IMPROVING' : processingTimeTrend > 0.1 ? 'DEGRADING' : 'STABLE',
      throughputTrend: throughputTrend > 0.1 ? 'INCREASING' : throughputTrend < -0.1 ? 'DECREASING' : 'STABLE'
    };
  }

  private calculateTrend(values: number[]): number {
    if (values.length < 2) return 0;

    const n = values.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = values.reduce((sum, val) => sum + val, 0);
    const sumXY = values.reduce((sum, val, i) => sum + i * val, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    return slope;
  }

  private generateRecommendations(
    avgProcessingTime: number,
    targetRate: number,
    trends: any
  ): string[] {
    const recommendations: string[] = [];

    if (avgProcessingTime > this.TARGET_PROCESSING_TIME) {
      recommendations.push('Average processing time exceeds 3-minute target. Consider increasing cache TTL or parallel processing concurrency.');
    }

    if (targetRate < 0.8) {
      recommendations.push('Less than 80% of jobs meet the 3-minute target. Review AI model selection and optimize prompts.');
    }

    if (trends.processingTimeTrend === 'DEGRADING') {
      recommendations.push('Processing time is trending upward. Investigate recent changes and consider scaling resources.');
    }

    if (trends.throughputTrend === 'DECREASING') {
      recommendations.push('Throughput is decreasing. Check for resource constraints or increased job complexity.');
    }

    const activeAlerts = this.getActiveAlerts();
    if (activeAlerts.length > 0) {
      recommendations.push(`${activeAlerts.length} active performance alerts require attention.`);
    }

    if (recommendations.length === 0) {
      recommendations.push('System performance is within acceptable parameters.');
    }

    return recommendations;
  }

  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  private calculatePercentile(sortedValues: number[], percentile: number): number {
    if (sortedValues.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, index)] || 0;
  }

  private cleanupOldData(): void {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Clean up old metrics
    this.metricsHistory = this.metricsHistory.filter(m => m.timestamp >= oneDayAgo);

    // Clean up resolved alerts older than 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    for (const [alertId, alert] of this.alerts.entries()) {
      if (alert.resolved && alert.resolvedAt && alert.resolvedAt < sevenDaysAgo) {
        this.alerts.delete(alertId);
      }
    }

    logger.info('Cleaned up old performance monitoring data');
  }
}

// Export singleton instance
export const performanceMonitor = new PerformanceMonitoringService();
