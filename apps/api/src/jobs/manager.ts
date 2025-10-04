import { Redis } from 'ioredis';
import { BullMQQueue } from './queue';
import { JobProcessors } from './processors';
import { logger } from '../lib/logger';
import type { 
  JobQueue, 
  QueueHealth, 
  JobMetrics,
  DocumentGenerationJob,
  FlowGenerationJob,
  ExportJob,
  ImportJob,
  AIProcessingJob
} from './types';

export class JobManager {
  private queue: JobQueue;
  private redis: Redis;
  private isShuttingDown = false;
  private healthCheckInterval?: NodeJS.Timeout;

  constructor(redis: Redis) {
    this.redis = redis;
    this.queue = new BullMQQueue(redis, {
      queueOptions: {
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 50,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
        },
      },
      workerOptions: {
        concurrency: 5,
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });

    this.setupProcessors();
    this.setupHealthChecks();
    this.setupGracefulShutdown();
  }

  private setupProcessors(): void {
    // Document generation processor
    this.queue.process('document-generation', JobProcessors.processDocumentGeneration);
    
    // Flow generation processor
    this.queue.process('flow-generation', JobProcessors.processFlowGeneration);
    
    // Export processor
    this.queue.process('export', JobProcessors.processExport);
    
    // Import processor
    this.queue.process('import', JobProcessors.processImport);
    
    // AI processing processor
    this.queue.process('ai-processing', JobProcessors.processAIOperation);

    logger.info('Job processors setup completed');
  }

