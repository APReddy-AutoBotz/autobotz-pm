import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FlowGenerationService } from '../service';
import { FlowPair } from '../types';

// Mock the AI providers
vi.mock('../../ai/providers/llm', () => ({
  makeLLM: vi.fn(() => ({
    complete: vi.fn()
  })),
  LLMConfig: {}
}));

// Mock the config flags
vi.mock('../../config/flags', () => ({
  FLAGS: {
    ENABLE_AI: true
  }
}));

describe('FlowGenerationService', () => {
  let service: FlowGenerationService;

  beforeEach(() => {
    service = new FlowGenerationService();
    vi.clearAllMocks();
  });

  describe('generateFlowFromNotes', () => {
    it('should generate a flow from meeting notes', async () => {
      const notes = 'We discussed the current approval process which takes too long. Need to automate the initial review step.';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      expect(result).toBeDefined();
      expect(result.asIs).toBeDefined();
      expect(result.toBe).toBeDefined();
      expect(result.asIs.nodes).toBeInstanceOf(Array);
      expect(result.asIs.edges).toBeInstanceOf(Array);
      expect(result.toBe.nodes).toBeInstanceOf(Array);
      expect(result.toBe.edges).toBeInstanceOf(Array);
      expect(result.rationale).toBeInstanceOf(Array);
    });

    it('should handle empty notes gracefully', async () => {
      const notes = '';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      expect(result).toBeDefined();
      expect(result.asIs.nodes.length).toBeGreaterThan(0);
      expect(result.toBe.nodes.length).toBeGreaterThan(0);
    });

    it('should include proper flow structure', async () => {
      const notes = 'Current process has manual steps that could be automated';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      // Verify As-Is flow structure
      expect(result.asIs.metadata.title).toContain('Current Process');
      expect(result.asIs.metadata.lastUpdated).toBeDefined();
      
      // Verify To-Be flow structure
      expect(result.toBe.metadata.title).toContain('Optimized Process');
      expect(result.toBe.metadata.improvements).toBeInstanceOf(Array);
      expect(result.toBe.metadata.improvements.length).toBeGreaterThan(0);
      
      // Verify implementation plan
      expect(result.implementationPlan).toBeInstanceOf(Array);
      if (result.implementationPlan && result.implementationPlan.length > 0) {
        expect(result.implementationPlan[0]).toHaveProperty('phase');
        expect(result.implementationPlan[0]).toHaveProperty('tasks');
        expect(result.implementationPlan[0]).toHaveProperty('timeline');
      }
    });
  });

  describe('generateFlowFromProject', () => {
    it('should generate a flow from project data', async () => {
      const projectData = {
        name: 'Test Project',
        description: 'A test project for flow generation',
        tasks: [
          { title: 'Task 1', status: 'todo' },
          { title: 'Task 2', status: 'in_progress' }
        ],
        boards: [
          { name: 'Development Board' }
        ]
      };
      const orgId = 'org_123';

      const result = await service.generateFlowFromProject(projectData, orgId);

      expect(result).toBeDefined();
      expect(result.asIs.metadata.title).toContain('Test Project');
      expect(result.toBe.metadata.title).toContain('Test Project');
      expect(result.toBe.metadata.improvements).toBeInstanceOf(Array);
    });

    it('should handle project data without tasks', async () => {
      const projectData = {
        name: 'Empty Project',
        description: 'Project with no tasks'
      };
      const orgId = 'org_123';

      const result = await service.generateFlowFromProject(projectData, orgId);

      expect(result).toBeDefined();
      expect(result.asIs.nodes.length).toBeGreaterThan(0);
      expect(result.toBe.nodes.length).toBeGreaterThan(0);
    });

    it('should include automation suggestions in To-Be flow', async () => {
      const projectData = {
        name: 'Manual Project',
        tasks: [
          { title: 'Manual Review', status: 'todo' },
          { title: 'Manual Testing', status: 'todo' }
        ]
      };
      const orgId = 'org_123';

      const result = await service.generateFlowFromProject(projectData, orgId);

      // Check for automation indicators in To-Be flow
      const automatedNodes = result.toBe.nodes.filter(node => 
        node.metadata?.automation === true
      );
      expect(automatedNodes.length).toBeGreaterThan(0);
      
      // Check for automation-related improvements
      const improvements = result.toBe.metadata.improvements;
      const hasAutomationImprovement = improvements.some(improvement =>
        improvement.toLowerCase().includes('automat')
      );
      expect(hasAutomationImprovement).toBe(true);
    });
  });

  describe('flow validation', () => {
    it('should generate valid flow node structures', async () => {
      const notes = 'Test process flow generation';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      // Validate node structure
      result.asIs.nodes.forEach(node => {
        expect(node).toHaveProperty('id');
        expect(node).toHaveProperty('label');
        expect(node).toHaveProperty('kind');
        expect(node).toHaveProperty('position');
        expect(node.position).toHaveProperty('x');
        expect(node.position).toHaveProperty('y');
        expect(['start', 'process', 'decision', 'end', 'subprocess', 'data']).toContain(node.kind);
      });

      // Validate edge structure
      result.asIs.edges.forEach(edge => {
        expect(edge).toHaveProperty('id');
        expect(edge).toHaveProperty('from');
        expect(edge).toHaveProperty('to');
      });
    });

    it('should ensure flow connectivity', async () => {
      const notes = 'Connected process flow';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      // Check that edges reference valid node IDs
      const nodeIds = result.asIs.nodes.map(node => node.id);
      result.asIs.edges.forEach(edge => {
        expect(nodeIds).toContain(edge.from);
        expect(nodeIds).toContain(edge.to);
      });
    });

    it('should have start and end nodes', async () => {
      const notes = 'Complete process flow';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      const hasStartNode = result.asIs.nodes.some(node => node.kind === 'start');
      const hasEndNode = result.asIs.nodes.some(node => node.kind === 'end');
      
      expect(hasStartNode).toBe(true);
      expect(hasEndNode).toBe(true);
    });
  });

  describe('flow storage and retrieval', () => {
    it('should store flow and return ID', async () => {
      const mockFlowPair: FlowPair = {
        asIs: {
          nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 0, y: 0 } }],
          edges: [],
          metadata: { title: 'Test', lastUpdated: new Date().toISOString() }
        },
        toBe: {
          nodes: [{ id: '1', label: 'Start', kind: 'start', position: { x: 0, y: 0 } }],
          edges: [],
          metadata: { title: 'Test', improvements: [], lastUpdated: new Date().toISOString() }
        }
      };

      const request = {
        source: 'notes' as const,
        input: 'test',
        organizationId: 'org_123',
        userId: 'user_123'
      };

      const flowId = await service.storeFlow(mockFlowPair, request);
      
      expect(flowId).toBeDefined();
      expect(typeof flowId).toBe('string');
      expect(flowId.length).toBeGreaterThan(0);
    });

    it('should list flows for organization', async () => {
      const orgId = 'org_123';
      
      const flows = await service.listFlows(orgId);
      
      expect(flows).toBeInstanceOf(Array);
    });

    it('should list flows for specific project', async () => {
      const orgId = 'org_123';
      const projectId = 'project_123';
      
      const flows = await service.listFlows(orgId, projectId);
      
      expect(flows).toBeInstanceOf(Array);
    });
  });

  describe('error handling', () => {
    it('should handle AI service failures gracefully', async () => {
      // This test would be more meaningful with actual AI integration
      const notes = 'Test error handling';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      // Should still return a valid flow even if AI fails
      expect(result).toBeDefined();
      expect(result.asIs).toBeDefined();
      expect(result.toBe).toBeDefined();
    });

    it('should handle malformed project data', async () => {
      const projectData = null;
      const orgId = 'org_123';

      const result = await service.generateFlowFromProject(projectData, orgId);

      expect(result).toBeDefined();
      expect(result.asIs.nodes.length).toBeGreaterThan(0);
    });
  });

  describe('flow optimization analysis', () => {
    it('should identify automation opportunities', async () => {
      const notes = 'Manual approval process takes 3 days. Staff manually reviews each request.';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      // Should suggest automation in To-Be flow
      const improvements = result.toBe.metadata.improvements;
      const hasAutomation = improvements.some(improvement =>
        improvement.toLowerCase().includes('automat')
      );
      expect(hasAutomation).toBe(true);
    });

    it('should provide estimated savings', async () => {
      const notes = 'Current process is slow and expensive';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      if (result.toBe.metadata.estimatedSavings) {
        expect(result.toBe.metadata.estimatedSavings.timeReduction).toBeDefined();
        expect(result.toBe.metadata.estimatedSavings.costSavings).toBeDefined();
        expect(result.toBe.metadata.estimatedSavings.qualityImprovement).toBeDefined();
      }
    });

    it('should provide implementation guidance', async () => {
      const notes = 'Need to optimize our workflow';
      const orgId = 'org_123';

      const result = await service.generateFlowFromNotes(notes, orgId);

      expect(result.implementationPlan).toBeDefined();
      if (result.implementationPlan && result.implementationPlan.length > 0) {
        const phase = result.implementationPlan[0];
        expect(phase.phase).toBeDefined();
        expect(phase.tasks).toBeInstanceOf(Array);
        expect(phase.timeline).toBeDefined();
        expect(phase.dependencies).toBeInstanceOf(Array);
      }
    });
  });
});