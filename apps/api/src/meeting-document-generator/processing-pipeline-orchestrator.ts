// Processing Pipeline Orchestrator
// Manages the state machine for document processing: Ingest → Segment → Extract → Draft → Polish → Render

import { EventEmitter } from 'events';
import { PrismaClient } from '@prisma/client';
import { db } from '../lib/db.js';
import { performanceOptimizer } from './performance-optimization-service.js';
import { performanceMonitor } from './performance-monitoring-service.js';
import type { 
  ProcessingJob,
  ProcessingStatus,
  ProcessingStage,
  DocumentType,
  ProcessingJobType
} from '../../../packages/types/src/meeting-document-generator.js';

export interface PipelineStageConfig {
  name: ProcessingStage;
  estimatedDuration: number; // in seconds
  retryAttempts: number;
  timeout: number; // in milliseconds
}

export interface ProcessingContext {
  jobId: string;
  orgId: string;
  userId: string;
  documentType: DocumentType;
  inputFiles: string[];
  currentStage: ProcessingStage;
  stageData: Record<string, any>;
  startTime: number;
  estimatedTotalTime: number;
}

export interface StageResult {
  success: boolean;
  data?: any;
  error?: string;
  duration: number;
  nextStage?: ProcessingStage;
}

export interface ProgressUpdate {
  jobId: string;
  stage: ProcessingStage;
  progress: number;
  message: string;
  estimatedTimeRemaining: number;
  error?: string;
  data?: any;
}

export class ProcessingPipelineOrchestrator extends EventEmitter {
  private prisma: PrismaClient;
  private activeJobs: Map<string, ProcessingContext> = new Map();
  private stageConfigs: Map<ProcessingStage, PipelineStageConfig>;

  constructor() {
    super();
    this.prisma = db;
    this.initializeStageConfigs();
  }

  private initializeStageConfigs(): void {
    this.stageConfigs = new Map([
      ['INGEST', {
        name: 'INGEST',
        estimatedDuration: 15, // 15 seconds
        retryAttempts: 2,
        timeout: 60000 // 1 minute
      }],
      ['SEGMENT', {
        name: 'SEGMENT',
        estimatedDuration: 30, // 30 seconds
        retryAttempts: 2,
        timeout: 120000 // 2 minutes
      }],
      ['EXTRACT', {
        name: 'EXTRACT',
        estimatedDuration: 45, // 45 seconds
        retryAttempts: 3,
        timeout: 180000 // 3 minutes
      }],
      ['DRAFT', {
        name: 'DRAFT',
        estimatedDuration: 60, // 1 minute
        retryAttempts: 2,
        timeout: 300000 // 5 minutes
      }],
      ['POLISH', {
        name: 'POLISH',
        estimatedDuration: 30, // 30 seconds
        retryAttempts: 2,
        timeout: 180000 // 3 minutes
      }],
      ['RENDER', {
        name: 'RENDER',
        estimatedDuration: 20, // 20 seconds
        retryAttempts: 1,
        timeout: 120000 // 2 minutes
      }]
    ]);
  }

  /**
   * Start processing pipeline for a document generation job
   */
  async startPipeline(
    jobId: string,
    orgId: string,
    userId: string,
    documentType: DocumentType,
    inputFiles: string[]
  ): Promise<void> {
    const estimatedTotalTime = this.calculateEstimatedTime(inputFiles);
    
    const context: ProcessingContext = {
      jobId,
      orgId,
      userId,
      documentType,
      inputFiles,
      currentStage: 'INGEST',
      stageData: {},
      startTime: Date.now(),
      estimatedTotalTime
    };

    this.activeJobs.set(jobId, context);

    // Update job status to processing
    await this.updateJobInDatabase(jobId, 'PROCESSING', 0, 'INGEST');

    // Emit initial progress
    this.emitProgress(context, 0, 'Starting document processing pipeline...');

    // Start the pipeline
    this.processPipeline(context).catch(error => {
      console.error(`Pipeline failed for job ${jobId}:`, error);
      this.handlePipelineError(context, error);
    });
  }

