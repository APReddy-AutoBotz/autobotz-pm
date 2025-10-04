import { Queue, Worker, Job as BullJob, QueueOptions, WorkerOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { logger } from '../lib/logger';
import type { 
  JobQueue, 
  Job, 
  JobOptions, 
  JobProcessor, 
  QueueHealth, 
  JobMetrics,
  JobStatus 
} from './types';

export class BullMQQueue implements JobQueue {
  private queues: Map<string, Queue> = new Map();
  private workers: Map<string, Worker> = new Map();
  private redis: Redis;
  private defaultQueueOptions: QueueOptions;
  private defaultWorkerOptions: WorkerOptions;

  constructor(redis: Redis, options?: {
    queueOptions?: QueueOptions;
    workerOptions?: WorkerOptions;
  }) {
    this.redis = redis;
    this.defaultQueueOptions = {
      connection: redis,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
      ...options?.queueOptions,
    };

    this.defaultWorkerOptions = {
      connection: redis,
      concurrency: 5,
      removeOnComplete: 100,
      removeOnFail: 50,
      ...options?.workerOptions,
    };
  }

  async add<T>(name: string, data: T, options?: JobOptions): Promise<Job<T>> {
    const queue = this.getQueue(name);
    
    // Add idempotency check
    const jobId = options?.jobId || this.generateIdempotentId(data);
    const existingJob = await queue.getJob(jobId);
    
    if (existingJob && !existingJob.finishedOn) {
      logger.info(`Job ${jobId} already exists and is not finished, returning existing job`);
      return this.wrapJob(existingJob) as Job<T>;
    }

    const bullJob = await queue.add(name, data, {
      ...options,
      jobId,
    });

    logger.info(`Added job ${bullJob.id} to queue ${name}`, {
      jobId: bullJob.id,
      queueName: name,
      data: this.sanitizeLogData(data),
    });

    return this.wrapJob(bullJob) as Job<T>;
  }

  process<T>(name: string, processor: JobProcessor<T>): void {
    const worker = new Worker(
      name,
      async (job: BullJob) => {
        const wrappedJob = this.wrapJob(job) as Job<T>;
        
        logger.info(`Processing job ${job.id} from queue ${name}`, {
          jobId: job.id,
          queueName: name,
          attemptsMade: job.attemptsMade,
        });

        try {
          const result = await processor(wrappedJob);
          
          logger.info(`Completed job ${job.id} from queue ${name}`, {
            jobId: job.id,
            queueName: name,
            duration: Date.now() - job.processedOn!,
          });

          return result;
        } catch (error) {
          logger.error(`Failed job ${job.id} from queue ${name}`, {
            jobId: job.id,
            queueName: name,
            error: error instanceof Error ? error.message : String(error),
            attemptsMade: job.attemptsMade,
          });
          throw error;
        }
      },
      {
        ...this.defaultWorkerOptions,
        // Override concurrency for specific queues if needed
        concurrency: this.getConcurrencyForQueue(name),
      }
    );

    // Add error handling
    worker.on('failed', (job: BullJob | undefined, err: Error) => {
      logger.error(`Worker failed processing job ${job?.id}`, {
        jobId: job?.id,
        queueName: name,
        error: err.message,
        stack: err.stack,
      });
    });

    worker.on('error', (err: Error) => {
      logger.error(`Worker error in queue ${name}`, {
        queueName: name,
        error: err.message,
        stack: err.stack,
      });
    });

    this.workers.set(name, worker);
    logger.info(`Started worker for queue ${name}`);
  }

  async getJob(id: string): Promise<Job | null> {
    // Search across all queues for the job
    for (const [queueName, queue] of this.queues) {
      const job = await queue.getJob(id);
      if (job) {
        return this.wrapJob(job);
      }
    }
    return null;
  }

  async getJobs(types: string[], start = 0, end = 100): Promise<Job[]> {
    const allJobs: Job[] = [];
    
    for (const type of types) {
      const queue = this.queues.get(type);
      if (queue) {
        const jobs = await queue.getJobs(['waiting', 'active', 'completed', 'failed'], start, end);
        allJobs.push(...jobs.map(job => this.wrapJob(job)));
      }
    }

    return allJobs.sort((a, b) => b.timestamp - a.timestamp);
  }

  async getQueueHealth(queueName: string): Promise<QueueHealth> {
    const queue = this.getQueue(queueName);
    const waiting = await queue.getWaiting();
    const active = await queue.getActive();
    const completed = await queue.getCompleted();
    const failed = await queue.getFailed();
    const delayed = await queue.getDelayed();
    const paused = await queue.isPaused();

    // Get last processed job timestamp
    const recentCompleted = await queue.getJobs(['completed'], 0, 1);
    const lastProcessed = recentCompleted[0]?.finishedOn ? new Date(recentCompleted[0].finishedOn) : undefined;

    return {
      name: queueName,
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      delayed: delayed.length,
      paused: paused ? 1 : 0,
      isHealthy: active.length < 100 && failed.length < 50, // Simple health check
      lastProcessed,
    };
  }

  async getQueueMetrics(queueName: string, timeWindow = 3600000): Promise<JobMetrics> {
    const queue = this.getQueue(queueName);
    const now = Date.now();
    const since = now - timeWindow;

    // Get jobs from the time window
    const completed = await queue.getJobs(['completed'], 0, 1000);
    const failed = await queue.getJobs(['failed'], 0, 1000);
    
    const recentCompleted = completed.filter(job => job.finishedOn && job.finishedOn > since);
    const recentFailed = failed.filter(job => job.finishedOn && job.finishedOn > since);

    const totalJobs = recentCompleted.length + recentFailed.length;
    const completedJobs = recentCompleted.length;
    const failedJobs = recentFailed.length;

    // Calculate average processing time
    const processingTimes = recentCompleted
      .filter((job: any) => job.processedOn && job.finishedOn)
      .map((job: any) => job.finishedOn! - job.processedOn!);
    
    const averageProcessingTime = processingTimes.length > 0 
      ? processingTimes.reduce((sum: number, time: number) => sum + time, 0) / processingTimes.length 
      : 0;

    // Calculate throughput (jobs per minute)
    const throughput = totalJobs > 0 ? (totalJobs / (timeWindow / 60000)) : 0;

    // Calculate error rate
    const errorRate = totalJobs > 0 ? (failedJobs / totalJobs) : 0;

    return {
      totalJobs,
      completedJobs,
      failedJobs,
      averageProcessingTime,
      throughput,
      errorRate,
    };
  }

  async close(): Promise<void> {
    logger.info('Closing job queue and workers');
    
    // Close all workers first
    const workerClosePromises = Array.from(this.workers.values()).map(worker => worker.close());
    await Promise.all(workerClosePromises);
    
    // Close all queues
    const queueClosePromises = Array.from(this.queues.values()).map(queue => queue.close());
    await Promise.all(queueClosePromises);
    
    this.workers.clear();
    this.queues.clear();
    
    logger.info('Job queue and workers closed');
  }

  private getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      const queue = new Queue(name, this.defaultQueueOptions);
      
      // Add queue event listeners
      queue.on('error', (err: Error) => {
        logger.error(`Queue ${name} error`, {
          queueName: name,
          error: err.message,
          stack: err.stack,
        });
      });

      this.queues.set(name, queue);
      logger.info(`Created queue ${name}`);
    }
    return this.queues.get(name)!;
  }

  private wrapJob(bullJob: BullJob): Job {
    return {
      id: bullJob.id!,
      name: bullJob.name,
      data: bullJob.data,
      opts: bullJob.opts,
      progress: bullJob.progress,
      returnvalue: bullJob.returnvalue,
      failedReason: bullJob.failedReason || '',
      stacktrace: bullJob.stacktrace || [],
      attemptsMade: bullJob.attemptsMade,
      delay: bullJob.delay,
      timestamp: bullJob.timestamp,
      processedOn: bullJob.processedOn || 0,
      finishedOn: bullJob.finishedOn || 0,
      
      async retry() {
        await bullJob.retry();
      },
      
      async remove() {
        await bullJob.remove();
      },
      
      async updateProgress(progress: number) {
        await bullJob.updateProgress(progress);
      },
    };
  }

  private generateIdempotentId(data: any): string {
    // Generate idempotent ID based on request data
    if (data && typeof data === 'object' && data.requestId) {
      return data.requestId;
    }
    
    // Fallback to hash of data for idempotency
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    hash.update(JSON.stringify(data));
    return hash.digest('hex').substring(0, 16);
  }

  private getConcurrencyForQueue(queueName: string): number {
    // Configure different concurrency levels for different queue types
    const concurrencyMap: Record<string, number> = {
      'ai-processing': 2, // Lower concurrency for AI calls to respect rate limits
      'document-generation': 3,
      'flow-generation': 3,
      'export': 5,
      'import': 3,
      'email': 10,
      'webhook': 5,
    };
    
    return concurrencyMap[queueName] || 5;
  }

  private sanitizeLogData(data: any): any {
    // Remove sensitive data from logs
    if (!data || typeof data !== 'object') return data;
    
    const sanitized = { ...data };
    const sensitiveFields = ['password', 'token', 'apiKey', 'secret'];
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }
    
    return sanitized;
  }
}