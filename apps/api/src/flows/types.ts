/**
 * Process Flow Generation Types
 * Defines interfaces for flow nodes, edges, and complete flow pairs
 */

export interface FlowNode {
  id: string;
  label: string;
  kind: 'start' | 'process' | 'decision' | 'end' | 'subprocess' | 'data';
  position: { x: number; y: number };
  metrics?: {
    cycleTime?: number;
    throughput?: number;
    errorRate?: number;
  };
  metadata?: {
    owner?: string;
    system?: string;
    automation?: boolean;
  };
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  condition?: string;
  throughput?: number;
  metrics?: {
    frequency?: number;
    avgDuration?: number;
  };
}

export interface FlowPair {
  asIs: {
    nodes: FlowNode[];
    edges: FlowEdge[];
    metadata: {
      title: string;
      description?: string;
      lastUpdated: string;
    };
  };
  toBe: {
    nodes: FlowNode[];
    edges: FlowEdge[];
    metadata: {
      title: string;
      description?: string;
      improvements: string[];
      estimatedSavings?: {
        timeReduction: string;
        costSavings: string;
        qualityImprovement: string;
      };
    };
  };
  rationale?: string[];
  implementationPlan?: Array<{
    phase: string;
    tasks: string[];
    timeline: string;
    dependencies: string[];
  }>;
}

export interface FlowGenerationRequest {
  source: 'notes' | 'project';
  input: string;
  projectId?: string;
  organizationId: string;
  userId: string;
}

export interface FlowGenerationResponse {
  id: string;
  flowPair: FlowPair;
  status: 'generated' | 'processing' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface ProcessFlow {
  id: string;
  name: string;
  type: string;
  asIsFlow: FlowNode[] & FlowEdge[];
  toBeFlow: FlowNode[] & FlowEdge[];
  rationale: string[];
  projectId?: string;
  documentId?: string;
  authorId: string;
  orgId: string;
  createdAt: string;
  updatedAt: string;
}