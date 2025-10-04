import { Redis } from 'ioredis';
import { JobManager } from '../manager';
import { IdempotencyMiddleware } from '../../middleware/idempotency';
import { HealthCheckMiddleware } from '../../middleware/health';

// Mock Redis for integration tests
const mockRedis = {
  ping: jest.fn().mockResolvedValue('PONG'),
  get: jest.fn().mockResolvedValue(null),
  setex: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
  info: jest.fn().mockResolvedValue('used_memory:1024\nused_memory_human:1K'),
} as unknown as Redis;

// Mock BullMQ components
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation((name) => ({
    name,
    add: jest.fn().mockResolvedValue({
      id: `job-${Date.now()}`,
      name,
      data: {},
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
    }),
    getJob: jest.fn().mockResolvedValue(null),
    getJobs: jest.fn().mockResolvedValue([]),
    getWaiting: jest.fn().mockResolvedValue([]),
    getActive: jest.fn().mockResolvedValue([]),
    getCompleted: jest.fn().mockResolvedValue([]),
    getFailed: jest.fn().mockResolvedValue([]),
    getDelayed: jest.fn().mockResolvedValue([]),
    isPaused: jest.fn().mockResolvedValue(false),
    close: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
  })),
  Worker: jest.fn().mockImplementation((name, processor, options) => ({
    name,
    processor,
    options,
    on: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

describe('Job Processing System Integration', () => {
  let jobManager: JobManager;
  let idempotencyMiddleware: IdempotencyMiddleware;
  let healthCheckMiddleware: HealthCheckMiddleware;

  beforeEach(() => {
    jest.clearAllMocks();
    
    jobManager = new JobManager(mockRedis);
    idempotencyMiddleware = new IdempotencyMiddleware({
      redis: mockRedis,
      keyPrefix: 'test:idempotency:',
      ttl: 3600,
    });
    healthCheckMiddleware = new HealthCheckMiddleware({
      redis: mockRedis,
      jobManager,
    });
  });

  describe('End-to-End Job Processing', () => {
    it('should process document generation job from creation to completion', async () => {
      // 1. Create job
      const jobId = await jobManager.addDocumentGenerationJob({
        type: 'BRD',
        notes: 'Test meeting notes for integration test',
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
      });

      expect(jobId).toBeDefined();
      expect(typeof jobId).toBe('string');

      // 2. Check job status
      const status = await jobManager.getJobStatus(jobId);
      expect(status).toBeTruthy();
      expect(status?.id).toBe(jobId);

      // 3. Verify job appears in queue health
      const health = await jobManager.getQueueHealth('document-generation');
      expect(health.name).toBe('document-generation');
      expect(health.isHealthy).toBe(true);
    });

    it('should handle multiple concurrent jobs', async () => {
      const jobPromises = [];

      // Create multiple jobs concurrently
      for (let i = 0; i < 5; i++) {
        jobPromises.push(
          jobManager.addDocumentGenerationJob({
            type: 'PRD',
            notes: `Test notes ${i}`,
            userId: `user-${i}`,
            organizationId: 'org-123',
          })
        );
      }

      const jobIds = await Promise.all(jobPromises);

      expect(jobIds).toHaveLength(5);
      jobIds.forEach(jobId => {
        expect(typeof jobId).toBe('string');
      });

      // Check system health with multiple jobs
      const systemHealth = await jobManager.getSystemHealth();
      expect(systemHealth.isHealthy).toBe(true);
      expect(systemHealth.redis).toBe(true);
    });

    it('should handle job failures and retries', async () => {
      const jobId = await jobManager.addExportJob({
        format: 'pdf',
        resourceType: 'document',
        resourceId: 'non-existent-doc',
        userId: 'user-123',
        organizationId: 'org-123',
      });

      // Simulate job failure by trying to retry
      await expect(jobManager.retryJob(jobId)).resolves.not.toThrow();

      // Verify job can be removed
      await expect(jobManager.removeJob(jobId)).resolves.not.toThrow();
    });
  });

  describe('Idempotency Integration', () => {
    it('should prevent duplicate job creation with same request ID', async () => {
      const requestId = 'unique-request-123';

      // Create first job
      const jobId1 = await jobManager.addFlowGenerationJob({
        source: 'notes',
        input: 'Test flow input',
        userId: 'user-123',
        organizationId: 'org-123',
      }, requestId);

      // Try to create same job again
      const jobId2 = await jobManager.addFlowGenerationJob({
        source: 'notes',
        input: 'Test flow input',
        userId: 'user-123',
        organizationId: 'org-123',
      }, requestId);

      // Should return the same job ID (idempotent)
      expect(jobId1).toBe(jobId2);
    });

    it('should cache and return idempotent responses', async () => {
      const idempotencyKey = 'test-cache-key';
      
      // Cache a response
      await mockRedis.setex(
        `test:idempotency:${idempotencyKey}`,
        3600,
        JSON.stringify({
          statusCode: 202,
          body: { jobId: 'cached-job-123', status: 'queued' },
          timestamp: new Date().toISOString(),
        })
      );

      // Get cached response
      const cachedResponse = await idempotencyMiddleware.getCachedResponse(idempotencyKey);
      
      expect(cachedResponse).toBeTruthy();
      expect(cachedResponse.statusCode).toBe(202);
      expect(cachedResponse.body.jobId).toBe('cached-job-123');
    });
  });

  describe('Health Check Integration', () => {
    it('should provide comprehensive system health status', async () => {
      // Create some jobs to populate queues
      await jobManager.addDocumentGenerationJob({
        type: 'BRD',
        notes: 'Health check test',
        userId: 'user-123',
        organizationId: 'org-123',
      });

      await jobManager.addImportJob({
        format: 'csv',
        sourceType: 'csv',
        fileData: Buffer.from('test,data').toString('base64'),
        userId: 'user-123',
        organizationId: 'org-123',
      });

      // Get system health
      const systemHealth = await jobManager.getSystemHealth();

      expect(systemHealth).toEqual({
        isHealthy: true,
        queues: expect.objectContaining({
          'document-generation': expect.objectContaining({
            name: 'document-generation',
            isHealthy: true,
          }),
          'import': expect.objectContaining({
            name: 'import',
            isHealthy: true,
          }),
        }),
        redis: true,
        timestamp: expect.any(String),
      });
    });

    it('should detect unhealthy system when Redis is down', async () => {
      // Mock Redis failure
      mockRedis.ping = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      const systemHealth = await jobManager.getSystemHealth();

      expect(systemHealth.isHealthy).toBe(false);
      expect(systemHealth.redis).toBe(false);
    });

    it('should provide detailed health check endpoints', async () => {
      const mockReq = {} as any;
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;

      // Test liveness probe
      const livenessHandler = healthCheckMiddleware.liveness();
      livenessHandler(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'healthy',
          service: 'autobotz-pm-api',
          uptime: expect.any(Number),
        })
      );

      // Reset mocks
      jest.clearAllMocks();

      // Test readiness probe
      const readinessHandler = healthCheckMiddleware.readiness();
      await readinessHandler(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'healthy',
          checks: expect.objectContaining({
            redis: expect.objectContaining({
              status: 'pass',
            }),
            jobQueue: expect.objectContaining({
              status: 'pass',
            }),
          }),
        })
      );
    });
  });

  describe('Queue Metrics and Monitoring', () => {
    it('should provide accurate queue metrics', async () => {
      // Create some jobs
      await jobManager.addDocumentGenerationJob({
        type: 'BRD',
        notes: 'Metrics test 1',
        userId: 'user-123',
        organizationId: 'org-123',
      });

      await jobManager.addDocumentGenerationJob({
        type: 'PDD',
        notes: 'Metrics test 2',
        userId: 'user-123',
        organizationId: 'org-123',
      });

      const metrics = await jobManager.getQueueMetrics('document-generation');

      expect(metrics).toEqual({
        totalJobs: expect.any(Number),
        completedJobs: expect.any(Number),
        failedJobs: expect.any(Number),
        averageProcessingTime: expect.any(Number),
        throughput: expect.any(Number),
        errorRate: expect.any(Number),
      });

      expect(metrics.totalJobs).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeLessThanOrEqual(1);
    });

    it('should track queue health over time', async () => {
      const queueNames = ['document-generation', 'flow-generation', 'export', 'import', 'ai-processing'];

      for (const queueName of queueNames) {
        const health = await jobManager.getQueueHealth(queueName);
        
        expect(health).toEqual({
          name: queueName,
          waiting: expect.any(Number),
          active: expect.any(Number),
          completed: expect.any(Number),
          failed: expect.any(Number),
          delayed: expect.any(Number),
          paused: expect.any(Number),
          isHealthy: expect.any(Boolean),
          lastProcessed: expect.any(Date),
        });
      }
    });
  });

  describe('Graceful Shutdown', () => {
    it('should handle graceful shutdown process', async () => {
      // Create some jobs
      const jobId = await jobManager.addAIProcessingJob({
        operation: 'document_generation',
        input: { notes: 'Shutdown test' },
        config: {
          provider: 'openai',
          model: 'gpt-4',
        },
        userId: 'user-123',
        organizationId: 'org-123',
      });

      expect(jobId).toBeDefined();

      // Test that system health is still good before shutdown
      const healthBefore = await jobManager.getSystemHealth();
      expect(healthBefore.isHealthy).toBe(true);

      // Note: Actual graceful shutdown testing would require more complex setup
      // with real processes and signal handling, which is beyond the scope of unit tests
    });
  });

  describe('Error Recovery', () => {
    it('should recover from Redis connection failures', async () => {
      // Simulate Redis failure
      mockRedis.ping = jest.fn().mockRejectedValue(new Error('Connection lost'));

      const healthCheck = await idempotencyMiddleware.healthCheck();
      expect(healthCheck).toBe(false);

      // Simulate Redis recovery
      mockRedis.ping = jest.fn().mockResolvedValue('PONG');

      const healthCheckAfterRecovery = await idempotencyMiddleware.healthCheck();
      expect(healthCheckAfterRecovery).toBe(true);
    });

    it('should handle job processing errors gracefully', async () => {
      // Create a job that might fail
      const jobId = await jobManager.addImportJob({
        format: 'json',
        sourceType: 'jira',
        fileData: 'invalid-base64-data', // This should cause parsing to fail
        userId: 'user-123',
        organizationId: 'org-123',
      });

      expect(jobId).toBeDefined();

      // System should still be healthy even with failed jobs
      const systemHealth = await jobManager.getSystemHealth();
      expect(systemHealth.redis).toBe(true);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle high job throughput', async () => {
      const startTime = Date.now();
      const jobPromises = [];

      // Create 20 jobs rapidly
      for (let i = 0; i < 20; i++) {
        jobPromises.push(
          jobManager.addExportJob({
            format: 'csv',
            resourceType: 'tasks',
            resourceId: `task-batch-${i}`,
            userId: 'user-123',
            organizationId: 'org-123',
          })
        );
      }

      const jobIds = await Promise.all(jobPromises);
      const endTime = Date.now();

      expect(jobIds).toHaveLength(20);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds

      // System should remain healthy
      const systemHealth = await jobManager.getSystemHealth();
      expect(systemHealth.isHealthy).toBe(true);
    });

    it('should maintain performance with queue metrics calculation', async () => {
      // Create jobs across different queues
      const jobTypes = [
        () => jobManager.addDocumentGenerationJob({
          type: 'BRD',
          notes: 'Performance test',
          userId: 'user-123',
          organizationId: 'org-123',
        }),
        () => jobManager.addFlowGenerationJob({
          source: 'notes',
          input: 'Performance test flow',
          userId: 'user-123',
          organizationId: 'org-123',
        }),
        () => jobManager.addExportJob({
          format: 'pdf',
          resourceType: 'document',
          resourceId: 'doc-123',
          userId: 'user-123',
          organizationId: 'org-123',
        }),
      ];

      // Create multiple jobs of each type
      const allJobPromises = [];
      for (let i = 0; i < 3; i++) {
        for (const jobType of jobTypes) {
          allJobPromises.push(jobType());
        }
      }

      await Promise.all(allJobPromises);

      // Calculate metrics for all queues
      const startTime = Date.now();
      const metricsPromises = [
        jobManager.getQueueMetrics('document-generation'),
        jobManager.getQueueMetrics('flow-generation'),
        jobManager.getQueueMetrics('export'),
      ];

      const metrics = await Promise.all(metricsPromises);
      const endTime = Date.now();

      expect(metrics).toHaveLength(3);
      expect(endTime - startTime).toBeLessThan(1000); // Metrics calculation should be fast

      metrics.forEach(metric => {
        expect(metric.totalJobs).toBeGreaterThanOrEqual(0);
        expect(metric.throughput).toBeGreaterThanOrEqual(0);
      });
    });
  });
});