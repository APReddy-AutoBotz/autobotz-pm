import { describe, it, expect, beforeEach } from 'vitest';
import { flowOptimizer } from '../../apps/web/src/utils/flow-optimization';
import { performanceMonitoring } from '../../apps/api/src/monitoring/performance-service';

// Mock React for the hook
const mockReact = {
  useState: (initial: any) => [initial, () => {}],
  useEffect: () => {}
};
(global as any).React = mockReact;

describe('Flow Rendering Performance', () => {
  beforeEach(() => {
    performanceMonitoring.removeAllListeners();
  });

  it('should optimize flows with up to 50 nodes efficiently', () => {
    const startTime = performance.now();
    
    // Generate test flow with 50 nodes
    const nodes = Array.from({ length: 50 }, (_, i) => ({
      id: `node-${i}`,
      type: i === 0 ? 'start' : i === 49 ? 'end' : 'process',
      position: { x: 0, y: 0 },
      data: { 
        label: `Node ${i}`,
        description: 'Test node description'
      }
    }));

    // Generate edges connecting nodes sequentially
    const edges = Array.from({ length: 49 }, (_, i) => ({
      id: `edge-${i}`,
      source: `node-${i}`,
      target: `node-${i + 1}`,
      type: 'default'
    }));

    const optimizedFlow = flowOptimizer.optimizeFlow(nodes, edges, {
      maxNodes: 50,
      enableVirtualization: true,
      autoLayout: true,
      performanceMode: true
    });

    const duration = performance.now() - startTime;

    // Record performance metric
    performanceMonitoring.recordMetric({
      name: 'flow_optimization_duration',
      value: duration,
      unit: 'ms',
      tags: { 
        nodeCount: '50',
        edgeCount: '49',
        test: 'true'
      }
    });

    // Optimization should complete quickly
    expect(duration).toBeLessThan(1000); // Less than 1 second
    
    // Verify optimization results
    expect(optimizedFlow.nodes.length).toBeLessThanOrEqual(50);
    expect(optimizedFlow.edges.length).toBeLessThanOrEqual(49);
    expect(optimizedFlow.performance.complexity).toBeDefined();
    expect(optimizedFlow.performance.renderTime).toBe(duration);
  });

  it('should handle complex flows with many edges', () => {
    const startTime = performance.now();
    
    // Create a more complex flow with cross-connections
    const nodes = Array.from({ length: 30 }, (_, i) => ({
      id: `node-${i}`,
      type: 'process',
      position: { x: 0, y: 0 },
      data: { label: `Node ${i}` }
    }));

    // Create a mesh of edges (each node connects to 3 others)
    const edges: any[] = [];
    for (let i = 0; i < 30; i++) {
      for (let j = 1; j <= 3; j++) {
        const targetIndex = (i + j) % 30;
        edges.push({
          id: `edge-${i}-${targetIndex}`,
          source: `node-${i}`,
          target: `node-${targetIndex}`,
          type: 'default'
        });
      }
    }

    const optimizedFlow = flowOptimizer.optimizeFlow(nodes, edges, {
      simplifyEdges: true,
      performanceMode: true
    });

    const duration = performance.now() - startTime;

    performanceMonitoring.recordMetric({
      name: 'complex_flow_optimization_duration',
      value: duration,
      unit: 'ms',
      tags: { 
        nodeCount: '30',
        edgeCount: edges.length.toString(),
        complexity: 'high',
        test: 'true'
      }
    });

    expect(duration).toBeLessThan(2000); // Less than 2 seconds even for complex flows
    expect(optimizedFlow.edges.length).toBeLessThanOrEqual(edges.length); // Should remove redundant edges
  });

  it('should provide appropriate performance settings based on node count', () => {
    const testCases = [
      { nodeCount: 10, expectedVirtualization: false },
      { nodeCount: 20, expectedVirtualization: false },
      { nodeCount: 30, expectedVirtualization: true },
      { nodeCount: 50, expectedVirtualization: true }
    ];

    testCases.forEach(({ nodeCount, expectedVirtualization }) => {
      const settings = flowOptimizer.getPerformanceSettings(nodeCount);
      
      expect(settings.shouldVirtualize).toBe(expectedVirtualization);
      expect(settings.chunkSize).toBeGreaterThan(0);
      expect(settings.renderDelay).toBeGreaterThanOrEqual(0);
      
      // Larger node counts should have smaller chunk sizes and higher delays
      if (nodeCount > 30) {
        expect(settings.chunkSize).toBeLessThanOrEqual(10);
        expect(settings.renderDelay).toBeGreaterThan(0);
      }
    });
  });

  it('should auto-layout nodes efficiently', () => {
    const startTime = performance.now();
    
    // Create a hierarchical flow
    const nodes = [
      { id: 'start', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Start' } },
      { id: 'process1', type: 'process', position: { x: 0, y: 0 }, data: { label: 'Process 1' } },
      { id: 'process2', type: 'process', position: { x: 0, y: 0 }, data: { label: 'Process 2' } },
      { id: 'decision', type: 'decision', position: { x: 0, y: 0 }, data: { label: 'Decision' } },
      { id: 'process3', type: 'process', position: { x: 0, y: 0 }, data: { label: 'Process 3' } },
      { id: 'process4', type: 'process', position: { x: 0, y: 0 }, data: { label: 'Process 4' } },
      { id: 'end', type: 'end', position: { x: 0, y: 0 }, data: { label: 'End' } }
    ];

    const edges = [
      { id: 'e1', source: 'start', target: 'process1' },
      { id: 'e2', source: 'process1', target: 'process2' },
      { id: 'e3', source: 'process2', target: 'decision' },
      { id: 'e4', source: 'decision', target: 'process3' },
      { id: 'e5', source: 'decision', target: 'process4' },
      { id: 'e6', source: 'process3', target: 'end' },
      { id: 'e7', source: 'process4', target: 'end' }
    ];

    const optimizedFlow = flowOptimizer.optimizeFlow(nodes, edges, {
      autoLayout: true
    });

    const duration = performance.now() - startTime;

    performanceMonitoring.recordMetric({
      name: 'flow_auto_layout_duration',
      value: duration,
      unit: 'ms',
      tags: { 
        nodeCount: nodes.length.toString(),
        test: 'true'
      }
    });

    expect(duration).toBeLessThan(500); // Auto-layout should be fast
    
    // Verify nodes have been positioned
    optimizedFlow.nodes.forEach(node => {
      expect(typeof node.position.x).toBe('number');
      expect(typeof node.position.y).toBe('number');
    });

    // Start node should be at the top (lowest Y)
    const startNode = optimizedFlow.nodes.find(n => n.id === 'start');
    const otherNodes = optimizedFlow.nodes.filter(n => n.id !== 'start');
    
    if (startNode) {
      otherNodes.forEach(node => {
        expect(node.position.y).toBeGreaterThanOrEqual(startNode.position.y);
      });
    }
  });

  it('should calculate optimal viewport for different flow sizes', () => {
    const testFlows = [
      // Small flow
      {
        nodes: [
          { id: '1', position: { x: 0, y: 0 } },
          { id: '2', position: { x: 200, y: 100 } }
        ],
        expectedZoom: 1 // Should not zoom out for small flows
      },
      // Large spread out flow
      {
        nodes: [
          { id: '1', position: { x: -500, y: -300 } },
          { id: '2', position: { x: 500, y: 300 } },
          { id: '3', position: { x: 0, y: 0 } }
        ],
        expectedZoom: { min: 0.1, max: 1 } // Should zoom out to fit
      }
    ];

    testFlows.forEach((testFlow, index) => {
      const startTime = performance.now();
      
      const optimizedFlow = flowOptimizer.optimizeFlow(
        testFlow.nodes as any,
        [],
        { autoLayout: false }
      );

      const duration = performance.now() - startTime;

      performanceMonitoring.recordMetric({
        name: 'viewport_calculation_duration',
        value: duration,
        unit: 'ms',
        tags: { 
          flowSize: testFlow.nodes.length.toString(),
          testIndex: index.toString(),
          test: 'true'
        }
      });

      expect(duration).toBeLessThan(100); // Viewport calculation should be very fast
      expect(optimizedFlow.viewport.zoom).toBeGreaterThan(0);
      expect(optimizedFlow.viewport.zoom).toBeLessThanOrEqual(1);
      
      if (typeof testFlow.expectedZoom === 'number') {
        expect(optimizedFlow.viewport.zoom).toBe(testFlow.expectedZoom);
      } else {
        expect(optimizedFlow.viewport.zoom).toBeGreaterThanOrEqual(testFlow.expectedZoom.min);
        expect(optimizedFlow.viewport.zoom).toBeLessThanOrEqual(testFlow.expectedZoom.max);
      }
    });
  });

  it('should handle performance mode optimizations', () => {
    const nodes = Array.from({ length: 40 }, (_, i) => ({
      id: `node-${i}`,
      type: 'process',
      position: { x: 0, y: 0 },
      data: { 
        label: `Node ${i}`,
        description: 'Heavy description data',
        metadata: { heavy: 'data', array: new Array(1000).fill('data') }
      }
    }));

    const edges = Array.from({ length: 39 }, (_, i) => ({
      id: `edge-${i}`,
      source: `node-${i}`,
      target: `node-${i + 1}`,
      animated: true,
      style: { strokeWidth: 5 }
    }));

    const startTime = performance.now();

    const optimizedFlow = flowOptimizer.optimizeFlow(nodes, edges, {
      performanceMode: true,
      simplifyEdges: true
    });

    const duration = performance.now() - startTime;

    performanceMonitoring.recordMetric({
      name: 'performance_mode_optimization_duration',
      value: duration,
      unit: 'ms',
      tags: { 
        nodeCount: nodes.length.toString(),
        performanceMode: 'true',
        test: 'true'
      }
    });

    expect(duration).toBeLessThan(1000);
    
    // Verify performance optimizations were applied
    optimizedFlow.nodes.forEach(node => {
      expect(node.data.description).toBeUndefined();
      expect(node.data.metadata).toBeUndefined();
    });

    optimizedFlow.edges.forEach(edge => {
      expect(edge.animated).toBe(false);
      expect(edge.style?.strokeWidth).toBe(2);
    });
  });
});