import { JobManager } from '../manager';
import { BullMQQueue } from '../queue';
import { Redis } from 'ioredis';

// Mock dependencies
jest.mock('../queue');
jest.mock('ioredis');
jest.mock('../processors');

const mockRedis = {
  ping: jest.fn().mockResolvedValue('PONG'),
  setex: jest.fn().mockResolvedValue('OK'),
} as unknown as Redis;

const mockQueue = {
  add: jest.fn(),
  process: jest.fn(),
  getJob: jest.fn(),
  getJobs: jest.fn(),
  close: jest.fn().mockResolvedValue(undefined),
  getQueueHealth: jest.fn(),
  getQueueMetrics: jest.fn(),
};

describe('JobManager', () => {
  let jobManager: JobManager;

  beforeEach(() => {
    jest.clearAllMocks();
    (BullMQQueue as jest.Mock).mockImplementation(() => mockQueue);
    jobManager = new JobManager(mockRedis);
  });

  afterEach(() => {
    // Clear any intervals
    jest.clearAllTimers();
  });

  describe('constructor', () => {
    it('should initialize with Redis connection', () => {
      expect(BullMQQueue).toHaveBeenCalledWith(mockRedis, expect.any(Object));
    });

    it('should setup processors for all job types', () => {
      expect(mockQueue.process).toHaveBeenCalledWith('document-generation', expect.any(Function));
      expect(mockQueue.process).toHaveBeenCalledWith('flow-generation', expect.any(Function));
      expect(mockQueue.process).toHaveBeenCalledWith('export', expect.any(Function));
      expect(mockQueue.process).toHaveBeenCalledWith('import', expect.any(Function));
      expect(mockQueue.process).toHaveBeenCalledWith('ai-processing', expect.any(Function));
    });
  });

  describe('addDocumentGenerationJob', () => {
    it('should add document generation job with generated request ID', async () => {
      const mockJob = { id: 'job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        type: 'BRD' as const,
        notes: 'Test notes',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const jobId = await jobManager.addDocumentGenerationJob(jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('document-generation', {
        ...jobData,
        requestId: expect.any(String),
      });
      expect(jobId).toBe('job-123');
    });

    it('should use provided request ID for idempotency', async () => {
      const mockJob = { id: 'job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        type: 'PDD' as const,
        notes: 'Test notes',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const requestId = 'custom-request-id';
      const jobId = await jobManager.addDocumentGenerationJob(jobData, requestId);

      expect(mockQueue.add).toHaveBeenCalledWith('document-generation', {
        ...jobData,
        requestId,
      });
      expect(jobId).toBe('job-123');
    });
  });

  describe('addFlowGenerationJob', () => {
    it('should add flow generation job', async () => {
      const mockJob = { id: 'flow-job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        source: 'notes' as const,
        input: 'Process flow input',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const jobId = await jobManager.addFlowGenerationJob(jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('flow-generation', {
        ...jobData,
        requestId: expect.any(String),
      });
      expect(jobId).toBe('flow-job-123');
    });
  });

  describe('addExportJob', () => {
    it('should add export job', async () => {
      const mockJob = { id: 'export-job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        format: 'pdf' as const,
        resourceType: 'document' as const,
        resourceId: 'doc-123',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const jobId = await jobManager.addExportJob(jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('export', {
        ...jobData,
        requestId: expect.any(String),
      });
      expect(jobId).toBe('export-job-123');
    });
  });

  describe('addImportJob', () => {
    it('should add import job', async () => {
      const mockJob = { id: 'import-job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        format: 'csv' as const,
        sourceType: 'jira' as const,
        fileData: 'base64-encoded-data',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const jobId = await jobManager.addImportJob(jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('import', {
        ...jobData,
        requestId: expect.any(String),
      });
      expect(jobId).toBe('import-job-123');
    });
  });

  describe('addAIProcessingJob', () => {
    it('should add AI processing job', async () => {
      const mockJob = { id: 'ai-job-123' };
      mockQueue.add.mockResolvedValue(mockJob);

      const jobData = {
        operation: 'document_generation' as const,
        input: { notes: 'Test input' },
        config: {
          provider: 'openai',
          model: 'gpt-4',
          temperature: 0.7,
        },
        userId: 'user-123',
        organizationId: 'org-123',
      };

      const jobId = await jobManager.addAIProcessingJob(jobData);

      expect(mockQueue.add).toHaveBeenCalledWith('ai-processing', {
        ...jobData,
        requestId: expect.any(String),
      });
      expect(jobId).toBe('ai-job-123');
    });
  });

  describe('getJobStatus', () => {
    it('should return job status when job exists', async () => {
      const mockJob = {
        id: 'job-123',
        name: 'test-job',
        progress: 50,
        returnvalue: null,
        failedReason: '',
        timestamp: Date.now(),
        processedOn: Date.now() - 1000,
        finishedOn: 0,
        attemptsMade: 1,
      };

      mockQueue.getJob.mockResolvedValue(mockJob);

      const status = await jobManager.getJobStatus('job-123');

      expect(mockQueue.getJob).toHaveBeenCalledWith('job-123');
      expect(status).toEqual({
        id: 'job-123',
        name: 'test-job',
        progress: 50,
        status: 'active',
        result: null,
        error: '',
        createdAt: expect.any(Date),
        processedAt: expect.any(Date),
        finishedAt: null,
        attemptsMade: 1,
      });
    });

    it('should return null when job does not exist', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const status = await jobManager.getJobStatus('non-existent-job');

      expect(status).toBeNull();
    });

    it('should determine correct job status', async () => {
      // Test completed job
      const completedJob = {
        id: 'completed-job',
        name: 'test-job',
        progress: 100,
        returnvalue: 'success',
        failedReason: '',
        timestamp: Date.now(),
        processedOn: Date.now() - 2000,
        finishedOn: Date.now() - 1000,
        attemptsMade: 1,
      };

      mockQueue.getJob.mockResolvedValue(completedJob);
      let status = await jobManager.getJobStatus('completed-job');
      expect(status?.status).toBe('completed');

      // Test failed job
      const failedJob = {
        ...completedJob,
        id: 'failed-job',
        failedReason: 'Processing failed',
        returnvalue: null,
      };

      mockQueue.getJob.mockResolvedValue(failedJob);
      status = await jobManager.getJobStatus('failed-job');
      expect(status?.status).toBe('failed');

      // Test waiting job
      const waitingJob = {
        ...completedJob,
        id: 'waiting-job',
        processedOn: 0,
        finishedOn: 0,
        delay: 0,
      };

      mockQueue.getJob.mockResolvedValue(waitingJob);
      status = await jobManager.getJobStatus('waiting-job');
      expect(status?.status).toBe('waiting');
    });
  });

  describe('retryJob', () => {
    it('should retry existing job', async () => {
      const mockJob = {
        id: 'job-123',
        retry: jest.fn().mockResolvedValue(undefined),
      };

      mockQueue.getJob.mockResolvedValue(mockJob);

      await jobManager.retryJob('job-123');

      expect(mockQueue.getJob).toHaveBeenCalledWith('job-123');
      expect(mockJob.retry).toHaveBeenCalled();
    });

    it('should throw error when job does not exist', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      await expect(jobManager.retryJob('non-existent-job')).rejects.toThrow('Job non-existent-job not found');
    });
  });

  describe('removeJob', () => {
    it('should remove existing job', async () => {
      const mockJob = {
        id: 'job-123',
        remove: jest.fn().mockResolvedValue(undefined),
      };

      mockQueue.getJob.mockResolvedValue(mockJob);

      await jobManager.removeJob('job-123');

      expect(mockQueue.getJob).toHaveBeenCalledWith('job-123');
      expect(mockJob.remove).toHaveBeenCalled();
    });

    it('should throw error when job does not exist', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      await expect(jobManager.removeJob('non-existent-job')).rejects.toThrow('Job non-existent-job not found');
    });
  });

  describe('getQueueHealth', () => {
    it('should return queue health', async () => {
      const mockHealth = {
        name: 'test-queue',
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 3,
        delayed: 1,
        paused: 0,
        isHealthy: true,
        lastProcessed: new Date(),
      };

      mockQueue.getQueueHealth.mockResolvedValue(mockHealth);

      const health = await jobManager.getQueueHealth('test-queue');

      expect(mockQueue.getQueueHealth).toHaveBeenCalledWith('test-queue');
      expect(health).toEqual(mockHealth);
    });
  });

  describe('getAllQueueHealth', () => {
    it('should return health for all queues', async () => {
      const mockHealths = {
        'document-generation': { name: 'document-generation', isHealthy: true },
        'flow-generation': { name: 'flow-generation', isHealthy: true },
        'export': { name: 'export', isHealthy: false },
        'import': { name: 'import', isHealthy: true },
        'ai-processing': { name: 'ai-processing', isHealthy: true },
      };

      mockQueue.getQueueHealth.mockImplementation((queueName: string) => 
        Promise.resolve(mockHealths[queueName as keyof typeof mockHealths])
      );

      const allHealth = await jobManager.getAllQueueHealth();

      expect(Object.keys(allHealth)).toHaveLength(5);
      expect(allHealth['document-generation'].isHealthy).toBe(true);
      expect(allHealth['export'].isHealthy).toBe(false);
    });
  });

  describe('getSystemHealth', () => {
    it('should return overall system health', async () => {
      const mockHealths = {
        'document-generation': { name: 'document-generation', isHealthy: true },
        'flow-generation': { name: 'flow-generation', isHealthy: true },
        'export': { name: 'export', isHealthy: true },
        'import': { name: 'import', isHealthy: true },
        'ai-processing': { name: 'ai-processing', isHealthy: true },
      };

      mockQueue.getQueueHealth.mockImplementation((queueName: string) => 
        Promise.resolve(mockHealths[queueName as keyof typeof mockHealths])
      );

      const systemHealth = await jobManager.getSystemHealth();

      expect(systemHealth.isHealthy).toBe(true);
      expect(systemHealth.redis).toBe(true);
      expect(systemHealth.queues).toEqual(mockHealths);
      expect(systemHealth.timestamp).toBeDefined();
    });

    it('should return unhealthy when Redis is down', async () => {
      mockRedis.ping = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      const mockHealths = {
        'document-generation': { name: 'document-generation', isHealthy: true },
        'flow-generation': { name: 'flow-generation', isHealthy: true },
        'export': { name: 'export', isHealthy: true },
        'import': { name: 'import', isHealthy: true },
        'ai-processing': { name: 'ai-processing', isHealthy: true },
      };

      mockQueue.getQueueHealth.mockImplementation((queueName: string) => 
        Promise.resolve(mockHealths[queueName as keyof typeof mockHealths])
      );

      const systemHealth = await jobManager.getSystemHealth();

      expect(systemHealth.isHealthy).toBe(false);
      expect(systemHealth.redis).toBe(false);
    });

    it('should return unhealthy when any queue is unhealthy', async () => {
      const mockHealths = {
        'document-generation': { name: 'document-generation', isHealthy: true },
        'flow-generation': { name: 'flow-generation', isHealthy: false }, // Unhealthy queue
        'export': { name: 'export', isHealthy: true },
        'import': { name: 'import', isHealthy: true },
        'ai-processing': { name: 'ai-processing', isHealthy: true },
      };

      mockQueue.getQueueHealth.mockImplementation((queueName: string) => 
        Promise.resolve(mockHealths[queueName as keyof typeof mockHealths])
      );

      const systemHealth = await jobManager.getSystemHealth();

      expect(systemHealth.isHealthy).toBe(false);
      expect(systemHealth.redis).toBe(true);
    });
  });
});