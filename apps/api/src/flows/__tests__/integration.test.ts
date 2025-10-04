import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import flowRoutes from '../routes';
import { FlowGenerationService } from '../service';

// Mock dependencies
vi.mock('../../ai/providers/llm', () => ({
  makeLLM: vi.fn(() => ({
    complete: vi.fn().mockResolvedValue(JSON.stringify({
      asIs: {
        nodes: [
          { id: '1', label: 'Manual Review', kind: 'process', position: { x: 100, y: 100 } },
          { id: '2', label: 'Approval', kind: 'decision', position: { x: 300, y: 100 } }
        ],
        edges: [{ id: 'e1', from: '1', to: '2', label: 'Submit' }],
        metadata: { title: 'Current Manual Process', lastUpdated: new Date().toISOString() }
      },
      toBe: {
        nodes: [
          { id: '1', label: 'AI Review', kind: 'process', position: { x: 100, y: 100 }, metadata: { automation: true } },
          { id: '2', label: 'Auto-Approval', kind: 'process', position: { x: 300, y: 100 }, metadata: { automation: true } }
        ],
        edges: [{ id: 'e1', from: '1', to: '2', label: 'Auto-Submit' }],
        metadata: { 
          title: 'Automated Process', 
          improvements: ['AI-powered review', 'Automated approval'],
          lastUpdated: new Date().toISOString()
        }
      },
      rationale: ['Manual process is slow', 'AI can handle routine cases'],
      implementationPlan: [
        { phase: 'Setup AI', tasks: ['Configure AI model'], timeline: '2 weeks', dependencies: [] }
      ]
    }))
  })),
  LLMConfig: {}
}));

vi.mock('../../config/flags', () => ({
  FLAGS: {
    ENABLE_AI: true,
    DEMO_MODE: false
  }
}));

vi.mock('../../auth/middleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'user_123', orgId: 'org_123' };
    next();
  }
}));

const app = express();
app.use(express.json());
app.use('/api/ai/flows', flowRoutes);

