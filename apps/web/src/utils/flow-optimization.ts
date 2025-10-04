import { Node, Edge, Position } from 'reactflow';

export interface OptimizedFlowData {
  nodes: Node[];
  edges: Edge[];
  viewport: { x: number; y: number; zoom: number };
  performance: {
    renderTime: number;
    nodeCount: number;
    edgeCount: number;
    complexity: 'low' | 'medium' | 'high';
  };
}

export interface FlowOptimizationOptions {
  maxNodes?: number;
  enableVirtualization?: boolean;
  simplifyEdges?: boolean;
  autoLayout?: boolean;
  performanceMode?: boolean;
}

export class FlowOptimizer {
  private readonly defaultOptions: Required<FlowOptimizationOptions> = {
    maxNodes: 50,
    enableVirtualization: true,
    simplifyEdges: true,
    autoLayout: true,
    performanceMode: false
  };

  optimizeFlow(
    nodes: Node[],
    edges: Edge[],
    options: FlowOptimizationOptions = {}
  ): OptimizedFlowData {
    const startTime = performance.now();
    const opts = { ...this.defaultOptions, ...options };

    let optimizedNodes = [...nodes];
    let optimizedEdges = [...edges];

    // Apply optimizations based on complexity
    const complexity = this.calculateComplexity(nodes.length, edges.length);
    
    if (complexity === 'high' || opts.performanceMode) {
      optimizedNodes = this.optimizeNodes(optimizedNodes, opts);
      optimizedEdges = this.optimizeEdges(optimizedEdges, opts);
    }

    // Auto-layout if enabled
    if (opts.autoLayout) {
      optimizedNodes = this.applyAutoLayout(optimizedNodes, optimizedEdges);
    }

    // Calculate optimal viewport
    const viewport = this.calculateOptimalViewport(optimizedNodes);

    const renderTime = performance.now() - startTime;

    return {
      nodes: optimizedNodes,
      edges: optimizedEdges,
      viewport,
      performance: {
        renderTime,
        nodeCount: optimizedNodes.length,
        edgeCount: optimizedEdges.length,
        complexity
      }
    };
  }

  enableVirtualization(nodeCount: number): boolean {
    return nodeCount > 25;
  }

  getPerformanceSettings(nodeCount: number): {
    shouldVirtualize: boolean;
    chunkSize: number;
    renderDelay: number;
  } {
    if (nodeCount <= 15) {
      return {
        shouldVirtualize: false,
        chunkSize: nodeCount,
        renderDelay: 0
      };
    }

    if (nodeCount <= 30) {
      return {
        shouldVirtualize: true,
        chunkSize: 10,
        renderDelay: 16 // ~60fps
      };
    }

    return {
      shouldVirtualize: true,
      chunkSize: 8,
      renderDelay: 32 // ~30fps for better performance
    };
  }

  private calculateComplexity(nodeCount: number, edgeCount: number): 'low' | 'medium' | 'high' {
    const totalElements = nodeCount + edgeCount;
    
    if (totalElements <= 20) return 'low';
    if (totalElements <= 40) return 'medium';
    return 'high';
  }

  private optimizeNodes(nodes: Node[], options: FlowOptimizationOptions): Node[] {
    let optimized = [...nodes];

    // Limit node count if specified
    if (options.maxNodes && optimized.length > options.maxNodes) {
      // Keep most important nodes (start, end, decision points)
      const importantNodes = optimized.filter(node => 
        node.type === 'start' || 
        node.type === 'end' || 
        node.type === 'decision' ||
        (node.data?.important === true)
      );

      const remainingSlots = options.maxNodes - importantNodes.length;
      const otherNodes = optimized
        .filter(node => !importantNodes.includes(node))
        .slice(0, remainingSlots);

      optimized = [...importantNodes, ...otherNodes];
    }

    // Simplify node data for performance
    if (options.performanceMode) {
      optimized = optimized.map(node => ({
        ...node,
        data: {
          ...node.data,
          // Remove heavy data that's not essential for rendering
          description: undefined,
          metadata: undefined
        }
      }));
    }

    return optimized;
  }

  private optimizeEdges(edges: Edge[], options: FlowOptimizationOptions): Edge[] {
    let optimized = [...edges];

    if (options.simplifyEdges) {
      // Remove redundant edges
      optimized = this.removeRedundantEdges(optimized);
      
      // Simplify edge styling for performance
      optimized = optimized.map(edge => ({
        ...edge,
        animated: false, // Disable animations for performance
        style: {
          ...edge.style,
          strokeWidth: 2 // Consistent width for better performance
        }
      }));
    }

    return optimized;
  }

