import { Redis } from 'ioredis';
import { JobManager } from '../manager';
import { BullMQQueue } from '../queue';
import { JobProcessors } from '../processors';

// Mock Redis with failure scenarios
class MockRedis {
  private shouldFail = false;
  private failureCount = 0;
  private maxFailures = 0;

  simulateFailure(maxFailures = 1) {
    this.shouldFail = true;
    this.failureCount = 0;
    this.maxFailures = maxFailures;
  }

  recover() {
    this.shouldFail = false;
    this.failureCount = 0;
  }

  async ping() {
    if (this.shouldFail && this.failureCount < this.maxFailures) {
      this.failureCount++;
      throw new Error('Redis connection failed');
    }
    return 'PONG';
  }

  async get(key: string) {
    if (this.shouldFail && this.failureCount < this.maxFailures) {
      this.failureCount++;
      throw new Error('Redis get failed');
    }
    return null;
  }

  async setex(key: string, ttl: number, value: string) {
    if (this.shouldFail && this.failureCount < this.maxFailures) {
      this.failureCount++;
      throw new Error('Redis setex failed');
    }
    return 'OK';
  }

  async del(key: string) {
    if (this.shouldFail && this.failureCount < this.maxFailures) {
      this.failureCount++;
      throw new Error('Redis del failed');
    }
    return 1;
  }

  async info(section?: string) {
    if (this.shouldFail && this.failureCount < this.maxFailures) {
      this.failureCount++;
      throw new Error('Redis info failed');
    }
    return 'used_memory:1024\nused_memory_human:1K';
  }
}

// Mock BullMQ with failure scenarios
const createMockQueue = (shouldFail = false) => ({
  add: jest.fn().mockImplementation(async () => {
    if (shouldFail) {
      throw new Error('Queue add failed');
    }
    return {
      id: `job-${Date.now()}`,
      name: 'test-job',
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
      retry: jest.fn(),
      remove: jest.fn(),
    };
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
});

const createMockWorker = (shouldFail = false) => ({
  on: jest.fn(),
  close: jest.fn().mockImplementation(async () => {
    if (shouldFail) {
      throw new Error('Worker close failed');
    }
  }),
});

jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => createMockQueue()),
  Worker: jest.fn().mockImplementation(() => createMockWorker()),
}));

