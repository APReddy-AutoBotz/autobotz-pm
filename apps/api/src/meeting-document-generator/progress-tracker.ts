// Progress Tracker Service
// Calculates ETA and manages progress tracking for document processing

import { EventEmitter } from 'events';
import type { ProcessingStage } from '../../../packages/types/src/meeting-document-generator.js';

export interface ProgressMetrics {
  jobId: string;
  stage: ProcessingStage;
  progress: number; // 0-100
  startTime: number;
  estimatedTotalTime: number;
  actualElapsedTime: number;
  estimatedTimeRemaining: number;
  averageStageTime: number;
  contentSize: number;
  processingRate: number; // content units per second
}

export interface StageMetrics {
  stage: ProcessingStage;
  averageDuration: number;
  successRate: number;
  totalExecutions: number;
  lastUpdated: Date;
}

export interface ContentAnalysis {
  totalFiles: number;
  totalSize: number; // in bytes
  audioFiles: number;
  documentFiles: number;
  textFiles: number;
  estimatedTokens: number;
  complexity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export class ProgressTracker extends EventEmitter {
  private jobMetrics: Map<string, ProgressMetrics> = new Map();
  private stageMetrics: Map<ProcessingStage, StageMetrics> = new Map();
  private historicalData: Map<string, any[]> = new Map();

  constructor() {
    super();
    this.initializeStageMetrics();
  }

  /**
   * Initialize default stage metrics
   */
  private initializeStageMetrics(): void {
    const defaultStages: ProcessingStage[] = ['INGEST', 'SEGMENT', 'EXTRACT', 'DRAFT', 'POLISH', 'RENDER'];
    
    for (const stage of defaultStages) {
      this.stageMetrics.set(stage, {
        stage,
        averageDuration: this.getDefaultStageDuration(stage),
        successRate: 0.95, // 95% default success rate
        totalExecutions: 0,
        lastUpdated: new Date()
      });
    }
  }

  /**
   * Get default stage duration in seconds
   */
  private getDefaultStageDuration(stage: ProcessingStage): number {
    const durations: Record<ProcessingStage, number> = {
      'INGEST': 15,
      'SEGMENT': 30,
      'EXTRACT': 45,
      'DRAFT': 60,
      'POLISH': 30,
      'RENDER': 20
    };
    return durations[stage] || 30;
  }

  /**
   * Start tracking a new job
   */
  startTracking(
    jobId: string,
    contentAnalysis: ContentAnalysis,
    startTime: number = Date.now()
  ): ProgressMetrics {
    const estimatedTotalTime = this.calculateEstimatedTime(contentAnalysis);
    
    const metrics: ProgressMetrics = {
      jobId,
      stage: 'INGEST',
      progress: 0,
      startTime,
      estimatedTotalTime,
      actualElapsedTime: 0,
      estimatedTimeRemaining: estimatedTotalTime,
      averageStageTime: 0,
      contentSize: contentAnalysis.totalSize,
      processingRate: 0
    };

    this.jobMetrics.set(jobId, metrics);
    this.emit('trackingStarted', metrics);

    return metrics;
  }

  /**
   * Update progress for a job
   */
  updateProgress(
    jobId: string,
    stage: ProcessingStage,
    progress: number,
    additionalData?: any
  ): ProgressMetrics | null {
    const metrics = this.jobMetrics.get(jobId);
    if (!metrics) {
      console.warn(`No metrics found for job ${jobId}`);
      return null;
    }

    const now = Date.now();
    const actualElapsedTime = now - metrics.startTime;
    
    // Update metrics
    metrics.stage = stage;
    metrics.progress = Math.min(100, Math.max(0, progress));
    metrics.actualElapsedTime = actualElapsedTime;
    
    // Calculate processing rate
    if (actualElapsedTime > 0 && metrics.contentSize > 0) {
      metrics.processingRate = (metrics.contentSize * (progress / 100)) / (actualElapsedTime / 1000);
    }

    // Calculate ETA using multiple methods and take the most accurate
    metrics.estimatedTimeRemaining = this.calculateETA(metrics, additionalData);

    this.emit('progressUpdated', metrics);
    return metrics;
  }

  /**
   * Complete stage tracking
   */
  completeStage(
    jobId: string,
    stage: ProcessingStage,
    duration: number,
    success: boolean = true
  ): void {
    // Update stage metrics
    const stageMetric = this.stageMetrics.get(stage);
    if (stageMetric) {
      const totalExecutions = stageMetric.totalExecutions + 1;
      const newAverageDuration = (stageMetric.averageDuration * stageMetric.totalExecutions + duration) / totalExecutions;
      const newSuccessRate = success 
        ? (stageMetric.successRate * stageMetric.totalExecutions + 1) / totalExecutions
        : (stageMetric.successRate * stageMetric.totalExecutions) / totalExecutions;

      this.stageMetrics.set(stage, {
        ...stageMetric,
        averageDuration: newAverageDuration,
        successRate: newSuccessRate,
        totalExecutions,
        lastUpdated: new Date()
      });
    }

    // Store historical data
    const historyKey = `${jobId}_${stage}`;
    if (!this.historicalData.has(historyKey)) {
      this.historicalData.set(historyKey, []);
    }
    
    this.historicalData.get(historyKey)!.push({
      stage,
      duration,
      success,
      timestamp: new Date()
    });

    this.emit('stageCompleted', { jobId, stage, duration, success });
  }

  /**
   * Complete job tracking
   */
  completeJob(jobId: string, success: boolean = true): ProgressMetrics | null {
    const metrics = this.jobMetrics.get(jobId);
    if (!metrics) {
      return null;
    }

    const finalElapsedTime = Date.now() - metrics.startTime;
    metrics.actualElapsedTime = finalElapsedTime;
    metrics.progress = success ? 100 : metrics.progress;
    metrics.estimatedTimeRemaining = 0;

    // Store final metrics for learning
    this.storeJobMetrics(metrics, success);

    this.emit('jobCompleted', { jobId, metrics, success });
    
    // Clean up active tracking (keep for a short time for final queries)
    setTimeout(() => {
      this.jobMetrics.delete(jobId);
    }, 300000); // 5 minutes

    return metrics;
  }

  /**
   * Calculate estimated time remaining using multiple methods
   */
  private calculateETA(metrics: ProgressMetrics, additionalData?: any): number {
    const methods = [
      this.calculateLinearETA(metrics),
      this.calculateStageBasedETA(metrics),
      this.calculateContentBasedETA(metrics),
      this.calculateHistoricalETA(metrics)
    ];

    // Filter out invalid estimates
    const validMethods = methods.filter(eta => eta > 0 && eta < 3600); // Max 1 hour

    if (validMethods.length === 0) {
      return Math.max(0, metrics.estimatedTotalTime - (metrics.actualElapsedTime / 1000));
    }

    // Use weighted average of methods
    const weights = [0.2, 0.4, 0.2, 0.2]; // Stage-based gets highest weight
    let weightedSum = 0;
    let totalWeight = 0;

    for (let i = 0; i < Math.min(validMethods.length, weights.length); i++) {
      weightedSum += validMethods[i] * weights[i];
      totalWeight += weights[i];
    }

    return Math.round(weightedSum / totalWeight);
  }

  /**
   * Linear ETA based on current progress rate
   */
  private calculateLinearETA(metrics: ProgressMetrics): number {
    if (metrics.progress <= 0) {
      return metrics.estimatedTotalTime;
    }

    const elapsedSeconds = metrics.actualElapsedTime / 1000;
    const progressRate = metrics.progress / elapsedSeconds; // progress per second
    const remainingProgress = 100 - metrics.progress;
    
    return Math.round(remainingProgress / progressRate);
  }

  /**
   * Stage-based ETA using historical stage durations
   */
  private calculateStageBasedETA(metrics: ProgressMetrics): number {
    const stages: ProcessingStage[] = ['INGEST', 'SEGMENT', 'EXTRACT', 'DRAFT', 'POLISH', 'RENDER'];
    const currentStageIndex = stages.indexOf(metrics.stage);
    
    if (currentStageIndex === -1) {
      return 0;
    }

    let remainingTime = 0;
    
    // Add time for remaining stages
    for (let i = currentStageIndex + 1; i < stages.length; i++) {
      const stageMetric = this.stageMetrics.get(stages[i]);
      if (stageMetric) {
        remainingTime += stageMetric.averageDuration;
      }
    }

    // Add remaining time for current stage (estimate based on progress within stage)
    const currentStageMetric = this.stageMetrics.get(metrics.stage);
    if (currentStageMetric) {
      const stageProgress = this.getStageProgress(metrics.stage, metrics.progress);
      const remainingStageTime = currentStageMetric.averageDuration * (1 - stageProgress);
      remainingTime += remainingStageTime;
    }

    return Math.round(remainingTime);
  }

  /**
   * Content-based ETA using processing rate
   */
  private calculateContentBasedETA(metrics: ProgressMetrics): number {
    if (metrics.processingRate <= 0 || metrics.contentSize <= 0) {
      return 0;
    }

    const remainingContent = metrics.contentSize * (1 - metrics.progress / 100);
    return Math.round(remainingContent / metrics.processingRate);
  }

  /**
   * Historical ETA based on similar jobs
   */
  private calculateHistoricalETA(metrics: ProgressMetrics): number {
    // This would use machine learning or statistical analysis of historical data
    // For now, return a simple estimate based on content size
    const baseTime = Math.sqrt(metrics.contentSize / 1024); // Square root scaling
    const progressFactor = (100 - metrics.progress) / 100;
    
    return Math.round(baseTime * progressFactor * 60); // Convert to seconds
  }

  /**
   * Get progress within current stage (0-1)
   */
  private getStageProgress(stage: ProcessingStage, overallProgress: number): number {
    // Map overall progress to stage progress
    const stageRanges: Record<ProcessingStage, [number, number]> = {
      'INGEST': [0, 15],
      'SEGMENT': [15, 30],
      'EXTRACT': [30, 55],
      'DRAFT': [55, 80],
      'POLISH': [80, 95],
      'RENDER': [95, 100]
    };

    const [start, end] = stageRanges[stage] || [0, 100];
    const stageProgress = Math.max(0, Math.min(1, (overallProgress - start) / (end - start)));
    
    return stageProgress;
  }

  /**
   * Calculate estimated total time based on content analysis
   */
  private calculateEstimatedTime(analysis: ContentAnalysis): number {
    let baseTime = 60; // 1 minute base time

    // Add time based on file count and types
    baseTime += analysis.audioFiles * 45; // 45 seconds per audio file
    baseTime += analysis.documentFiles * 20; // 20 seconds per document
    baseTime += analysis.textFiles * 10; // 10 seconds per text file

    // Add time based on content size
    const sizeMB = analysis.totalSize / (1024 * 1024);
    baseTime += sizeMB * 5; // 5 seconds per MB

    // Add time based on estimated tokens
    baseTime += analysis.estimatedTokens / 1000 * 2; // 2 seconds per 1000 tokens

    // Apply complexity multiplier
    const complexityMultipliers = {
      'LOW': 1.0,
      'MEDIUM': 1.5,
      'HIGH': 2.0
    };
    baseTime *= complexityMultipliers[analysis.complexity];

    return Math.round(baseTime);
  }

  /**
   * Store job metrics for machine learning
   */
  private storeJobMetrics(metrics: ProgressMetrics, success: boolean): void {
    const jobData = {
      jobId: metrics.jobId,
      contentSize: metrics.contentSize,
      estimatedTime: metrics.estimatedTotalTime,
      actualTime: metrics.actualElapsedTime / 1000,
      accuracy: Math.abs(metrics.estimatedTotalTime - (metrics.actualElapsedTime / 1000)) / metrics.estimatedTotalTime,
      success,
      completedAt: new Date()
    };

    // Store in historical data for future improvements
    if (!this.historicalData.has('completed_jobs')) {
      this.historicalData.set('completed_jobs', []);
    }
    
    this.historicalData.get('completed_jobs')!.push(jobData);

    // Keep only last 1000 completed jobs
    const completedJobs = this.historicalData.get('completed_jobs')!;
    if (completedJobs.length > 1000) {
      completedJobs.splice(0, completedJobs.length - 1000);
    }
  }

  /**
   * Get current metrics for a job
   */
  getJobMetrics(jobId: string): ProgressMetrics | null {
    return this.jobMetrics.get(jobId) || null;
  }

  /**
   * Get stage metrics
   */
  getStageMetrics(stage?: ProcessingStage): StageMetrics | StageMetrics[] {
    if (stage) {
      return this.stageMetrics.get(stage) || null;
    }
    return Array.from(this.stageMetrics.values());
  }

  /**
   * Get processing statistics
   */
  getProcessingStatistics(): {
    activeJobs: number;
    averageAccuracy: number;
    totalJobsTracked: number;
    stageSuccessRates: Record<ProcessingStage, number>;
  } {
    const completedJobs = this.historicalData.get('completed_jobs') || [];
    const totalJobsTracked = completedJobs.length;
    
    const averageAccuracy = totalJobsTracked > 0
      ? completedJobs.reduce((sum: number, job: any) => sum + (1 - job.accuracy), 0) / totalJobsTracked
      : 0;

    const stageSuccessRates: Record<ProcessingStage, number> = {} as any;
    for (const [stage, metrics] of this.stageMetrics.entries()) {
      stageSuccessRates[stage] = metrics.successRate;
    }

    return {
      activeJobs: this.jobMetrics.size,
      averageAccuracy,
      totalJobsTracked,
      stageSuccessRates
    };
  }

  /**
   * Analyze content to determine processing complexity
   */
  analyzeContent(files: any[]): ContentAnalysis {
    let totalSize = 0;
    let audioFiles = 0;
    let documentFiles = 0;
    let textFiles = 0;
    let estimatedTokens = 0;

    for (const file of files) {
      totalSize += file.size || 0;
      
      if (file.mimeType?.startsWith('audio/')) {
        audioFiles++;
        // Estimate tokens from audio duration (rough estimate)
        estimatedTokens += (file.duration || 300) * 3; // 3 tokens per second
      } else if (file.mimeType?.includes('document') || file.mimeType?.includes('pdf')) {
        documentFiles++;
        // Estimate tokens from file size
        estimatedTokens += (file.size || 0) / 4; // Rough estimate: 4 bytes per token
      } else {
        textFiles++;
        estimatedTokens += (file.size || 0) / 4;
      }
    }

    // Determine complexity
    let complexity: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    if (files.length > 10 || totalSize > 50 * 1024 * 1024 || estimatedTokens > 100000) {
      complexity = 'HIGH';
    } else if (files.length > 5 || totalSize > 10 * 1024 * 1024 || estimatedTokens > 50000) {
      complexity = 'MEDIUM';
    }

    return {
      totalFiles: files.length,
      totalSize,
      audioFiles,
      documentFiles,
      textFiles,
      estimatedTokens,
      complexity
    };
  }

  /**
   * Clean up old data
   */
  cleanup(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    // Clean up old job metrics
    for (const [jobId, metrics] of this.jobMetrics.entries()) {
      if (now - metrics.startTime > maxAge) {
        this.jobMetrics.delete(jobId);
      }
    }

    // Clean up old historical data
    for (const [key, data] of this.historicalData.entries()) {
      if (Array.isArray(data)) {
        const filtered = data.filter((item: any) => {
          const itemTime = item.timestamp ? new Date(item.timestamp).getTime() : item.completedAt ? new Date(item.completedAt).getTime() : now;
          return now - itemTime < maxAge * 7; // Keep for 7 days
        });
        this.historicalData.set(key, filtered);
      }
    }
  }
}

// Export singleton instance
export const progressTracker = new ProgressTracker();