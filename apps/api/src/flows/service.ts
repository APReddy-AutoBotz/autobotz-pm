import { FlowNode, FlowEdge, FlowPair, FlowGenerationRequest, ProcessFlow } from './types';
import { makeLLM, LLMConfig } from '../ai/providers/llm';
import { FLAGS } from '../config/flags';

export class FlowGenerationService {
  private llm: any = null;

  constructor() {
    if (FLAGS.ENABLE_AI && process.env.AI_PROVIDER) {
      try {
        const config: LLMConfig = {
          provider: process.env.AI_PROVIDER as any,
          apiKey: process.env.AI_API_KEY || '',
          baseUrl: process.env.AI_BASE_URL,
          model: process.env.AI_MODEL || 'gpt-3.5-turbo',
          orgId: process.env.AI_ORG_ID,
          azureDeployment: process.env.AZURE_DEPLOYMENT
        };
        this.llm = makeLLM(config);
      } catch (error) {
        console.warn('Failed to initialize LLM for flow generation:', error);
      }
    }
  }

  async generateFlowFromNotes(notes: string, orgId: string): Promise<FlowPair> {
    if (!this.llm) {
      return this.generateMockFlow('Notes-based Process', notes);
    }

    const prompt = this.buildNotesFlowPrompt(notes);
    
    try {
      const response = await this.llm.complete(prompt, {
        temperature: 0.3,
        maxTokens: 2000
      });

      return this.parseFlowResponse(response, 'Notes-based Process');
    } catch (error) {
      console.error('Flow generation from notes failed:', error);
      return this.generateMockFlow('Notes-based Process', notes);
    }
  }

  async generateFlowFromProject(projectData: any, orgId: string): Promise<FlowPair> {
    if (!this.llm) {
      return this.generateMockFlowFromProject(projectData);
    }

    const prompt = this.buildProjectFlowPrompt(projectData);
    
    try {
      const response = await this.llm.complete(prompt, {
        temperature: 0.3,
        maxTokens: 2000
      });

      return this.parseFlowResponse(response, `${projectData.name} Process Flow`);
    } catch (error) {
      console.error('Flow generation from project failed:', error);
      return this.generateMockFlowFromProject(projectData);
    }
  }

  private buildNotesFlowPrompt(notes: string): string {
    return `
Analyze the following meeting notes and create both As-Is and To-Be process flows.

Notes:
${notes}

Please create a JSON response with the following structure:
{
  "asIs": {
    "nodes": [{"id": "1", "label": "Start", "kind": "start", "position": {"x": 100, "y": 100}}],
    "edges": [{"id": "e1", "from": "1", "to": "2", "label": "Begin process"}],
    "metadata": {"title": "Current Process", "description": "As-Is process flow"}
  },
  "toBe": {
    "nodes": [{"id": "1", "label": "Start", "kind": "start", "position": {"x": 100, "y": 100}}],
    "edges": [{"id": "e1", "from": "1", "to": "2", "label": "Begin optimized process"}],
    "metadata": {"title": "Optimized Process", "description": "To-Be process flow", "improvements": ["Automation", "Reduced steps"]}
  },
  "rationale": ["Identified bottlenecks", "Automation opportunities"],
  "implementationPlan": [{"phase": "Phase 1", "tasks": ["Task 1"], "timeline": "2 weeks", "dependencies": []}]
}

Focus on identifying:
1. Current process steps (As-Is)
2. Bottlenecks and inefficiencies
3. Optimization opportunities (To-Be)
4. Automation potential
5. Implementation steps
`;
  }

  private buildProjectFlowPrompt(projectData: any): string {
    const tasksInfo = projectData.tasks ? 
      projectData.tasks.map((t: any) => `- ${t.title}: ${t.status}`).join('\n') : 
      'No tasks available';

    return `
Analyze the following project data and create both As-Is and To-Be process flows.

Project: ${projectData.name}
Description: ${projectData.description || 'No description'}

Current Tasks:
${tasksInfo}

Boards: ${projectData.boards?.map((b: any) => b.name).join(', ') || 'No boards'}

Please create a JSON response showing:
1. As-Is: Current workflow based on existing tasks and boards
2. To-Be: Optimized workflow with improvements

Use the same JSON structure as before, focusing on:
- Current task flow and dependencies
- Board-based workflow stages
- Optimization opportunities
- Automation potential
`;
  }