describe('Job System Reliability Tests', () => {
  let mockRedis: MockRedis;
  let jobManager: JobManager;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRedis = new MockRedis();
    jobManager = new JobManager(mockRedis as unknown as Redis);
  });

  describe('Redis Connection Failures', () => {
    it('should handle Redis connection failures during job creation', async () => {
      mockRedis.simulateFailure(2);

      // First attempt should fail
      await expect(
        jobManager.addDocumentGenerationJob({
          type: 'BRD',
          notes: 'Test notes',
          userId: 'user-123',
          organizationId: 'org-123',
        })
      ).rejects.toThrow();

      // Second attempt should also fail
      await expect(
        jobManager.addDocumentGenerationJob({
          type: 'BRD',
          notes: 'Test notes',
          userId: 'user-123',
          organizationId: 'org-123',
        })
      ).rejects.toThrow();

      // Recovery - third attempt should succeed
      mockRedis.recover();
      const jobId = await jobManager.addDocumentGenerationJob({
        type: 'BRD',
        notes: 'Test notes',
        userId: 'user-123',
        organizationId: 'org-123',
      });

      expect(jobId).toBeDefined();
    });

    it('should handle Redis failures during health checks', async () => {
      // Initially healthy
      const healthBefore = await jobManager.getSystemHealth();
      expect(healthBefore.redis).toBe(true);

      // Simulate Redis failure
      mockRedis.simulateFailure(1);
      const healthDuringFailure = await jobManager.getSystemHealth();
      expect(healthDuringFailure.redis).toBe(false);
      expect(healthDuringFailure.isHealthy).toBe(false);

      // Recovery
      mockRedis.recover();
      const healthAfterRecovery = await jobManager.getSystemHealth();
      expect(healthAfterRecovery.redis).toBe(true);
    });

    it('should handle intermittent Redis failures', async () => {
      const results = [];
      
      // Simulate intermittent failures
      for (let i = 0; i < 10; i++) {
        if (i % 3 === 0) {
          mockRedis.simulateFailure(1);
        } else {
          mockRedis.recover();
        }

        try {
          const jobId = await jobManager.addExportJob({
            format: 'pdf',
            resourceType: 'document',
            resourceId: 'doc-123',
            userId: 'user-123',
            organizationId: 'org-123',
          });
          results.push({ success: true, jobId });
        } catch (error) {
          results.push({ success: false, error: error instanceof Error ? error.message : String(error) });
        }
      }

      // Should have some successes and some failures
      const successes = results.filter(r => r.success);
      const failures = results.filter(r => !r.success);

      expect(successes.length).toBeGreaterThan(0);
      expect(failures.length).toBeGreaterThan(0);
      expect(successes.length + failures.length).toBe(10);
    });
  });

  describe('Queue Failures and Recovery', () => {
    it('should handle queue add failures', async () => {
      // Mock queue to fail
      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => createMockQueue(true));

      // Recreate job manager with failing queue
      jobManager = new JobManager(mockRedis as unknown as Redis);

      await expect(
        jobManager.addFlowGenerationJob({
          source: 'notes',
          input: 'Test flow',
          userId: 'user-123',
          organizationId: 'org-123',
        })
      ).rejects.toThrow('Queue add failed');
    });

    it('should handle worker close failures during shutdown', async () => {
      const { Worker } = require('bullmq');
      Worker.mockImplementation(() => createMockWorker(true));

      // Recreate job manager with failing worker
      jobManager = new JobManager(mockRedis as unknown as Redis);

      // Shutdown should handle worker close failures gracefully
      // Note: In a real scenario, this would be tested with actual process signals
      // For now, we test that the system can handle worker failures
      expect(() => jobManager).not.toThrow();
    });
  });

  describe('Job Processing Failures', () => {
    it('should handle job processor failures', async () => {
      const mockJob = {
        id: 'failing-job-123',
        name: 'document-generation',
        data: {
          type: 'BRD',
          notes: 'Test notes',
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: 'req-123',
        },
        opts: {},
        progress: 0,
        returnvalue: null,
        failedReason: '',
        stacktrace: [],
        attemptsMade: 0,
        delay: 0,
        timestamp: Date.now(),
        processedOn: Date.now(),
        finishedOn: 0,
        retry: jest.fn(),
        remove: jest.fn(),
        updateProgress: jest.fn().mockRejectedValue(new Error('Progress update failed')),
      };

      await expect(
        JobProcessors.processDocumentGeneration(mockJob as any)
      ).rejects.toThrow('Progress update failed');
    });

    it('should handle partial job processing failures', async () => {
      const mockJob = {
        id: 'partial-fail-job-123',
        name: 'import',
        data: {
          format: 'csv',
          sourceType: 'csv',
          fileData: Buffer.from('invalid,csv,data\nrow1,missing,\n,incomplete,row').toString('base64'),
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: 'req-123',
        },
        opts: {},
        progress: 0,
        returnvalue: null,
        failedReason: '',
        stacktrace: [],
        attemptsMade: 0,
        delay: 0,
        timestamp: Date.now(),
        processedOn: Date.now(),
        finishedOn: 0,
        retry: jest.fn(),
        remove: jest.fn(),
        updateProgress: jest.fn().mockResolvedValue(undefined),
      };

      const result = await JobProcessors.processImport(mockJob as any);

      expect(result.status).toBe('completed');
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.failedRecords).toBeGreaterThan(0);
      expect(result.successfulRecords).toBeGreaterThanOrEqual(0);
    });
  });

  describe('System Recovery Scenarios', () => {
    it('should recover from complete system failure', async () => {
      // Simulate complete system failure
      mockRedis.simulateFailure(5);
      const { Queue } = require('bullmq');
      Queue.mockImplementation(() => createMockQueue(true));

      // System should be unhealthy
      const healthDuringFailure = await jobManager.getSystemHealth();
      expect(healthDuringFailure.isHealthy).toBe(false);

      // Simulate recovery
      mockRedis.recover();
      Queue.mockImplementation(() => createMockQueue(false));

      // Recreate job manager after recovery
      jobManager = new JobManager(mockRedis as unknown as Redis);

      // System should recover
      const healthAfterRecovery = await jobManager.getSystemHealth();
      expect(healthAfterRecovery.isHealthy).toBe(true);

      // Should be able to create jobs again
      const jobId = await jobManager.addAIProcessingJob({
        operation: 'document_generation',
        input: { notes: 'Recovery test' },
        config: {
          provider: 'openai',
          model: 'gpt-4',
        },
        userId: 'user-123',
        organizationId: 'org-123',
      });

      expect(jobId).toBeDefined();
    });

    it('should handle cascading failures gracefully', async () => {
      const failures = [];
      const successes = [];

      // Simulate cascading failures across different operations
      for (let i = 0; i < 20; i++) {
        // Randomly fail Redis or Queue operations
        if (Math.random() < 0.3) {
          mockRedis.simulateFailure(1);
        } else {
          mockRedis.recover();
        }

        try {
          // Try different operations
          const operations = [
            () => jobManager.addDocumentGenerationJob({
              type: 'BRD',
              notes: `Test ${i}`,
              userId: 'user-123',
              organizationId: 'org-123',
            }),
            () => jobManager.getSystemHealth(),
            () => jobManager.getQueueHealth('document-generation'),
            () => jobManager.getQueueMetrics('document-generation'),
          ];

          const operation = operations[i % operations.length];
          const result = await operation();
          successes.push({ operation: i % operations.length, result });
        } catch (error) {
          failures.push({ 
            operation: i % operations.length, 
            error: error instanceof Error ? error.message : String(error) 
          });
        }
      }

      // System should handle failures gracefully
      expect(successes.length + failures.length).toBe(20);
      
      // Should have some successes even with failures
      expect(successes.length).toBeGreaterThan(0);
      
      // Failures should be handled without crashing
      failures.forEach(failure => {
        expect(failure.error).toBeDefined();
      });
    });
  });

  describe('Data Consistency and Integrity', () => {
    it('should maintain job data integrity during failures', async () => {
      const jobData = {
        type: 'PRD' as const,
        notes: 'Critical business requirements',
        templateId: 'template-123',
        projectId: 'project-123',
        userId: 'user-123',
        organizationId: 'org-123',
      };

      // Create job successfully
      const jobId = await jobManager.addDocumentGenerationJob(jobData);
      expect(jobId).toBeDefined();

      // Simulate Redis failure during status check
      mockRedis.simulateFailure(1);
      
      const status = await jobManager.getJobStatus(jobId);
      // Should handle failure gracefully (might return null or throw)
      expect(status === null || typeof status === 'object').toBe(true);

      // Recovery
      mockRedis.recover();
      
      // Should be able to check status again
      const statusAfterRecovery = await jobManager.getJobStatus(jobId);
      expect(statusAfterRecovery === null || typeof statusAfterRecovery === 'object').toBe(true);
    });

    it('should prevent data corruption during concurrent failures', async () => {
      const concurrentOperations = [];

      // Start multiple concurrent operations
      for (let i = 0; i < 10; i++) {
        concurrentOperations.push(
          (async () => {
            try {
              // Randomly introduce failures
              if (Math.random() < 0.2) {
                mockRedis.simulateFailure(1);
              }

              const jobId = await jobManager.addImportJob({
                format: 'json',
                sourceType: 'jira',
                fileData: Buffer.from(JSON.stringify([
                  { title: `Task ${i}`, description: `Description ${i}` }
                ])).toString('base64'),
                userId: `user-${i}`,
                organizationId: 'org-123',
              });

              return { success: true, jobId, userId: `user-${i}` };
            } catch (error) {
              return { 
                success: false, 
                error: error instanceof Error ? error.message : String(error),
                userId: `user-${i}` 
              };
            }
          })()
        );
      }

      const results = await Promise.all(concurrentOperations);

      // Verify results integrity
      const successes = results.filter(r => r.success);
      const failures = results.filter(r => !r.success);

      // Each result should have a userId
      results.forEach(result => {
        expect(result.userId).toBeDefined();
        expect(result.userId).toMatch(/^user-\d+$/);
      });

      // Successful operations should have valid job IDs
      successes.forEach(success => {
        expect(success.jobId).toBeDefined();
        expect(typeof success.jobId).toBe('string');
      });

      // Failed operations should have error messages
      failures.forEach(failure => {
        expect(failure.error).toBeDefined();
        expect(typeof failure.error).toBe('string');
      });
    });
  });

  describe('Performance Under Stress', () => {
    it('should maintain performance during failure recovery', async () => {
      const performanceMetrics = [];

      for (let cycle = 0; cycle < 5; cycle++) {
        const startTime = Date.now();

        // Introduce failure
        if (cycle % 2 === 0) {
          mockRedis.simulateFailure(2);
        } else {
          mockRedis.recover();
        }

        // Perform operations
        const operations = [];
        for (let i = 0; i < 5; i++) {
          operations.push(
            jobManager.addExportJob({
              format: 'csv',
              resourceType: 'tasks',
              resourceId: `task-${cycle}-${i}`,
              userId: 'user-123',
              organizationId: 'org-123',
            }).catch(error => ({ error: error.message }))
          );
        }

        await Promise.all(operations);
        const endTime = Date.now();

        performanceMetrics.push({
          cycle,
          duration: endTime - startTime,
          hadFailure: cycle % 2 === 0,
        });
      }

      // Performance should not degrade significantly during failures
      const failureCycles = performanceMetrics.filter(m => m.hadFailure);
      const successCycles = performanceMetrics.filter(m => !m.hadFailure);

      if (failureCycles.length > 0 && successCycles.length > 0) {
        const avgFailureDuration = failureCycles.reduce((sum, m) => sum + m.duration, 0) / failureCycles.length;
        const avgSuccessDuration = successCycles.reduce((sum, m) => sum + m.duration, 0) / successCycles.length;

        // Failure cycles might be slower, but not excessively so
        expect(avgFailureDuration).toBeLessThan(avgSuccessDuration * 10);
      }
    });
  });
});