  private removeRedundantEdges(edges: Edge[]): Edge[] {
    const edgeMap = new Map<string, Edge>();
    
    edges.forEach(edge => {
      const key = `${edge.source}-${edge.target}`;
      if (!edgeMap.has(key)) {
        edgeMap.set(key, edge);
      }
    });

    return Array.from(edgeMap.values());
  }

  private applyAutoLayout(nodes: Node[], edges: Edge[]): Node[] {
    // Simple hierarchical layout algorithm
    const nodeMap = new Map(nodes.map(node => [node.id, node]));
    const positioned = new Set<string>();
    const levels = new Map<string, number>();

    // Find root nodes (no incoming edges)
    const incomingEdges = new Map<string, string[]>();
    edges.forEach(edge => {
      if (!incomingEdges.has(edge.target)) {
        incomingEdges.set(edge.target, []);
      }
      incomingEdges.get(edge.target)!.push(edge.source);
    });

    const rootNodes = nodes.filter(node => !incomingEdges.has(node.id));
    
    // Assign levels using BFS
    const queue = rootNodes.map(node => ({ id: node.id, level: 0 }));
    
    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      
      if (positioned.has(id)) continue;
      
      levels.set(id, level);
      positioned.add(id);

      // Add children to queue
      edges
        .filter(edge => edge.source === id)
        .forEach(edge => {
          if (!positioned.has(edge.target)) {
            queue.push({ id: edge.target, level: level + 1 });
          }
        });
    }

    // Position nodes based on levels
    const levelGroups = new Map<number, string[]>();
    levels.forEach((level, nodeId) => {
      if (!levelGroups.has(level)) {
        levelGroups.set(level, []);
      }
      levelGroups.get(level)!.push(nodeId);
    });

    const nodeWidth = 200;
    const nodeHeight = 100;
    const levelSpacing = 150;
    const nodeSpacing = 50;

    return nodes.map(node => {
      const level = levels.get(node.id) || 0;
      const levelNodes = levelGroups.get(level) || [];
      const indexInLevel = levelNodes.indexOf(node.id);
      
      const totalWidth = levelNodes.length * nodeWidth + (levelNodes.length - 1) * nodeSpacing;
      const startX = -totalWidth / 2;

      return {
        ...node,
        position: {
          x: startX + indexInLevel * (nodeWidth + nodeSpacing),
          y: level * (nodeHeight + levelSpacing)
        }
      };
    });
  }

  private calculateOptimalViewport(nodes: Node[]): { x: number; y: number; zoom: number } {
    if (nodes.length === 0) {
      return { x: 0, y: 0, zoom: 1 };
    }

    // Calculate bounding box
    const positions = nodes.map(node => node.position);
    const minX = Math.min(...positions.map(p => p.x));
    const maxX = Math.max(...positions.map(p => p.x));
    const minY = Math.min(...positions.map(p => p.y));
    const maxY = Math.max(...positions.map(p => p.y));

    const width = maxX - minX + 200; // Add padding
    const height = maxY - minY + 100;

    // Assume viewport size (could be passed as parameter)
    const viewportWidth = 800;
    const viewportHeight = 600;

    const zoomX = viewportWidth / width;
    const zoomY = viewportHeight / height;
    const zoom = Math.min(zoomX, zoomY, 1); // Don't zoom in beyond 100%

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    return {
      x: viewportWidth / 2 - centerX * zoom,
      y: viewportHeight / 2 - centerY * zoom,
      zoom
    };
  }
}

export const flowOptimizer = new FlowOptimizer();

// React hook for flow optimization
export function useFlowOptimization(
  nodes: Node[],
  edges: Edge[],
  options?: FlowOptimizationOptions
) {
  const [optimizedData, setOptimizedData] = React.useState<OptimizedFlowData | null>(null);
  const [isOptimizing, setIsOptimizing] = React.useState(false);

  React.useEffect(() => {
    if (nodes.length === 0) return;

    setIsOptimizing(true);
    
    // Use requestIdleCallback for non-blocking optimization
    const optimize = () => {
      const result = flowOptimizer.optimizeFlow(nodes, edges, options);
      setOptimizedData(result);
      setIsOptimizing(false);
    };

    if ('requestIdleCallback' in window) {
      requestIdleCallback(optimize);
    } else {
      setTimeout(optimize, 0);
    }
  }, [nodes, edges, options]);

  return {
    optimizedData,
    isOptimizing,
    performanceSettings: flowOptimizer.getPerformanceSettings(nodes.length)
  };
}