  private parseFlowResponse(response: string, title: string): FlowPair {
    try {
      const parsed = JSON.parse(response);
      
      // Ensure required structure
      const flowPair: FlowPair = {
        asIs: {
          nodes: parsed.asIs?.nodes || [],
          edges: parsed.asIs?.edges || [],
          metadata: {
            title: parsed.asIs?.metadata?.title || `${title} - As-Is`,
            description: parsed.asIs?.metadata?.description,
            lastUpdated: new Date().toISOString()
          }
        },
        toBe: {
          nodes: parsed.toBe?.nodes || [],
          edges: parsed.toBe?.edges || [],
          metadata: {
            title: parsed.toBe?.metadata?.title || `${title} - To-Be`,
            description: parsed.toBe?.metadata?.description,
            improvements: parsed.toBe?.metadata?.improvements || [],
            estimatedSavings: parsed.toBe?.metadata?.estimatedSavings,
            lastUpdated: new Date().toISOString()
          }
        },
        rationale: parsed.rationale || [],
        implementationPlan: parsed.implementationPlan || []
      };

      return flowPair;
    } catch (error) {
      console.error('Failed to parse flow response:', error);
      return this.generateMockFlow(title, response);
    }
  }

  private generateMockFlow(title: string, input: string): FlowPair {
    const baseNodes: FlowNode[] = [
      { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
      { id: '2', label: 'Process Input', kind: 'process', position: { x: 300, y: 100 } },
      { id: '3', label: 'Review Required?', kind: 'decision', position: { x: 500, y: 100 } },
      { id: '4', label: 'Manual Review', kind: 'process', position: { x: 500, y: 250 } },
      { id: '5', label: 'Complete', kind: 'end', position: { x: 700, y: 100 } }
    ];

    const baseEdges: FlowEdge[] = [
      { id: 'e1', from: '1', to: '2', label: 'Begin' },
      { id: 'e2', from: '2', to: '3', label: 'Process' },
      { id: 'e3', from: '3', to: '4', label: 'Yes', condition: 'review_required' },
      { id: 'e4', from: '3', to: '5', label: 'No', condition: 'no_review' },
      { id: 'e5', from: '4', to: '5', label: 'Approved' }
    ];

    // To-Be flow with automation
    const optimizedNodes: FlowNode[] = [
      { id: '1', label: 'Start', kind: 'start', position: { x: 100, y: 100 } },
      { id: '2', label: 'Auto-Process Input', kind: 'process', position: { x: 300, y: 100 }, metadata: { automation: true } },
      { id: '3', label: 'AI Review', kind: 'process', position: { x: 500, y: 100 }, metadata: { automation: true } },
      { id: '4', label: 'Complete', kind: 'end', position: { x: 700, y: 100 } }
    ];

    const optimizedEdges: FlowEdge[] = [
      { id: 'e1', from: '1', to: '2', label: 'Begin' },
      { id: 'e2', from: '2', to: '3', label: 'Auto-process' },
      { id: 'e3', from: '3', to: '4', label: 'AI Approved' }
    ];

    return {
      asIs: {
        nodes: baseNodes,
        edges: baseEdges,
        metadata: {
          title: `${title} - Current Process`,
          description: 'Current manual process flow',
          lastUpdated: new Date().toISOString()
        }
      },
      toBe: {
        nodes: optimizedNodes,
        edges: optimizedEdges,
        metadata: {
          title: `${title} - Optimized Process`,
          description: 'Automated and optimized process flow',
          improvements: ['Automated processing', 'AI-powered review', 'Reduced manual steps'],
          estimatedSavings: {
            timeReduction: '60%',
            costSavings: '40%',
            qualityImprovement: '25%'
          },
          lastUpdated: new Date().toISOString()
        }
      },
      rationale: [
        'Identified manual bottlenecks in current process',
        'Automation opportunities for routine tasks',
        'AI can handle standard review cases'
      ],
      implementationPlan: [
        {
          phase: 'Phase 1: Automation Setup',
          tasks: ['Implement auto-processing', 'Set up AI review system'],
          timeline: '4 weeks',
          dependencies: ['AI system configuration']
        },
        {
          phase: 'Phase 2: Testing & Rollout',
          tasks: ['Test automated flow', 'Train users', 'Full deployment'],
          timeline: '2 weeks',
          dependencies: ['Phase 1 completion']
        }
      ]
    };
  }

  private generateMockFlowFromProject(projectData: any): FlowPair {
    const projectName = projectData?.name || 'Project';
    
    // Generate As-Is based on current project structure
    const asIsNodes: FlowNode[] = [
      { id: '1', label: 'Project Start', kind: 'start', position: { x: 100, y: 100 } },
      { id: '2', label: 'Planning', kind: 'process', position: { x: 300, y: 100 } },
      { id: '3', label: 'Task Assignment', kind: 'process', position: { x: 500, y: 100 } },
      { id: '4', label: 'Development', kind: 'process', position: { x: 700, y: 100 } },
      { id: '5', label: 'Manual Review', kind: 'process', position: { x: 900, y: 100 } },
      { id: '6', label: 'Project Complete', kind: 'end', position: { x: 1100, y: 100 } }
    ];

    const asIsEdges: FlowEdge[] = [
      { id: 'e1', from: '1', to: '2', label: 'Initialize' },
      { id: 'e2', from: '2', to: '3', label: 'Plan Ready' },
      { id: 'e3', from: '3', to: '4', label: 'Tasks Assigned' },
      { id: 'e4', from: '4', to: '5', label: 'Dev Complete' },
      { id: 'e5', from: '5', to: '6', label: 'Approved' }
    ];

    // Generate To-Be with optimizations
    const toBeNodes: FlowNode[] = [
      { id: '1', label: 'Project Start', kind: 'start', position: { x: 100, y: 100 } },
      { id: '2', label: 'AI-Assisted Planning', kind: 'process', position: { x: 300, y: 100 }, metadata: { automation: true } },
      { id: '3', label: 'Auto Task Assignment', kind: 'process', position: { x: 500, y: 100 }, metadata: { automation: true } },
      { id: '4', label: 'Parallel Development', kind: 'process', position: { x: 700, y: 100 } },
      { id: '5', label: 'Automated Testing', kind: 'process', position: { x: 900, y: 100 }, metadata: { automation: true } },
      { id: '6', label: 'Project Complete', kind: 'end', position: { x: 1100, y: 100 } }
    ];

    const toBeEdges: FlowEdge[] = [
      { id: 'e1', from: '1', to: '2', label: 'Initialize' },
      { id: 'e2', from: '2', to: '3', label: 'AI Plan Ready' },
      { id: 'e3', from: '3', to: '4', label: 'Auto-Assigned' },
      { id: 'e4', from: '4', to: '5', label: 'Dev Complete' },
      { id: 'e5', from: '5', to: '6', label: 'Tests Pass' }
    ];

    return {
      asIs: {
        nodes: asIsNodes,
        edges: asIsEdges,
        metadata: {
          title: `${projectName} - Current Workflow`,
          description: 'Current project management workflow',
          lastUpdated: new Date().toISOString()
        }
      },
      toBe: {
        nodes: toBeNodes,
        edges: toBeEdges,
        metadata: {
          title: `${projectName} - Optimized Workflow`,
          description: 'AI-enhanced project management workflow',
          improvements: [
            'AI-assisted planning and estimation',
            'Automated task assignment based on skills',
            'Parallel development workflows',
            'Automated testing and validation'
          ],
          estimatedSavings: {
            timeReduction: '45%',
            costSavings: '30%',
            qualityImprovement: '35%'
          },
          lastUpdated: new Date().toISOString()
        }
      },
      rationale: [
        'Current workflow has manual bottlenecks in planning and assignment',
        'Sequential development creates delays',
        'Manual testing is time-consuming and error-prone'
      ],
      implementationPlan: [
        {
          phase: 'Phase 1: AI Integration',
          tasks: ['Implement AI planning assistant', 'Set up skill-based assignment'],
          timeline: '6 weeks',
          dependencies: ['AI system setup']
        },
        {
          phase: 'Phase 2: Workflow Optimization',
          tasks: ['Enable parallel workflows', 'Implement automated testing'],
          timeline: '4 weeks',
          dependencies: ['Phase 1 completion']
        }
      ]
    };
  }

  async storeFlow(flowPair: FlowPair, request: FlowGenerationRequest): Promise<string> {
    // In a real implementation, this would store to database
    // For now, return a mock ID
    const flowId = `flow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log(`Storing flow ${flowId} for org ${request.organizationId}`);
    
    return flowId;
  }

  async getFlow(flowId: string, orgId: string): Promise<FlowPair | null> {
    // In a real implementation, this would retrieve from database
    // For now, return null to indicate not found
    console.log(`Retrieving flow ${flowId} for org ${orgId}`);
    return null;
  }

  async listFlows(orgId: string, projectId?: string): Promise<ProcessFlow[]> {
    // In a real implementation, this would query database
    // For now, return empty array
    console.log(`Listing flows for org ${orgId}, project ${projectId}`);
    return [];
  }
}