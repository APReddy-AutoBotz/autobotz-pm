import { describe, it, expect } from 'vitest';
import {
  FlowNodeSchema,
  FlowEdgeSchema,
  FlowPairSchema,
  FlowGenerationRequestSchema,
  validateFlowPair,
  validateFlowNodes,
  validateFlowEdges
} from '../validation';

describe('Flow Validation', () => {
  describe('FlowNodeSchema', () => {
    it('should validate a valid flow node', () => {
      const validNode = {
        id: 'node_1',
        label: 'Start Process',
        kind: 'start',
        position: { x: 100, y: 200 }
      };

      expect(() => FlowNodeSchema.parse(validNode)).not.toThrow();
    });

    it('should validate node with optional fields', () => {
      const nodeWithOptionals = {
        id: 'node_2',
        label: 'Process Step',
        kind: 'process',
        position: { x: 300, y: 400 },
        metrics: {
          cycleTime: 120,
          throughput: 50,
          errorRate: 0.02
        },
        metadata: {
          owner: 'team_alpha',
          system: 'CRM',
          automation: true
        }
      };

      expect(() => FlowNodeSchema.parse(nodeWithOptionals)).not.toThrow();
    });

    it('should reject invalid node kind', () => {
      const invalidNode = {
        id: 'node_1',
        label: 'Invalid Node',
        kind: 'invalid_kind',
        position: { x: 100, y: 200 }
      };

      expect(() => FlowNodeSchema.parse(invalidNode)).toThrow();
    });

    it('should reject missing required fields', () => {
      const incompleteNode = {
        id: 'node_1',
        label: 'Incomplete Node'
        // missing kind and position
      };

      expect(() => FlowNodeSchema.parse(incompleteNode)).toThrow();
    });

    it('should reject invalid position coordinates', () => {
      const invalidPositionNode = {
        id: 'node_1',
        label: 'Invalid Position',
        kind: 'process',
        position: { x: 'invalid', y: 200 }
      };

      expect(() => FlowNodeSchema.parse(invalidPositionNode)).toThrow();
    });
  });

  describe('FlowEdgeSchema', () => {
    it('should validate a valid flow edge', () => {
      const validEdge = {
        id: 'edge_1',
        from: 'node_1',
        to: 'node_2'
      };

      expect(() => FlowEdgeSchema.parse(validEdge)).not.toThrow();
    });

    it('should validate edge with optional fields', () => {
      const edgeWithOptionals = {
        id: 'edge_2',
        from: 'node_2',
        to: 'node_3',
        label: 'Approval Required',
        condition: 'amount > 1000',
        throughput: 75,
        metrics: {
          frequency: 0.8,
          avgDuration: 300
        }
      };

      expect(() => FlowEdgeSchema.parse(edgeWithOptionals)).not.toThrow();
    });

    it('should reject missing required fields', () => {
      const incompleteEdge = {
        id: 'edge_1',
        from: 'node_1'
        // missing 'to' field
      };

      expect(() => FlowEdgeSchema.parse(incompleteEdge)).toThrow();
    });
  });

  describe('FlowPairSchema', () => {
    const validFlowPair = {
      asIs: {
        nodes: [
          { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
          { id: '2', label: 'End', kind: 'end', position: { x: 300, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: 'Process' }
        ],
        metadata: {
          title: 'Current Process',
          description: 'As-Is process flow',
          lastUpdated: '2024-01-01T00:00:00Z'
        }
      },
      toBe: {
        nodes: [
          { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
          { id: '2', label: 'End', kind: 'end', position: { x: 300, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: 'Auto-Process' }
        ],
        metadata: {
          title: 'Optimized Process',
          description: 'To-Be process flow',
          lastUpdated: '2024-01-01T00:00:00Z',
          improvements: ['Automation', 'Faster processing'],
          estimatedSavings: {
            timeReduction: '50%',
            costSavings: '30%',
            qualityImprovement: '20%'
          }
        }
      },
      rationale: ['Identified bottlenecks', 'Automation opportunities'],
      implementationPlan: [
        {
          phase: 'Phase 1',
          tasks: ['Setup automation'],
          timeline: '2 weeks',
          dependencies: ['System upgrade']
        }
      ]
    };

    it('should validate a complete flow pair', () => {
      expect(() => FlowPairSchema.parse(validFlowPair)).not.toThrow();
    });

    it('should validate flow pair without optional fields', () => {
      const minimalFlowPair = {
        asIs: {
          nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
          edges: [],
          metadata: {
            title: 'As-Is',
            lastUpdated: '2024-01-01T00:00:00Z'
          }
        },
        toBe: {
          nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
          edges: [],
          metadata: {
            title: 'To-Be',
            lastUpdated: '2024-01-01T00:00:00Z'
          }
        }
      };

      expect(() => FlowPairSchema.parse(minimalFlowPair)).not.toThrow();
    });

    it('should reject flow pair with invalid nodes', () => {
      const invalidFlowPair = {
        ...validFlowPair,
        asIs: {
          ...validFlowPair.asIs,
          nodes: [
            { id: '1', label: 'Invalid', kind: 'invalid_kind', position: { x: 100, y: 100 } }
          ]
        }
      };

      expect(() => FlowPairSchema.parse(invalidFlowPair)).toThrow();
    });
  });

  describe('FlowGenerationRequestSchema', () => {
    it('should validate a valid generation request', () => {
      const validRequest = {
        source: 'notes',
        input: 'Meeting notes about process improvement',
        projectId: 'project_123',
        organizationId: 'org_123',
        userId: 'user_123'
      };

      expect(() => FlowGenerationRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate request without optional projectId', () => {
      const requestWithoutProject = {
        source: 'notes',
        input: 'General process notes',
        organizationId: 'org_123',
        userId: 'user_123'
      };

      expect(() => FlowGenerationRequestSchema.parse(requestWithoutProject)).not.toThrow();
    });

    it('should reject invalid source', () => {
      const invalidRequest = {
        source: 'invalid_source',
        input: 'Some input',
        organizationId: 'org_123',
        userId: 'user_123'
      };

      expect(() => FlowGenerationRequestSchema.parse(invalidRequest)).toThrow();
    });

    it('should reject empty input', () => {
      const emptyInputRequest = {
        source: 'notes',
        input: '',
        organizationId: 'org_123',
        userId: 'user_123'
      };

      expect(() => FlowGenerationRequestSchema.parse(emptyInputRequest)).toThrow();
    });
  });

  describe('Validation Helper Functions', () => {
    describe('validateFlowPair', () => {
      it('should return true for valid flow pair', () => {
        const validPair = {
          asIs: {
            nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'As-Is', lastUpdated: '2024-01-01T00:00:00Z' }
          },
          toBe: {
            nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } }],
            edges: [],
            metadata: { title: 'To-Be', lastUpdated: '2024-01-01T00:00:00Z' }
          }
        };

        expect(validateFlowPair(validPair)).toBe(true);
      });

      it('should return false for invalid flow pair', () => {
        const invalidPair = {
          asIs: {
            nodes: [{ id: '1', label: 'Invalid', kind: 'invalid_kind' }],
            edges: [],
            metadata: { title: 'As-Is' }
          }
        };

        expect(validateFlowPair(invalidPair)).toBe(false);
      });
    });

    describe('validateFlowNodes', () => {
      it('should return true for valid nodes array', () => {
        const validNodes = [
          { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
          { id: '2', label: 'Process', kind: 'process', position: { x: 300, y: 100 } }
        ];

        expect(validateFlowNodes(validNodes)).toBe(true);
      });

      it('should return false for invalid nodes array', () => {
        const invalidNodes = [
          { id: '1', label: 'Invalid', kind: 'invalid_kind' }
        ];

        expect(validateFlowNodes(invalidNodes)).toBe(false);
      });
    });

    describe('validateFlowEdges', () => {
      it('should return true for valid edges array', () => {
        const validEdges = [
          { id: 'e1', from: '1', to: '2', label: 'Connect' },
          { id: 'e2', from: '2', to: '3' }
        ];

        expect(validateFlowEdges(validEdges)).toBe(true);
      });

      it('should return false for invalid edges array', () => {
        const invalidEdges = [
          { id: 'e1', from: '1' } // missing 'to' field
        ];

        expect(validateFlowEdges(invalidEdges)).toBe(false);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty arrays', () => {
      expect(validateFlowNodes([])).toBe(true);
      expect(validateFlowEdges([])).toBe(true);
    });

    it('should handle null/undefined inputs', () => {
      expect(validateFlowPair(null)).toBe(false);
      expect(validateFlowPair(undefined)).toBe(false);
      expect(validateFlowNodes(null as any)).toBe(false);
      expect(validateFlowEdges(undefined as any)).toBe(false);
    });

    it('should handle non-array inputs for node/edge validation', () => {
      expect(validateFlowNodes('not an array' as any)).toBe(false);
      expect(validateFlowEdges(123 as any)).toBe(false);
    });
  });
});