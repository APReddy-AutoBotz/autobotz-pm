// Performance Optimization Tests
// Tests for caching, parallel processing, and performance monitoring

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PerformanceOptimizationService } from '../performance-optimization-service.js';
import { PerformanceMonitoringService } from '../performance-monitoring-service.js';
import { redis } from '../../../../packages/db/src/redis.js';

// Mock Redis
vi.mock('../../../../packages/db/src/redis.js', () => ({
  redis: {
    get: vi.fn(),
    setex: vi.fn(),
    del: vi.fn(),
    sadd: vi.fn(),
    smembers: vi.fn(),
    expire: vi.fn(),
    keys: vi.fn()
  }
}));

describe('PerformanceOptimizationService', () => {
  let service: PerformanceOptimizationService;

  beforeEach(() => {
    service = new PerformanceOptimizationService();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await service.reset();
  });

  describe('Caching', () => {
    it('should cache operation results', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      
      // First call - cache miss
      const result1 = await service.withCache('test-key', operation);
      
      expect(result1.cached).toBe(false);
      expect(result1.data).toEqual({ data: 'test' });
      expect(operation).toHaveBeenCalledTimes(1);
      expect(redis.setex).toHaveBeenCalled();
    });

    it('should return cached results on subsequent calls', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      const cachedData = JSON.stringify({ data: 'cached' });
      
      (redis.get as any).mockResolvedValue(cachedData);
      
      const result = await service.withCache('test-key', operation);
      
      expect(result.cached).toBe(true);
      expect(result.data).toEqual({ data: 'cached' });
      expect(operation).not.toHaveBeenCalled();
    });

    it('should support cache invalidation by key', async () => {
      await service.invalidateCache('test-key');
      
      expect(redis.del).toHaveBeenCalledWith('mdg:cache:test-key');
    });

    it('should support cache invalidation by tag', async () => {
      (redis.smembers as any).mockResolvedValue(['key1', 'key2']);
      
      await service.invalidateCache('test-tag', true);
      
      expect(redis.smembers).toHaveBeenCalledWith('mdg:cache:tag:test-tag');
      expect(redis.del).toHaveBeenCalledWith('key1', 'key2', 'mdg:cache:tag:test-tag');
    });

    it('should support custom TTL', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      
      await service.withCache('test-key', operation, { ttl: 7200 });
      
      expect(redis.setex).toHaveBeenCalledWith(
        'mdg:cache:test-key',
        7200,
        expect.any(String)
      );
    });

    it('should support force refresh', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'fresh' });
      (redis.get as any).mockResolvedValue(JSON.stringify({ data: 'cached' }));
      
      const result = await service.withCache('test-key', operation, { forceRefresh: true });
      
      expect(result.cached).toBe(false);
      expect(result.data).toEqual({ data: 'fresh' });
      expect(operation).toHaveBeenCalled();
    });
  });

  describe('Parallel Processing', () => {
    it('should process items in parallel', async () => {
      const items = [1, 2, 3, 4, 5];
      const processor = vi.fn().mockImplementation(async (item: number) => item * 2);
      
      const result = await service.executeParallel(items, processor, {
        maxConcurrency: 2
      });
      
      expect(result.data).toEqual([2, 4, 6, 8, 10]);
      expect(result.optimizations).toContain('parallel-2x');
      expect(processor).toHaveBeenCalledTimes(5);
    });

    it('should handle progress callbacks', async () => {
      const items = [1, 2, 3];
      const processor = vi.fn().mockImplementation(async (item: number) => item * 2);
      const onProgress = vi.fn();
      
      await service.executeParallel(items, processor, {
        maxConcurrency: 1,
        onProgress
      });
      
      expect(onProgress).toHaveBeenCalledTimes(3);
      expect(onProgress).toHaveBeenCalledWith(1, 3);
      expect(onProgress).toHaveBeenCalledWith(2, 3);
      expect(onProgress).toHaveBeenCalledWith(3, 3);
    });

    it('should process in batches', async () => {
      const items = Array.from({ length: 25 }, (_, i) => i);
      const processor = vi.fn().mockImplementation(async (item: number) => item);
      
      const result = await service.executeParallel(items, processor, {
        maxConcurrency: 5,
        batchSize: 10
      });
      
      expect(result.data).toHaveLength(25);
      expect(processor).toHaveBeenCalledTimes(25);
    });

    it('should handle errors in parallel processing', async () => {
      const items = [1, 2, 3];
      const processor = vi.fn().mockImplementation(async (item: number) => {
        if (item === 2) throw new Error('Processing error');
        return item * 2;
      });
      
      await expect(
        service.executeParallel(items, processor)
      ).rejects.toThrow('Processing error');
    });
  });

  describe('Batch Processing with Deduplication', () => {
    it('should deduplicate items before processing', async () => {
      const items = [
        { id: 1, value: 'a' },
        { id: 2, value: 'b' },
        { id: 1, value: 'a' }, // Duplicate
        { id: 3, value: 'c' }
      ];
      
      const processor = vi.fn().mockImplementation(async (batch: any[]) => 
        batch.map(item => ({ ...item, processed: true }))
      );
      
      const result = await service.batchProcess(items, processor, {
        deduplicateBy: (item) => item.id.toString(),
        maxBatchSize: 10
      });
      
      expect(result.data).toHaveLength(4);
      expect(result.optimizations).toContain('deduplicated-1');
      expect(processor).toHaveBeenCalledTimes(1);
      expect(processor).toHaveBeenCalledWith(expect.arrayContaining([
        expect.objectContaining({ id: 1 }),
        expect.objectContaining({ id: 2 }),
        expect.objectContaining({ id: 3 })
      ]));
    });

    it('should process in batches', async () => {
      const items = Array.from({ length: 25 }, (_, i) => ({ id: i }));
      const processor = vi.fn().mockImplementation(async (batch: any[]) => 
        batch.map(item => ({ ...item, processed: true }))
      );
      
      const result = await service.batchProcess(items, processor, {
        maxBatchSize: 10
      });
      
      expect(result.data).toHaveLength(25);
      expect(processor).toHaveBeenCalledTimes(3); // 10 + 10 + 5
    });
  });

  describe('AI Processing Optimization', () => {
    it('should optimize AI processing with caching', async () => {
      const processor = vi.fn().mockResolvedValue({ requirements: ['req1', 'req2'] });
      (redis.get as any).mockResolvedValue(null);
      
      const result = await service.optimizeAIProcessing(
        'EXTRACT',
        { content: 'test' },
        processor,
        { cacheKey: 'ai-extract-test', cacheTTL: 3600 }
      );
      
      expect(result.data).toEqual({ requirements: ['req1', 'req2'] });
      expect(result.optimizations).toContain('cache-stored');
      expect(processor).toHaveBeenCalled();
    });

    it('should return cached AI results', async () => {
      const processor = vi.fn().mockResolvedValue({ requirements: ['req1', 'req2'] });
      const cachedData = JSON.stringify({ requirements: ['cached1', 'cached2'] });
      (redis.get as any).mockResolvedValue(cachedData);
      
      const result = await service.optimizeAIProcessing(
        'EXTRACT',
        { content: 'test' },
        processor,
        { cacheKey: 'ai-extract-test' }
      );
      
      expect(result.data).toEqual({ requirements: ['cached1', 'cached2'] });
      expect(result.cached).toBe(true);
      expect(processor).not.toHaveBeenCalled();
    });
  });

  describe('Performance Metrics', () => {
    it('should record performance metrics', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      
      await service.withCache('test-key', operation);
      
      const metrics = service.getMetrics();
      expect(metrics).toHaveLength(1);
      expect(metrics[0]).toMatchObject({
        operationName: 'test-key',
        cacheHit: false,
        parallelized: false
      });
    });

    it('should calculate cache statistics', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      
      // Cache miss
      await service.withCache('test-key', operation);
      
      // Cache hit
      (redis.get as any).mockResolvedValue(JSON.stringify({ data: 'cached' }));
      await service.withCache('test-key', operation);
      
      const stats = service.getCacheStatistics();
      expect(stats.hitRate).toBeGreaterThan(0);
      expect(stats.operations).toHaveLength(1);
      expect(stats.operations[0].operation).toBe('test-key');
    });

    it('should generate performance summary', async () => {
      const operation = vi.fn().mockResolvedValue({ data: 'test' });
      
      await service.withCache('op1', operation);
      await service.withCache('op2', operation);
      
      const summary = service.getPerformanceSummary();
      expect(summary.totalOperations).toBe(2);
      expect(summary.averageDuration).toBeGreaterThan(0);
      expect(summary.operationBreakdown).toHaveProperty('op1');
      expect(summary.operationBreakdown).toHaveProperty('op2');
    });
  });

  describe('Cache Warmup', () => {
    it('should warm up cache with multiple operations', async () => {
      const operations = [
        {
          key: 'warmup1',
          operation: async () => ({ data: 'test1' }),
          ttl: 3600
        },
        {
          key: 'warmup2',
          operation: async () => ({ data: 'test2' }),
          ttl: 3600
        }
      ];
      
      await service.warmupCache(operations);
      
      expect(redis.setex).toHaveBeenCalledTimes(2);
    });
  });
});

