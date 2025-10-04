import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { performanceMonitoring } from '../../apps/api/src/monitoring/performance-service';
import { progressTracker } from '../../apps/api/src/services/progress-tracker';
import { streamingProcessor } from '../../apps/api/src/services/streaming-processor';
// Mock React for flow optimizer
const mockReact = {
  useState: (initial: any) => [initial, () => {}],
  useEffect: () => {}
};
(global as any).React = mockReact;

import { flowOptimizer } from '../../apps/web/src/utils/flow-optimization';

describe('Performance Integration Tests', () => {
  beforeAll(() => {
    // Clean up any existing listeners
    performanceMonitoring.removeAllListeners();
    progressTracker.removeAllListeners();
  });

  afterAll(() => {
    performanceMonitoring.removeAllListeners();
    progressTracker.removeAllListeners();
  });

  it('should handle complete document generation workflow with performance tracking', async () => {
    const startTime = Date.now();
    const organizationId = 'test-org';
    
    // Start progress tracking
    const operationId = progressTracker.startOperation('document_generation', organizationId, 'test-user');
    
    // Simulate document generation stages with performance tracking
    const stages = [
      { name: 'parsing_input', duration: 50 },
      { name: 'ai_processing', duration: 200 },
      { name: 'formatting', duration: 30 },
      { name: 'saving', duration: 20 }
    ];

    for (const stage of stages) {
      progressTracker.updateProgress(operationId, stage.name, undefined, `Processing ${stage.name}...`);
      
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, stage.duration));
      
      // Record stage performance
      performanceMonitoring.recordMetric({
        name: `document_generation_stage_${stage.name}`,
        value: stage.duration,
        unit: 'ms',
        tags: { stage: stage.name },
        organizationId
      });
    }

    progressTracker.completeOperation(operationId, true, 'Document generated successfully');
    
    const totalDuration = Date.now() - startTime;
    
    // Record overall performance
    performanceMonitoring.recordMetric({
      name: 'document_generation_duration',
      value: totalDuration,
      unit: 'ms',
      tags: { type: 'BRD', test: 'integration' },
      organizationId
    });

    // Verify progress tracking
    const finalProgress = progressTracker.getProgress(operationId);
    expect(finalProgress?.progress).toBe(100);
    expect(finalProgress?.stage).toBe('completed');

    // Verify performance metrics were recorded
    const metrics = performanceMonitoring.getMetrics('document_generation_duration', organizationId);
    expect(metrics.length).toBeGreaterThan(0);
    expect(metrics[metrics.length - 1].value).toBe(totalDuration);

    // Verify stage metrics
    for (const stage of stages) {
      const stageMetrics = performanceMonitoring.getMetrics(`document_generation_stage_${stage.name}`, organizationId);
      expect(stageMetrics.length).toBeGreaterThan(0);
    }
  });

  it('should optimize and render complex flows with performance monitoring', async () => {
    const startTime = performance.now();
    
    // Create a complex flow with 40 nodes
    const nodes = Array.from({ length: 40 }, (_, i) => ({
      id: `node-${i}`,
      type: i === 0 ? 'start' : i === 39 ? 'end' : 'process',
      position: { x: Math.random() * 1000, y: Math.random() * 800 },
      data: { 
        label: `Node ${i}`,
        description: 'Complex node with metadata',
        metadata: { complexity: 'high', weight: Math.random() }
      }
    }));

    // Create edges with some complexity
    const edges: any[] = [];
    for (let i = 0; i < 39; i++) {
      edges.push({
        id: `edge-${i}`,
        source: `node-${i}`,
        target: `node-${i + 1}`,
        animated: true,
        style: { strokeWidth: 3 }
      });
    }

    // Add some cross-connections for complexity
    for (let i = 0; i < 10; i++) {
      const sourceIndex = Math.floor(Math.random() * 30);
      const targetIndex = Math.floor(Math.random() * 30) + 10;
      edges.push({
        id: `cross-edge-${i}`,
        source: `node-${sourceIndex}`,
        target: `node-${targetIndex}`,
        type: 'smoothstep'
      });
    }

    // Optimize the flow
    const optimizedFlow = flowOptimizer.optimizeFlow(nodes, edges, {
      maxNodes: 40,
      enableVirtualization: true,
      simplifyEdges: true,
      autoLayout: true,
      performanceMode: true
    });

    const optimizationDuration = performance.now() - startTime;

    // Record performance metrics
    performanceMonitoring.recordMetric({
      name: 'flow_optimization_duration',
      value: optimizationDuration,
      unit: 'ms',
      tags: { 
        nodeCount: nodes.length.toString(),
        edgeCount: edges.length.toString(),
        complexity: 'high',
        test: 'integration'
      },
      organizationId: 'test-org'
    });

    performanceMonitoring.recordMetric({
      name: 'flow_render_time',
      value: optimizationDuration,
      unit: 'ms',
      tags: { 
        nodeCount: optimizedFlow.nodes.length.toString(),
        optimized: 'true'
      },
      organizationId: 'test-org'
    });

    // Verify optimization results
    expect(optimizationDuration).toBeLessThan(2000); // Should complete within 2 seconds
    expect(optimizedFlow.nodes.length).toBeLessThanOrEqual(40);
    expect(optimizedFlow.performance.complexity).toBeDefined();
    expect(optimizedFlow.performance.renderTime).toBe(optimizationDuration);

    // Verify performance optimizations were applied
    optimizedFlow.nodes.forEach(node => {
      if (optimizedFlow.performance.complexity === 'high') {
        expect(node.data.description).toBeUndefined(); // Should be removed in performance mode
        expect(node.data.metadata).toBeUndefined();
      }
    });

    optimizedFlow.edges.forEach(edge => {
      expect(edge.animated).toBe(false); // Should be disabled for performance
    });
  });

  it('should handle streaming processing with concurrent operations', async () => {
    const startTime = Date.now();
    
    // Create large dataset for streaming
    const largeDataset = Array.from({ length: 500 }, (_, i) => ({
      id: i,
      content: `Item ${i} with some content data`,
      metadata: { index: i, category: i % 5 }
    }));

    // Mock response object for streaming
    const streamEvents: any[] = [];
    const mockRes = {
      writeHead: () => {},
      write: (data: string) => {
        if (data.startsWith('event:')) {
          const eventType = data.split('\n')[0].replace('event: ', '');
          const eventData = data.split('\n')[1].replace('data: ', '');
          try {
            streamEvents.push({
              type: eventType,
              data: JSON.parse(eventData)
            });
          } catch (e) {
            // Ignore parsing errors for keep-alive messages
          }
        }
      },
      end: () => {}
    } as any;

    // Simple processor that simulates work
    const processor = async (chunk: any) => {
      await new Promise(resolve => setTimeout(resolve, 5)); // Simulate processing
      return {
        processed: chunk.data.length,
        timestamp: Date.now()
      };
    };

    // Process with streaming
    await streamingProcessor.processLargeDocument(
      largeDataset,
      processor,
      mockRes,
      {
        chunkSize: 50,
        maxConcurrentChunks: 5,
        timeout: 10000
      }
    );

    const totalDuration = Date.now() - startTime;

    // Record streaming performance
    performanceMonitoring.recordMetric({
      name: 'streaming_processing_duration',
      value: totalDuration,
      unit: 'ms',
      tags: {
        dataSize: largeDataset.length.toString(),
        chunkSize: '50',
        concurrency: '5',
        test: 'integration'
      },
      organizationId: 'test-org'
    });

    // Verify streaming worked
    expect(totalDuration).toBeLessThan(15000); // Should complete within 15 seconds
    expect(streamEvents.length).toBeGreaterThan(0);
    
    // Should have progress events
    const progressEvents = streamEvents.filter(e => e.type === 'progress');
    expect(progressEvents.length).toBeGreaterThan(0);
    
    // Should have chunk events
    const chunkEvents = streamEvents.filter(e => e.type === 'chunk');
    expect(chunkEvents.length).toBeGreaterThan(0);
    
    // Should have completion event
    const completeEvents = streamEvents.filter(e => e.type === 'complete');
    expect(completeEvents.length).toBe(1);
  });

  it('should trigger performance alerts and handle them properly', async () => {
    const alerts: any[] = [];
    
    // Listen for alerts
    performanceMonitoring.on('alert', (alert) => {
      alerts.push(alert);
    });

    try {
      // Record metrics that should trigger alerts
      const alertTriggers = [
        { name: 'document_generation_duration', value: 35000, threshold: 30000 },
        { name: 'api_response_time', value: 3000, threshold: 2000 },
        { name: 'flow_render_time', value: 6000, threshold: 5000 },
        { name: 'memory_usage_percent', value: 90, threshold: 85 }
      ];

      for (const trigger of alertTriggers) {
        performanceMonitoring.recordMetric({
          name: trigger.name,
          value: trigger.value,
          unit: trigger.name === 'memory_usage_percent' ? 'percent' : 'ms',
          tags: { test: 'integration', trigger: 'alert' },
          organizationId: 'test-org'
        });
      }

      // Wait for alerts to be processed
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify alerts were triggered
      expect(alerts.length).toBe(alertTriggers.length);

      // Verify alert properties
      alerts.forEach((alert, index) => {
        expect(alert.metric.name).toBe(alertTriggers[index].name);
        expect(alert.metric.value).toBe(alertTriggers[index].value);
        expect(alert.severity).toBeDefined();
        expect(alert.acknowledged).toBe(false);
      });

      // Test alert acknowledgment
      const firstAlert = performanceMonitoring.getAlerts('test-org')[0];
      performanceMonitoring.acknowledgeAlert(firstAlert.id);

      const updatedAlerts = performanceMonitoring.getAlerts('test-org');
      const acknowledgedAlert = updatedAlerts.find(a => a.id === firstAlert.id);
      expect(acknowledgedAlert?.acknowledged).toBe(true);

    } finally {
      performanceMonitoring.removeListener('alert', alerts[0]);
    }
  });

  it('should provide comprehensive performance summary', async () => {
    const organizationId = 'summary-test-org';
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Record various metrics over the last hour
    const metricsToRecord = [
      { name: 'api_response_time', values: [100, 150, 200, 120, 180] },
      { name: 'document_generation_duration', values: [5000, 7000, 6500, 8000] },
      { name: 'flow_render_time', values: [1000, 1500, 2000] },
      { name: 'memory_usage_percent', values: [45, 50, 55, 48] }
    ];

    metricsToRecord.forEach(({ name, values }) => {
      values.forEach((value, index) => {
        const timestamp = new Date(oneHourAgo.getTime() + (index * 10 * 60 * 1000)); // 10 minutes apart
        performanceMonitoring.recordMetric({
          name,
          value,
          unit: name === 'memory_usage_percent' ? 'percent' : 'ms',
          tags: { test: 'summary' },
          organizationId
        });
      });
    });

    // Calculate expected averages
    const expectedAverages = metricsToRecord.reduce((acc, { name, values }) => {
      acc[name] = values.reduce((sum, v) => sum + v, 0) / values.length;
      return acc;
    }, {} as Record<string, number>);

    // Get metrics and verify
    const timeRange = { start: oneHourAgo, end: now };
    
    const apiMetrics = performanceMonitoring.getMetrics('api_response_time', organizationId, timeRange);
    const docMetrics = performanceMonitoring.getMetrics('document_generation_duration', organizationId, timeRange);
    const flowMetrics = performanceMonitoring.getMetrics('flow_render_time', organizationId, timeRange);
    const memoryMetrics = performanceMonitoring.getMetrics('memory_usage_percent', organizationId, timeRange);

    // Verify metrics were recorded
    expect(apiMetrics.length).toBe(5);
    expect(docMetrics.length).toBe(4);
    expect(flowMetrics.length).toBe(3);
    expect(memoryMetrics.length).toBe(4);

    // Verify averages match expected
    const avgApiTime = apiMetrics.reduce((sum, m) => sum + m.value, 0) / apiMetrics.length;
    const avgDocTime = docMetrics.reduce((sum, m) => sum + m.value, 0) / docMetrics.length;
    const avgFlowTime = flowMetrics.reduce((sum, m) => sum + m.value, 0) / flowMetrics.length;

    expect(Math.round(avgApiTime)).toBe(Math.round(expectedAverages.api_response_time));
    expect(Math.round(avgDocTime)).toBe(Math.round(expectedAverages.document_generation_duration));
    expect(Math.round(avgFlowTime)).toBe(Math.round(expectedAverages.flow_render_time));
  });
});