  private setupHealthChecks(): void {
    // Run health checks every 30 seconds
    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.performHealthCheck();
      } catch (error) {
        logger.error('Health check failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }, 30000);

    logger.info('Health check monitoring started');
  }

  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      if (this.isShuttingDown) return;
      
      logger.info(`Received ${signal}, starting graceful shutdown`);
      this.isShuttingDown = true;

      try {
        // Clear health check interval
        if (this.healthCheckInterval) {
          clearInterval(this.healthCheckInterval);
        }

        // Wait for current jobs to complete (with timeout)
        await this.waitForJobsToComplete(30000); // 30 second timeout

        // Close queue and workers
        await this.queue.close();

        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error('Error during graceful shutdown', {
          error: error instanceof Error ? error.message : String(error),
        });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }

  private async waitForJobsToComplete(timeout: number): Promise<void> {
    const startTime = Date.now();
    const queueNames = ['document-generation', 'flow-generation', 'export', 'import', 'ai-processing'];

    while (Date.now() - startTime < timeout) {
      let hasActiveJobs = false;

      for (const queueName of queueNames) {
        const health = await this.getQueueHealth(queueName);
        if (health.active > 0) {
          hasActiveJobs = true;
          break;
        }
      }

      if (!hasActiveJobs) {
        logger.info('All jobs completed, proceeding with shutdown');
        return;
      }

      // Wait 1 second before checking again
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    logger.warn(`Timeout reached waiting for jobs to complete, forcing shutdown`);
  }

  private async performHealthCheck(): Promise<void> {
    const queueNames = ['document-generation', 'flow-generation', 'export', 'import', 'ai-processing'];
    const healthResults: Record<string, QueueHealth> = {};

    for (const queueName of queueNames) {
      try {
        healthResults[queueName] = await this.getQueueHealth(queueName);
      } catch (error) {
        logger.error(`Health check failed for queue ${queueName}`, {
          queueName,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // Check for unhealthy queues
    const unhealthyQueues = Object.entries(healthResults)
      .filter(([_, health]) => !health.isHealthy)
      .map(([name]) => name);

    if (unhealthyQueues.length > 0) {
      logger.warn('Unhealthy queues detected', {
        unhealthyQueues,
        healthResults,
      });
    }

    // Store health metrics in Redis for monitoring
    await this.redis.setex(
      'job-queue:health',
      300, // 5 minutes TTL
      JSON.stringify({
        timestamp: new Date().toISOString(),
        queues: healthResults,
        isHealthy: unhealthyQueues.length === 0,
      })
    );
  }

  // Public API methods
  async addDocumentGenerationJob(data: Omit<DocumentGenerationJob, 'requestId'>, requestId?: string): Promise<string> {
    const job = await this.queue.add('document-generation', {
      ...data,
      requestId: requestId || this.generateRequestId(),
    });
    return job.id;
  }

  async addFlowGenerationJob(data: Omit<FlowGenerationJob, 'requestId'>, requestId?: string): Promise<string> {
    const job = await this.queue.add('flow-generation', {
      ...data,
      requestId: requestId || this.generateRequestId(),
    });
    return job.id;
  }

  async addExportJob(data: Omit<ExportJob, 'requestId'>, requestId?: string): Promise<string> {
    const job = await this.queue.add('export', {
      ...data,
      requestId: requestId || this.generateRequestId(),
    });
    return job.id;
  }

  async addImportJob(data: Omit<ImportJob, 'requestId'>, requestId?: string): Promise<string> {
    const job = await this.queue.add('import', {
      ...data,
      requestId: requestId || this.generateRequestId(),
    });
    return job.id;
  }

  async addAIProcessingJob(data: Omit<AIProcessingJob, 'requestId'>, requestId?: string): Promise<string> {
    const job = await this.queue.add('ai-processing', {
      ...data,
      requestId: requestId || this.generateRequestId(),
    });
    return job.id;
  }

  async getJobStatus(jobId: string): Promise<any> {
    const job = await this.queue.getJob(jobId);
    if (!job) {
      return null;
    }

    return {
      id: job.id,
      name: job.name,
      progress: job.progress,
      status: this.determineJobStatus(job),
      result: job.returnvalue,
      error: job.failedReason,
      createdAt: new Date(job.timestamp),
      processedAt: job.processedOn ? new Date(job.processedOn) : null,
      finishedAt: job.finishedOn ? new Date(job.finishedOn) : null,
      attemptsMade: job.attemptsMade,
    };
  }

  async retryJob(jobId: string): Promise<void> {
    const job = await this.queue.getJob(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    await job.retry();
    logger.info(`Retried job ${jobId}`);
  }

  async removeJob(jobId: string): Promise<void> {
    const job = await this.queue.getJob(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    await job.remove();
    logger.info(`Removed job ${jobId}`);
  }

  async getQueueHealth(queueName: string): Promise<QueueHealth> {
    return (this.queue as BullMQQueue).getQueueHealth(queueName);
  }

  async getQueueMetrics(queueName: string, timeWindow?: number): Promise<JobMetrics> {
    return (this.queue as BullMQQueue).getQueueMetrics(queueName, timeWindow);
  }

  async getAllQueueHealth(): Promise<Record<string, QueueHealth>> {
    const queueNames = ['document-generation', 'flow-generation', 'export', 'import', 'ai-processing'];
    const health: Record<string, QueueHealth> = {};

    for (const queueName of queueNames) {
      health[queueName] = await this.getQueueHealth(queueName);
    }

    return health;
  }

  async getSystemHealth(): Promise<{
    isHealthy: boolean;
    queues: Record<string, QueueHealth>;
    redis: boolean;
    timestamp: string;
  }> {
    const queues = await this.getAllQueueHealth();
    
    // Check Redis connectivity
    let redisHealthy = false;
    try {
      await this.redis.ping();
      redisHealthy = true;
    } catch (error) {
      logger.error('Redis health check failed', {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    const isHealthy = redisHealthy && Object.values(queues).every(q => q.isHealthy);

    return {
      isHealthy,
      queues,
      redis: redisHealthy,
      timestamp: new Date().toISOString(),
    };
  }

  private determineJobStatus(job: any): string {
    if (job.finishedOn) {
      return job.failedReason ? 'failed' : 'completed';
    }
    if (job.processedOn) {
      return 'active';
    }
    if (job.delay && job.delay > Date.now()) {
      return 'delayed';
    }
    return 'waiting';
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}