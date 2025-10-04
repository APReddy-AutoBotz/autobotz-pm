import { BullMQQueue } from '../queue';
import { Redis } from 'ioredis';
import { Job, JobOptions } from '../types';

// Mock Redis
jest.mock('ioredis');
jest.mock('bullmq');

const mockRedis = {
  ping: jest.fn().mockResolvedValue('PONG'),
  setex: jest.fn().mockResolvedValue('OK'),
  get: jest.fn().mockResolvedValue(null),
  del: jest.fn().mockResolvedValue(1),
} as unknown as Redis;

describe('BullMQQueue', () => {
  let queue: BullMQQueue;

  beforeEach(() => {
    jest.clearAllMocks();
    queue = new BullMQQueue(mockRedis);
  });

  afterEach(async () => {
    await queue.close();
  });

  describe('add', () => {
    it('should add a job to the queue', async () => {
      const mockBullJob = {
        id: 'job-123',
        name: 'test-job',
        data: { test: 'data' },
        opts: {},
        progress: 0,
        returnvalue: null,
        failedReason: '',
        stacktrace: [],
        attemptsMade: 0,
        delay: 0,
        timestamp: Date.now(),
        processedOn: 0,
        finishedOn: 0,
      };

      // Mock BullMQ Queue
      const mockQueue = {
        add: jest.fn().mockResolvedValue(mockBullJob),
        getJob: jest.fn().mockResolvedValue(null),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      // Mock Queue constructor
      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const jobData = { test: 'data', requestId: 'req-123' };
      const job = await queue.add('test-queue', jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('test-queue', jobData, expect.any(Object));
      expect(job.id).toBe('job-123');
      expect(job.data).toEqual(jobData);
    });

    it('should return existing job if idempotent job already exists', async () => {
      const existingJob = {
        id: 'existing-job-123',
        name: 'test-job',
        data: { test: 'data' },
        finishedOn: null, // Not finished
      };

      const mockQueue = {
        add: jest.fn(),
        getJob: jest.fn().mockResolvedValue(existingJob),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const jobData = { test: 'data', requestId: 'req-123' };
      const options: JobOptions = { jobId: 'req-123' };
      
      const job = await queue.add('test-queue', jobData, options);

      expect(mockQueue.getJob).toHaveBeenCalledWith('req-123');
      expect(mockQueue.add).not.toHaveBeenCalled();
      expect(job.id).toBe('existing-job-123');
    });

    it('should generate idempotent ID from request data', async () => {
      const mockBullJob = {
        id: 'job-123',
        name: 'test-job',
        data: { test: 'data' },
        opts: {},
        progress: 0,
        returnvalue: null,
        failedReason: '',
        stacktrace: [],
        attemptsMade: 0,
        delay: 0,
        timestamp: Date.now(),
        processedOn: 0,
        finishedOn: 0,
      };

      const mockQueue = {
        add: jest.fn().mockResolvedValue(mockBullJob),
        getJob: jest.fn().mockResolvedValue(null),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const jobData = { test: 'data' }; // No requestId
      await queue.add('test-queue', jobData);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'test-queue', 
        jobData, 
        expect.objectContaining({
          jobId: expect.any(String),
        })
      );
    });
  });

  describe('process', () => {
    it('should set up a worker for processing jobs', () => {
      const mockWorker = {
        on: jest.fn(),
        close: jest.fn().mockResolvedValue(undefined),
      };

      const { Worker } = require('bullmq');
      Worker.mockImplementation(() => mockWorker);

      const processor = jest.fn().mockResolvedValue('result');
      queue.process('test-queue', processor);

      expect(Worker).toHaveBeenCalledWith(
        'test-queue',
        expect.any(Function),
        expect.objectContaining({
          connection: mockRedis,
          concurrency: expect.any(Number),
        })
      );

      expect(mockWorker.on).toHaveBeenCalledWith('failed', expect.any(Function));
      expect(mockWorker.on).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('should handle different concurrency levels for different queues', () => {
      const mockWorker = {
        on: jest.fn(),
        close: jest.fn().mockResolvedValue(undefined),
      };

      const { Worker } = require('bullmq');
      Worker.mockImplementation(() => mockWorker);

      const processor = jest.fn();
      
      // Test AI processing queue (should have lower concurrency)
      queue.process('ai-processing', processor);
      
      expect(Worker).toHaveBeenCalledWith(
        'ai-processing',
        expect.any(Function),
        expect.objectContaining({
          concurrency: 2, // Lower concurrency for AI calls
        })
      );
    });
  });

  describe('getJob', () => {
    it('should find job across all queues', async () => {
      const mockJob = {
        id: 'job-123',
        name: 'test-job',
        data: { test: 'data' },
      };

      const mockQueue1 = {
        getJob: jest.fn().mockResolvedValue(null),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const mockQueue2 = {
        getJob: jest.fn().mockResolvedValue(mockJob),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementationOnce(() => mockQueue1)
           .mockImplementationOnce(() => mockQueue2);

      // Create two queues
      await queue.add('queue1', { data: 'test1' });
      await queue.add('queue2', { data: 'test2' });

      const foundJob = await queue.getJob('job-123');

      expect(mockQueue1.getJob).toHaveBeenCalledWith('job-123');
      expect(mockQueue2.getJob).toHaveBeenCalledWith('job-123');
      expect(foundJob).toBeTruthy();
      expect(foundJob?.id).toBe('job-123');
    });

    it('should return null if job not found', async () => {
      const mockQueue = {
        getJob: jest.fn().mockResolvedValue(null),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const foundJob = await queue.getJob('non-existent-job');

      expect(foundJob).toBeNull();
    });
  });

  describe('getQueueHealth', () => {
    it('should return queue health status', async () => {
      const mockJobs = {
        waiting: [{ id: '1' }, { id: '2' }],
        active: [{ id: '3' }],
        completed: [{ id: '4', finishedOn: Date.now() }],
        failed: [],
        delayed: [],
      };

      const mockQueue = {
        getWaiting: jest.fn().mockResolvedValue(mockJobs.waiting),
        getActive: jest.fn().mockResolvedValue(mockJobs.active),
        getCompleted: jest.fn().mockResolvedValue(mockJobs.completed),
        getFailed: jest.fn().mockResolvedValue(mockJobs.failed),
        getDelayed: jest.fn().mockResolvedValue(mockJobs.delayed),
        isPaused: jest.fn().mockResolvedValue(false),
        getJobs: jest.fn().mockResolvedValue(mockJobs.completed),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const health = await queue.getQueueHealth('test-queue');

      expect(health).toEqual({
        name: 'test-queue',
        waiting: 2,
        active: 1,
        completed: 1,
        failed: 0,
        delayed: 0,
        paused: 0,
        isHealthy: true,
        lastProcessed: expect.any(Date),
      });
    });

    it('should mark queue as unhealthy when thresholds exceeded', async () => {
      const mockJobs = {
        waiting: [],
        active: new Array(150).fill({ id: 'active' }), // Exceeds threshold
        completed: [],
        failed: new Array(60).fill({ id: 'failed' }), // Exceeds threshold
        delayed: [],
      };

      const mockQueue = {
        getWaiting: jest.fn().mockResolvedValue(mockJobs.waiting),
        getActive: jest.fn().mockResolvedValue(mockJobs.active),
        getCompleted: jest.fn().mockResolvedValue(mockJobs.completed),
        getFailed: jest.fn().mockResolvedValue(mockJobs.failed),
        getDelayed: jest.fn().mockResolvedValue(mockJobs.delayed),
        isPaused: jest.fn().mockResolvedValue(false),
        getJobs: jest.fn().mockResolvedValue([]),
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const health = await queue.getQueueHealth('test-queue');

      expect(health.isHealthy).toBe(false);
      expect(health.active).toBe(150);
      expect(health.failed).toBe(60);
    });
  });

  describe('getQueueMetrics', () => {
    it('should calculate queue metrics correctly', async () => {
      const now = Date.now();
      const oneHourAgo = now - 3600000;

      const completedJobs = [
        { finishedOn: now - 1000, processedOn: now - 3000 }, // 2s processing time
        { finishedOn: now - 2000, processedOn: now - 6000 }, // 4s processing time
      ];

      const failedJobs = [
        { finishedOn: now - 1500 },
      ];

      const mockQueue = {
        getJobs: jest.fn()
          .mockResolvedValueOnce(completedJobs) // completed jobs
          .mockResolvedValueOnce(failedJobs),   // failed jobs
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => mockQueue);

      const metrics = await queue.getQueueMetrics('test-queue');

      expect(metrics).toEqual({
        totalJobs: 3,
        completedJobs: 2,
        failedJobs: 1,
        averageProcessingTime: 3000, // (2000 + 4000) / 2
        throughput: expect.any(Number),
        errorRate: 1/3, // 1 failed out of 3 total
      });
    });
  });

  describe('close', () => {
    it('should close all workers and queues', async () => {
      const mockWorker = {
        on: jest.fn(),
        close: jest.fn().mockResolvedValue(undefined),
      };

      const mockQueue = {
        close: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
      };

      const { Worker, Queue } = require('bullmq');
      Worker.mockImplementation(() => mockWorker);
      Queue.mockImplementation(() => mockQueue);

      // Set up a processor to create a worker
      queue.process('test-queue', jest.fn());

      await queue.close();

      expect(mockWorker.close).toHaveBeenCalled();
      expect(mockQueue.close).toHaveBeenCalled();
    });
  });
});