describe('PerformanceMonitoringService', () => {
  let monitor: PerformanceMonitoringService;

  beforeEach(() => {
    monitor = new PerformanceMonitoringService();
  });

  afterEach(() => {
    monitor.stopMonitoring();
  });

  describe('Job Completion Tracking', () => {
    it('should record job completion times', () => {
      monitor.recordJobCompletion('job1', 120, true);
      monitor.recordJobCompletion('job2', 150, true);
      
      const stats = monitor.getStatistics();
      expect(stats.averageProcessingTime).toBeGreaterThan(0);
    });

    it('should emit event when target is exceeded', (done) => {
      monitor.on('targetExceeded', (data) => {
        expect(data.jobId).toBe('job1');
        expect(data.processingTime).toBe(200);
        expect(data.target).toBe(180);
        done();
      });
      
      monitor.recordJobCompletion('job1', 200, true);
    });

    it('should calculate target achievement rate', () => {
      monitor.recordJobCompletion('job1', 120, true); // Under target
      monitor.recordJobCompletion('job2', 200, true); // Over target
      monitor.recordJobCompletion('job3', 150, true); // Under target
      
      const rate = monitor.getTargetAchievementRate();
      expect(rate).toBeCloseTo(0.667, 2);
    });
  });

  describe('System Metrics', () => {
    it('should get current system metrics', () => {
      monitor.recordJobCompletion('job1', 120, true);
      monitor.recordJobCompletion('job2', 150, true);
      
      const metrics = monitor.getCurrentMetrics();
      expect(metrics).toHaveProperty('timestamp');
      expect(metrics).toHaveProperty('processingTime');
      expect(metrics).toHaveProperty('throughput');
      expect(metrics).toHaveProperty('resourceUtilization');
    });

    it('should calculate processing time percentiles', () => {
      const times = [100, 120, 150, 180, 200];
      times.forEach((time, i) => {
        monitor.recordJobCompletion(`job${i}`, time, true);
      });
      
      const metrics = monitor.getCurrentMetrics();
      expect(metrics.processingTime.p50).toBeGreaterThan(0);
      expect(metrics.processingTime.p95).toBeGreaterThan(metrics.processingTime.p50);
      expect(metrics.processingTime.p99).toBeGreaterThan(metrics.processingTime.p95);
    });
  });

  describe('Performance Reports', () => {
    it('should generate performance report', () => {
      const startDate = new Date(Date.now() - 3600000);
      const endDate = new Date();
      
      monitor.recordJobCompletion('job1', 120, true);
      monitor.recordJobCompletion('job2', 150, true);
      monitor.recordJobCompletion('job3', 200, false);
      
      const report = monitor.generateReport(startDate, endDate);
      
      expect(report.period.start).toEqual(startDate);
      expect(report.period.end).toEqual(endDate);
      expect(report.summary.totalJobs).toBeGreaterThan(0);
      expect(report.recommendations).toBeInstanceOf(Array);
    });

    it('should include recommendations in report', () => {
      const startDate = new Date(Date.now() - 3600000);
      const endDate = new Date();
      
      // Record jobs that exceed target
      for (let i = 0; i < 10; i++) {
        monitor.recordJobCompletion(`job${i}`, 250, true);
      }
      
      const report = monitor.generateReport(startDate, endDate);
      
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations.some(r => 
        r.includes('3-minute target')
      )).toBe(true);
    });
  });

  describe('Performance Alerts', () => {
    it('should track active alerts', () => {
      const alerts = monitor.getActiveAlerts();
      expect(alerts).toBeInstanceOf(Array);
    });

    it('should resolve alerts', () => {
      // This would require triggering an alert first
      // For now, just test the resolve functionality
      const resolved = monitor.resolveAlert('non-existent');
      expect(resolved).toBe(false);
    });
  });

  describe('Statistics', () => {
    it('should provide comprehensive statistics', () => {
      monitor.recordJobCompletion('job1', 120, true);
      monitor.recordJobCompletion('job2', 150, true);
      
      const stats = monitor.getStatistics();
      
      expect(stats).toHaveProperty('currentMetrics');
      expect(stats).toHaveProperty('targetAchievementRate');
      expect(stats).toHaveProperty('activeAlerts');
      expect(stats).toHaveProperty('averageProcessingTime');
      expect(stats).toHaveProperty('p95ProcessingTime');
    });
  });
});