  /**
   * Get current status of a processing job
   */
  async getJobStatus(jobId: string): Promise<ProcessingJob | null> {
    try {
      const job = await this.prisma.processingJob.findUnique({
        where: { id: jobId }
      });

      if (!job) {
        return null;
      }

      return {
        id: job.id,
        type: job.type as ProcessingJobType,
        status: job.status as ProcessingStatus,
        progress: job.progress,
        inputData: job.inputData,
        outputData: job.outputData || undefined,
        error: job.error || undefined,
        estimatedTime: job.estimatedTime || undefined,
        actualTime: job.actualTime || undefined,
        orgId: job.orgId,
        createdBy: job.createdBy,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        completedAt: job.completedAt || undefined
      };
    } catch (error) {
      console.error(`Error getting job status for ${jobId}:`, error);
      return null;
    }
  }

  /**
   * Cancel a running processing job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const context = this.activeJobs.get(jobId);
    if (!context) {
      return false;
    }

    // Remove from active jobs
    this.activeJobs.delete(jobId);

    // Update database
    await this.updateJobInDatabase(jobId, 'FAILED', context.stageData.progress || 0, context.currentStage, 'Job cancelled by user');

    // Emit cancellation event
    this.emit('jobCancelled', { jobId });

    return true;
  }

  /**
   * Main pipeline processing logic
   */
  private async processPipeline(context: ProcessingContext): Promise<void> {
    const stages: ProcessingStage[] = ['INGEST', 'SEGMENT', 'EXTRACT', 'DRAFT', 'POLISH', 'RENDER'];
    
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      const stageConfig = this.stageConfigs.get(stage)!;
      
      context.currentStage = stage;
      
      // Calculate progress (0-100)
      const baseProgress = Math.floor((i / stages.length) * 100);
      const nextProgress = Math.floor(((i + 1) / stages.length) * 100);
      
      this.emitProgress(context, baseProgress, `Starting ${stage.toLowerCase()} stage...`);
      
      try {
        const result = await this.executeStageWithRetry(context, stage, stageConfig);
        
        if (!result.success) {
          throw new Error(result.error || `Stage ${stage} failed`);
        }

        // Store stage result
        context.stageData[stage] = result.data;
        
        // Update progress
        this.emitProgress(context, nextProgress, `Completed ${stage.toLowerCase()} stage`);
        
        // Update database
        await this.updateJobInDatabase(context.jobId, 'PROCESSING', nextProgress, stage);
        
      } catch (error: any) {
        console.error(`Stage ${stage} failed for job ${context.jobId}:`, error);
        throw error;
      }
    }