describe('Flow Generation Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('End-to-End Flow Generation', () => {
    it('should complete full flow generation workflow from notes', async () => {
      const meetingNotes = `
        Meeting Notes - Process Improvement Discussion
        
        Current Issues:
        - Manual approval process takes 3-5 days
        - Staff spend 2 hours per day on routine reviews
        - 15% error rate in manual processing
        - Bottleneck during peak periods
        
        Proposed Solutions:
        - Implement AI-powered initial screening
        - Automate routine approvals under $1000
        - Add escalation for complex cases
        - Real-time dashboard for tracking
      `;

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: meetingNotes
        });

      expect(response.status).toBe(200);
      
      // Verify response structure
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('flowPair');
      expect(response.body).toHaveProperty('status', 'generated');
      expect(response.body).toHaveProperty('createdAt');
      expect(response.body).toHaveProperty('updatedAt');

      // Verify flow pair structure
      const { flowPair } = response.body;
      expect(flowPair).toHaveProperty('asIs');
      expect(flowPair).toHaveProperty('toBe');
      
      // Verify As-Is flow
      expect(flowPair.asIs).toHaveProperty('nodes');
      expect(flowPair.asIs).toHaveProperty('edges');
      expect(flowPair.asIs).toHaveProperty('metadata');
      expect(flowPair.asIs.nodes).toBeInstanceOf(Array);
      expect(flowPair.asIs.edges).toBeInstanceOf(Array);
      expect(flowPair.asIs.metadata.title).toBeDefined();

      // Verify To-Be flow
      expect(flowPair.toBe).toHaveProperty('nodes');
      expect(flowPair.toBe).toHaveProperty('edges');
      expect(flowPair.toBe).toHaveProperty('metadata');
      expect(flowPair.toBe.nodes).toBeInstanceOf(Array);
      expect(flowPair.toBe.edges).toBeInstanceOf(Array);
      expect(flowPair.toBe.metadata.improvements).toBeInstanceOf(Array);
      expect(flowPair.toBe.metadata.improvements.length).toBeGreaterThan(0);

      // Verify optimization suggestions
      expect(flowPair.rationale).toBeInstanceOf(Array);
      expect(flowPair.implementationPlan).toBeInstanceOf(Array);
    });

    it('should complete full flow generation workflow from project data', async () => {
      const projectData = {
        name: 'Customer Onboarding Project',
        description: 'Streamline new customer onboarding process',
        tasks: [
          { title: 'Collect customer information', status: 'todo', assignee: 'sales_team' },
          { title: 'Verify documentation', status: 'in_progress', assignee: 'compliance_team' },
          { title: 'Setup customer account', status: 'todo', assignee: 'ops_team' },
          { title: 'Send welcome package', status: 'todo', assignee: 'marketing_team' }
        ],
        boards: [
          { name: 'Sales Pipeline', columns: ['Lead', 'Qualified', 'Proposal', 'Closed'] },
          { name: 'Onboarding', columns: ['New', 'In Progress', 'Review', 'Complete'] }
        ]
      };

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'project',
          input: JSON.stringify(projectData),
          projectId: 'project_456'
        });

      expect(response.status).toBe(200);
      
      const { flowPair } = response.body;
      
      // Verify project-specific optimizations
      expect(flowPair.toBe.metadata.title).toContain('Customer Onboarding');
      
      // Should suggest automation for routine tasks
      const automatedNodes = flowPair.toBe.nodes.filter((node: any) => 
        node.metadata?.automation === true
      );
      expect(automatedNodes.length).toBeGreaterThan(0);

      // Should include implementation guidance
      expect(flowPair.implementationPlan).toBeInstanceOf(Array);
      if (flowPair.implementationPlan.length > 0) {
        expect(flowPair.implementationPlan[0]).toHaveProperty('phase');
        expect(flowPair.implementationPlan[0]).toHaveProperty('tasks');
        expect(flowPair.implementationPlan[0]).toHaveProperty('timeline');
      }
    });

    it('should handle complex multi-step processes', async () => {
      const complexNotes = `
        Complex Approval Workflow Analysis
        
        Current Process:
        1. Initial submission by employee
        2. Manager review (2-3 days)
        3. Department head approval (1-2 days)
        4. Finance review for budget impact (2-4 days)
        5. Legal review for compliance (3-5 days)
        6. Executive approval for amounts >$10k (1-3 days)
        7. Final processing and notification (1 day)
        
        Pain Points:
        - Total cycle time: 10-18 days
        - Multiple handoffs cause delays
        - No visibility into current status
        - Duplicate reviews for similar requests
        - Manual routing decisions
        
        Improvement Ideas:
        - Parallel review processes where possible
        - AI-powered routing based on request type
        - Automated approvals for routine requests
        - Real-time status tracking
        - Smart escalation rules
      `;

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: complexNotes
        });

      expect(response.status).toBe(200);
      
      const { flowPair } = response.body;
      
      // Should have multiple process nodes
      expect(flowPair.asIs.nodes.length).toBeGreaterThan(3);
      expect(flowPair.toBe.nodes.length).toBeGreaterThan(0);
      
      // Should suggest significant improvements
      expect(flowPair.toBe.metadata.improvements.length).toBeGreaterThan(2);
      
      // Should include estimated savings
      if (flowPair.toBe.metadata.estimatedSavings) {
        expect(flowPair.toBe.metadata.estimatedSavings.timeReduction).toBeDefined();
        expect(flowPair.toBe.metadata.estimatedSavings.costSavings).toBeDefined();
      }
    });
  });

  describe('Flow Retrieval and Management', () => {
    it('should store and retrieve generated flows', async () => {
      // First, generate a flow
      const generateResponse = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: 'Simple process for testing storage'
        });

      expect(generateResponse.status).toBe(200);
      const flowId = generateResponse.body.id;

      // Mock the service to return the flow for retrieval
      const mockService = vi.mocked(FlowGenerationService);
      mockService.prototype.getFlow = vi.fn().mockResolvedValue(generateResponse.body.flowPair);

      // Then, retrieve the flow
      const retrieveResponse = await request(app)
        .get(`/api/ai/flows/${flowId}`);

      expect(retrieveResponse.status).toBe(200);
      expect(retrieveResponse.body.id).toBe(flowId);
      expect(retrieveResponse.body.flowPair).toBeDefined();
    });

    it('should list flows for organization', async () => {
      const mockFlows = [
        {
          id: 'flow_1',
          name: 'Approval Process Flow',
          type: 'as-is-to-be',
          asIsFlow: [],
          toBeFlow: [],
          rationale: [],
          authorId: 'user_123',
          orgId: 'org_123',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'flow_2',
          name: 'Onboarding Process Flow',
          type: 'as-is-to-be',
          asIsFlow: [],
          toBeFlow: [],
          rationale: [],
          projectId: 'project_456',
          authorId: 'user_123',
          orgId: 'org_123',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      const mockService = vi.mocked(FlowGenerationService);
      mockService.prototype.listFlows = vi.fn().mockResolvedValue(mockFlows);

      const response = await request(app)
        .get('/api/ai/flows');

      expect(response.status).toBe(200);
      expect(response.body.flows).toEqual(mockFlows);
      expect(response.body.total).toBe(2);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle malformed input gracefully', async () => {
      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: 'Very short input'
        });

      // Should still generate a flow, even with minimal input
      expect(response.status).toBe(200);
      expect(response.body.flowPair).toBeDefined();
    });

    it('should handle AI service failures', async () => {
      // Mock AI service to fail
      vi.doMock('../../ai/providers/llm', () => ({
        makeLLM: vi.fn(() => ({
          complete: vi.fn().mockRejectedValue(new Error('AI service unavailable'))
        })),
        LLMConfig: {}
      }));

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: 'Test input for AI failure scenario'
        });

      // Should fall back to mock flow generation
      expect(response.status).toBe(200);
      expect(response.body.flowPair).toBeDefined();
      expect(response.body.flowPair.asIs.nodes.length).toBeGreaterThan(0);
      expect(response.body.flowPair.toBe.nodes.length).toBeGreaterThan(0);
    });

    it('should validate organization scoping', async () => {
      // Mock auth middleware with different org
      vi.doMock('../../auth/middleware', () => ({
        authMiddleware: (req: any, res: any, next: any) => {
          req.user = { id: 'user_456', orgId: 'org_456' };
          next();
        }
      }));

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: 'Test organization scoping'
        });

      expect(response.status).toBe(200);
      // Flow should be generated for the correct organization
      expect(response.body.flowPair).toBeDefined();
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle concurrent flow generation requests', async () => {
      const requests = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/ai/flows/generate')
          .send({
            source: 'notes',
            input: `Concurrent test input ${i + 1}`
          })
      );

      const responses = await Promise.all(requests);

      responses.forEach((response, index) => {
        expect(response.status).toBe(200);
        expect(response.body.id).toBeDefined();
        expect(response.body.flowPair).toBeDefined();
      });

      // Each should have unique IDs
      const ids = responses.map(r => r.body.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should handle large input data', async () => {
      const largeInput = Array.from({ length: 100 }, (_, i) =>
        `Process step ${i + 1}: This is a detailed description of a complex process step that involves multiple stakeholders and decision points.`
      ).join('\n');

      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: largeInput
        });

      expect(response.status).toBe(200);
      expect(response.body.flowPair).toBeDefined();
      
      // Should still generate meaningful flows even with large input
      expect(response.body.flowPair.asIs.nodes.length).toBeGreaterThan(0);
      expect(response.body.flowPair.toBe.nodes.length).toBeGreaterThan(0);
    });
  });
});