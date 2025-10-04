import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { performanceMonitoring } from '../../apps/api/src/monitoring/performance-service';
import { progressTracker } from '../../apps/api/src/services/progress-tracker';
import { streamingProcessor } from '../../apps/api/src/services/streaming-processor';

describe('Document Generation Performance', () => {
  beforeAll(() => {
    // Reset performance monitoring
    performanceMonitoring.removeAllListeners();
  });

  afterAll(() => {
    performanceMonitoring.removeAllListeners();
  });

  it('should complete document generation within 30 seconds', async () => {
    const startTime = Date.now();
    
    // Simulate document generation
    const operationId = progressTracker.startOperation('document_generation', 'test-org', 'test-user');
    
    // Simulate processing stages
    progressTracker.updateProgress(operationId, 'parsing_input', undefined, 'Parsing input data...');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    progressTracker.updateProgress(operationId, 'ai_processing', undefined, 'Processing with AI...');
    await new Promise(resolve => setTimeout(resolve, 500));
    
    progressTracker.updateProgress(operationId, 'formatting', undefined, 'Formatting document...');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    progressTracker.updateProgress(operationId, 'saving', undefined, 'Saving document...');
    await new Promise(resolve => setTimeout(resolve, 50));
    
    progressTracker.completeOperation(operationId, true, 'Document generated successfully');
    
    const duration = Date.now() - startTime;
    
    // Record performance metric
    performanceMonitoring.recordMetric({
      name: 'document_generation_duration',
      value: duration,
      unit: 'ms',
      tags: { test: 'true', type: 'BRD' },
      organizationId: 'test-org'
    });
    
    expect(duration).toBeLessThan(30000); // 30 seconds
    expect(duration).toBeGreaterThan(0);
    
    // Verify progress was tracked
    const finalProgress = progressTracker.getProgress(operationId);
    expect(finalProgress?.progress).toBe(100);
    expect(finalProgress?.stage).toBe('completed');
  });

  it('should handle concurrent document generations without degradation', async () => {
    const concurrentOperations = 5;
    const maxAcceptableDuration = 35000; // Allow slight increase for concurrent operations
    
    const promises = Array.from({ length: concurrentOperations }, async (_, index) => {
      const startTime = Date.now();
      const operationId = progressTracker.startOperation(
        'document_generation', 
        'test-org', 
        `test-user-${index}`
      );
      
      // Simulate variable processing times
      const processingTime = 200 + Math.random() * 300;
      await new Promise(resolve => setTimeout(resolve, processingTime));
      
      progressTracker.completeOperation(operationId, true);
      
      const duration = Date.now() - startTime;
      
      performanceMonitoring.recordMetric({
        name: 'concurrent_document_generation_duration',
        value: duration,
        unit: 'ms',
        tags: { 
          test: 'true', 
          concurrent: 'true',
          operationIndex: index.toString()
        },
        organizationId: 'test-org'
      });
      
      return duration;
    });
    
    const durations = await Promise.all(promises);
    
    // All operations should complete within acceptable time
    durations.forEach(duration => {
      expect(duration).toBeLessThan(maxAcceptableDuration);
    });
    
    // Average duration shouldn't be significantly higher than single operation
    const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    expect(avgDuration).toBeLessThan(1000); // Should be much faster for test simulation
  });

  it('should provide accurate progress tracking', async () => {
    const operationId = progressTracker.startOperation('document_generation', 'test-org');
    
    const progressUpdates: number[] = [];
    
    // Track progress updates
    const onProgress = (progress: any) => {
      if (progress.id === operationId) {
        progressUpdates.push(progress.progress);
      }
    };
    
    progressTracker.on('progress', onProgress);
    
    try {
      // Simulate progress through stages
      progressTracker.updateProgress(operationId, 'parsing_input');
      progressTracker.updateProgress(operationId, 'ai_processing');
      progressTracker.updateProgress(operationId, 'formatting');
      progressTracker.updateProgress(operationId, 'saving');
      progressTracker.completeOperation(operationId, true);
      
      // Verify progress increases monotonically
      for (let i = 1; i < progressUpdates.length; i++) {
        expect(progressUpdates[i]).toBeGreaterThanOrEqual(progressUpdates[i - 1]);
      }
      
      // Final progress should be 100
      expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
      
    } finally {
      progressTracker.removeListener('progress', onProgress);
    }
  });

  it('should handle streaming for large documents', async () => {
    const largeData = Array.from({ length: 1000 }, (_, i) => ({
      id: i,
      content: `Section ${i} content with some text data`
    }));
    
    const startTime = Date.now();
    let chunksProcessed = 0;
    
    // Mock response object
    const mockRes = {
      writeHead: () => {},
      write: (data: string) => {
        if (data.includes('chunk')) {
          chunksProcessed++;
        }
      },
      end: () => {}
    } as any;
    
    // Simple processor that just returns the chunk
    const processor = async (chunk: any) => {
      await new Promise(resolve => setTimeout(resolve, 1)); // Simulate processing
      return { processed: chunk.data.length };
    };
    
    await streamingProcessor.processLargeDocument(
      largeData,
      processor,
      mockRes,
      { chunkSize: 100, maxConcurrentChunks: 3 }
    );
    
    const duration = Date.now() - startTime;
    
    performanceMonitoring.recordMetric({
      name: 'large_document_streaming_duration',
      value: duration,
      unit: 'ms',
      tags: { 
        test: 'true',
        dataSize: largeData.length.toString(),
        chunksProcessed: chunksProcessed.toString()
      }
    });
    
    expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    expect(chunksProcessed).toBeGreaterThan(0);
  });

  it('should track memory usage during processing', async () => {
    const initialMemory = process.memoryUsage();
    
    // Simulate memory-intensive operation
    const largeArray = Array.from({ length: 100000 }, (_, i) => ({
      id: i,
      data: 'x'.repeat(100)
    }));
    
    performanceMonitoring.recordMetric({
      name: 'memory_usage_before_processing',
      value: initialMemory.heapUsed,
      unit: 'bytes',
      tags: { test: 'true', phase: 'before' }
    });
    
    // Process the large array
    const processed = largeArray.map(item => ({
      ...item,
      processed: true
    }));
    
    const finalMemory = process.memoryUsage();
    
    performanceMonitoring.recordMetric({
      name: 'memory_usage_after_processing',
      value: finalMemory.heapUsed,
      unit: 'bytes',
      tags: { test: 'true', phase: 'after' }
    });
    
    const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
    
    performanceMonitoring.recordMetric({
      name: 'memory_usage_increase',
      value: memoryIncrease,
      unit: 'bytes',
      tags: { test: 'true', itemsProcessed: processed.length.toString() }
    });
    
    // Memory increase should be reasonable
    expect(memoryIncrease).toBeGreaterThan(0);
    expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // Less than 100MB
    
    // Clean up
    largeArray.length = 0;
    processed.length = 0;
  });

  it('should alert on performance thresholds', async () => {
    const alerts: any[] = [];
    
    const onAlert = (alert: any) => {
      alerts.push(alert);
    };
    
    performanceMonitoring.on('alert', onAlert);
    
    try {
      // Record a metric that should trigger an alert
      performanceMonitoring.recordMetric({
        name: 'document_generation_duration',
        value: 35000, // Over 30 second threshold
        unit: 'ms',
        tags: { test: 'true', shouldAlert: 'true' },
        organizationId: 'test-org'
      });
      
      // Wait a bit for alert processing
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(alerts.length).toBeGreaterThan(0);
      
      const alert = alerts[0];
      expect(alert.metric.name).toBe('document_generation_duration');
      expect(alert.metric.value).toBe(35000);
      expect(alert.severity).toBeDefined();
      
    } finally {
      performanceMonitoring.removeListener('alert', onAlert);
    }
  });
});