    // Pipeline completed successfully
    await this.completePipeline(context);
  }

  /**
   * Execute a stage with retry logic
   */
  private async executeStageWithRetry(
    context: ProcessingContext,
    stage: ProcessingStage,
    config: PipelineStageConfig
  ): Promise<StageResult> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= config.retryAttempts; attempt++) {
      try {
        const result = await Promise.race([
          this.executeStage(context, stage),
          this.createTimeoutPromise(config.timeout)
        ]);
        
        return result;
      } catch (error: any) {
        lastError = error;
        console.warn(`Stage ${stage} attempt ${attempt} failed:`, error.message);
        
        if (attempt < config.retryAttempts) {
          // Wait before retry (exponential backoff)
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
          await new Promise(resolve => setTimeout(resolve, delay));
          
          this.emitProgress(context, context.stageData.progress || 0, 
            `Retrying ${stage.toLowerCase()} stage (attempt ${attempt + 1}/${config.retryAttempts})...`);
        }
      }
    }

    return {
      success: false,
      error: lastError?.message || `Stage ${stage} failed after ${config.retryAttempts} attempts`,
      duration: 0
    };
  }

  /**
   * Execute individual stage logic
   */
  private async executeStage(context: ProcessingContext, stage: ProcessingStage): Promise<StageResult> {
    const startTime = Date.now();
    
    try {
      let result: any;
      
      switch (stage) {
        case 'INGEST':
          result = await this.executeIngestStage(context);
          break;
        case 'SEGMENT':
          result = await this.executeSegmentStage(context);
          break;
        case 'EXTRACT':
          result = await this.executeExtractStage(context);
          break;
        case 'DRAFT':
          result = await this.executeDraftStage(context);
          break;
        case 'POLISH':
          result = await this.executePolishStage(context);
          break;
        case 'RENDER':
          result = await this.executeRenderStage(context);
          break;
        default:
          throw new Error(`Unknown stage: ${stage}`);
      }

      const duration = Date.now() - startTime;
      
      return {
        success: true,
        data: result,
        duration
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;
      
      return {
        success: false,
        error: error.message,
        duration
      };
    }
  }

  /**
   * Stage implementations (to be called by specific processors)
   */
  private async executeIngestStage(context: ProcessingContext): Promise<any> {
    // This will be implemented by the file processing service
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'INGEST',
      action: 'processFiles',
      data: { files: context.inputFiles }
    });
    
    // Simulate processing for now
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    return {
      processedFiles: context.inputFiles.length,
      totalContent: 'Sample processed content',
      metadata: { stage: 'INGEST', timestamp: new Date() }
    };
  }

  private async executeSegmentStage(context: ProcessingContext): Promise<any> {
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'SEGMENT',
      action: 'segmentContent',
      data: context.stageData.INGEST
    });
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    return {
      segments: ['segment1', 'segment2', 'segment3'],
      metadata: { stage: 'SEGMENT', timestamp: new Date() }
    };
  }

  private async executeExtractStage(context: ProcessingContext): Promise<any> {
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'EXTRACT',
      action: 'extractRequirements',
      data: context.stageData.SEGMENT
    });
    
    await new Promise(resolve => setTimeout(resolve, 4000));
    
    return {
      requirements: ['req1', 'req2', 'req3'],
      stakeholders: ['stakeholder1', 'stakeholder2'],
      metadata: { stage: 'EXTRACT', timestamp: new Date() }
    };
  }

  private async executeDraftStage(context: ProcessingContext): Promise<any> {
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'DRAFT',
      action: 'generateDraft',
      data: {
        requirements: context.stageData.EXTRACT,
        documentType: context.documentType
      }
    });
    
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    return {
      draftDocument: 'Generated draft content',
      sections: ['intro', 'requirements', 'conclusion'],
      metadata: { stage: 'DRAFT', timestamp: new Date() }
    };
  }

  private async executePolishStage(context: ProcessingContext): Promise<any> {
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'POLISH',
      action: 'polishDocument',
      data: context.stageData.DRAFT
    });
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    return {
      polishedDocument: 'Polished document content',
      improvements: ['grammar', 'structure', 'clarity'],
      metadata: { stage: 'POLISH', timestamp: new Date() }
    };
  }

  private async executeRenderStage(context: ProcessingContext): Promise<any> {
    this.emit('stageExecution', {
      jobId: context.jobId,
      stage: 'RENDER',
      action: 'renderDocument',
      data: context.stageData.POLISH
    });
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    return {
      finalDocument: 'Final rendered document',
      formats: ['html', 'pdf', 'docx'],
      metadata: { stage: 'RENDER', timestamp: new Date() }
    };
  }

  /**
   * Complete the pipeline successfully
   */
  private async completePipeline(context: ProcessingContext): Promise<void> {
    const actualTime = Math.round((Date.now() - context.startTime) / 1000);
    
    // Prepare output data
    const outputData = {
      documentType: context.documentType,
      stages: Object.keys(context.stageData),
      finalResult: context.stageData.RENDER,
      processingTime: actualTime,
      completedAt: new Date()
    };

    // Update database
    await this.updateJobInDatabase(
      context.jobId,
      'COMPLETED',
      100,
      'RENDER',
      undefined,
      JSON.stringify(outputData),
      actualTime
    );

    // Record performance metrics
    performanceMonitor.recordJobCompletion(
      context.jobId,
      actualTime,
      true,
      this.extractStageMetrics(context)
    );

    // Emit completion
    this.emitProgress(context, 100, 'Document processing completed successfully!');
    this.emit('pipelineCompleted', {
      jobId: context.jobId,
      result: outputData,
      duration: actualTime
    });

    // Clean up
    this.activeJobs.delete(context.jobId);
  }

  /**
   * Extract stage metrics from context
   */
  private extractStageMetrics(context: ProcessingContext): Record<ProcessingStage, number> {
    const metrics: Record<ProcessingStage, number> = {} as any;
    
    for (const [stage, data] of Object.entries(context.stageData)) {
      if (data && typeof data === 'object' && 'duration' in data) {
        metrics[stage as ProcessingStage] = data.duration;
      }
    }
    
    return metrics;
  }

  /**
   * Handle pipeline errors
   */
  private async handlePipelineError(context: ProcessingContext, error: Error): Promise<void> {
    const actualTime = Math.round((Date.now() - context.startTime) / 1000);
    
    // Update database
    await this.updateJobInDatabase(
      context.jobId,
      'FAILED',
      context.stageData.progress || 0,
      context.currentStage,
      error.message,
      undefined,
      actualTime
    );

    // Record performance metrics for failed job
    performanceMonitor.recordJobCompletion(
      context.jobId,
      actualTime,
      false,
      this.extractStageMetrics(context)
    );

    // Emit error
    this.emitProgress(context, context.stageData.progress || 0, `Processing failed: ${error.message}`, error.message);
    this.emit('pipelineError', {
      jobId: context.jobId,
      stage: context.currentStage,
      error: error.message,
      duration: actualTime
    });

    // Clean up
    this.activeJobs.delete(context.jobId);
  }

  /**
   * Emit progress update
   */
  private emitProgress(context: ProcessingContext, progress: number, message: string, error?: string): void {
    const elapsed = Date.now() - context.startTime;
    const estimatedTimeRemaining = progress > 0 
      ? Math.round((context.estimatedTotalTime * 1000 - elapsed) * (100 - progress) / progress / 1000)
      : context.estimatedTotalTime;

    const update: ProgressUpdate = {
      jobId: context.jobId,
      stage: context.currentStage,
      progress,
      message,
      estimatedTimeRemaining: Math.max(0, estimatedTimeRemaining),
      error,
      data: context.stageData[context.currentStage]
    };

    this.emit('progress', update);
  }

  /**
   * Update job in database
   */
  private async updateJobInDatabase(
    jobId: string,
    status: ProcessingStatus,
    progress: number,
    currentStage: ProcessingStage,
    error?: string,
    outputData?: string,
    actualTime?: number
  ): Promise<void> {
    try {
      const updateData: any = {
        status,
        progress,
        currentStage,
        updatedAt: new Date()
      };

      if (error) updateData.error = error;
      if (outputData) updateData.outputData = outputData;
      if (actualTime) updateData.actualTime = actualTime;
      if (status === 'COMPLETED') updateData.completedAt = new Date();

      await this.prisma.processingJob.update({
        where: { id: jobId },
        data: updateData
      });
    } catch (dbError) {
      console.error(`Failed to update job ${jobId} in database:`, dbError);
    }
  }

  /**
   * Calculate estimated processing time based on input files
   */
  private calculateEstimatedTime(inputFiles: string[]): number {
    // Base time for pipeline overhead
    let totalTime = 30; // 30 seconds base

    // Add time per file (simplified calculation)
    totalTime += inputFiles.length * 20; // 20 seconds per file

    // Add stage times
    for (const config of this.stageConfigs.values()) {
      totalTime += config.estimatedDuration;
    }

    return totalTime;
  }

  /**
   * Create timeout promise for stage execution
   */
  private createTimeoutPromise(timeout: number): Promise<StageResult> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Stage execution timed out after ${timeout}ms`));
      }, timeout);
    });
  }

  /**
   * Get active jobs count
   */
  getActiveJobsCount(): number {
    return this.activeJobs.size;
  }

  /**
   * Get active job IDs
   */
  getActiveJobIds(): string[] {
    return Array.from(this.activeJobs.keys());
  }

  /**
   * Get processing statistics
   */
  async getProcessingStatistics(orgId: string): Promise<{
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    averageProcessingTime: number;
    activeJobs: number;
  }> {
    try {
      const jobs = await this.prisma.processingJob.findMany({
        where: { orgId },
        select: {
          status: true,
          actualTime: true
        }
      });

      const completedJobs = jobs.filter(j => j.status === 'COMPLETED');
      const failedJobs = jobs.filter(j => j.status === 'FAILED');
      
      const totalProcessingTime = completedJobs
        .filter(j => j.actualTime)
        .reduce((sum, j) => sum + (j.actualTime || 0), 0);
      
      const averageProcessingTime = completedJobs.length > 0 
        ? Math.round(totalProcessingTime / completedJobs.length)
        : 0;

      return {
        totalJobs: jobs.length,
        completedJobs: completedJobs.length,
        failedJobs: failedJobs.length,
        averageProcessingTime,
        activeJobs: this.activeJobs.size
      };
    } catch (error) {
      console.error('Error getting processing statistics:', error);
      return {
        totalJobs: 0,
        completedJobs: 0,
        failedJobs: 0,
        averageProcessingTime: 0,
        activeJobs: this.activeJobs.size
      };
    }
  }
}

// Export singleton instance
export const processingOrchestrator = new ProcessingPipelineOrchestrator();