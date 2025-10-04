import { LLM, LLMConfig, LLMResponse, LLMCompletionOptions, GeneratedDoc, FlowPair, TaskSuggestion } from './llm.js';

export class MockAIProvider extends LLM {
  private delay: number;

  constructor(config: LLMConfig) {
    super(config);
    this.delay = parseInt(process.env.MOCK_AI_DELAY || '500'); // Simulate API delay
  }

  async complete(prompt: string, opts: LLMCompletionOptions = {}): Promise<LLMResponse> {
    await this.simulateDelay();

    const mockContent = this.generateMockResponse(prompt, opts);
    const tokenCount = this.estimateTokens(prompt + mockContent);

    return {
      content: mockContent,
      usage: {
        promptTokens: this.estimateTokens(prompt),
        completionTokens: this.estimateTokens(mockContent),
        totalTokens: tokenCount,
      },
      model: 'mock-gpt-3.5-turbo',
      finishReason: 'stop',
    };
  }

  async generateDocument(type: 'BRD' | 'PDD' | 'PRD', notes: string, hints: string[] = []): Promise<GeneratedDoc> {
    await this.simulateDelay();

    const mockDoc = this.createMockDocument(type, notes, hints);
    return mockDoc;
  }

  async generateFlow(source: 'notes' | 'project', input: string): Promise<FlowPair> {
    await this.simulateDelay();

    return {
      asIs: {
        nodes: [
          { id: '1', label: 'Start', type: 'start', position: { x: 100, y: 50 } },
          { id: '2', label: 'Manual Review', type: 'process', position: { x: 100, y: 150 } },
          { id: '3', label: 'Approval Required?', type: 'decision', position: { x: 100, y: 250 } },
          { id: '4', label: 'Get Approval', type: 'process', position: { x: 50, y: 350 } },
          { id: '5', label: 'Process Request', type: 'process', position: { x: 150, y: 350 } },
          { id: '6', label: 'End', type: 'end', position: { x: 100, y: 450 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: '' },
          { id: 'e2', from: '2', to: '3', label: '' },
          { id: 'e3', from: '3', to: '4', label: 'Yes' },
          { id: 'e4', from: '3', to: '5', label: 'No' },
          { id: 'e5', from: '4', to: '5', label: '' },
          { id: 'e6', from: '5', to: '6', label: '' }
        ]
      },
      toBe: {
        nodes: [
          { id: '1', label: 'Start', type: 'start', position: { x: 100, y: 50 } },
          { id: '2', label: 'Automated Validation', type: 'process', position: { x: 100, y: 150 } },
          { id: '3', label: 'Auto-Approve if Valid', type: 'process', position: { x: 100, y: 250 } },
          { id: '4', label: 'Process Request', type: 'process', position: { x: 100, y: 350 } },
          { id: '5', label: 'End', type: 'end', position: { x: 100, y: 450 } }
        ],
        edges: [
          { id: 'e1', from: '1', to: '2', label: '' },
          { id: 'e2', from: '2', to: '3', label: '' },
          { id: 'e3', from: '3', to: '4', label: '' },
          { id: 'e4', from: '4', to: '5', label: '' }
        ]
      },
      improvements: [
        'Automated validation reduces manual review time by 80%',
        'Auto-approval for standard requests eliminates bottlenecks',
        'Streamlined process reduces total cycle time from 3 days to 2 hours'
      ]
    };
  }

  async extractTasks(specification: string): Promise<TaskSuggestion[]> {
    await this.simulateDelay();

    return [
      {
        title: 'Set up project structure',
        description: 'Create the basic project structure with necessary folders and configuration files',
        priority: 'high',
        estimatedHours: 4
      },
      {
        title: 'Implement core functionality',
        description: 'Build the main features as specified in the requirements',
        priority: 'high',
        estimatedHours: 16
      },
      {
        title: 'Add error handling',
        description: 'Implement comprehensive error handling and validation',
        priority: 'medium',
        estimatedHours: 8
      },
      {
        title: 'Write unit tests',
        description: 'Create unit tests for all core functionality',
        priority: 'medium',
        estimatedHours: 12
      },
      {
        title: 'Create documentation',
        description: 'Write user documentation and API documentation',
        priority: 'low',
        estimatedHours: 6
      }
    ];
  }

  private async simulateDelay(): Promise<void> {
    if (this.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.delay));
    }
  }

  private generateMockResponse(prompt: string, opts: LLMCompletionOptions): string {
    const responses = [
      'This is a mock AI response generated for testing purposes.',
      'Mock AI provider is working correctly. This response simulates real AI behavior.',
      'Generated mock content based on your prompt. In production, this would be replaced with actual AI responses.',
      'Mock response: The AI system is functioning as expected in development mode.'
    ];

    // Simple logic to vary responses based on prompt content
    if (prompt.toLowerCase().includes('document')) {
      return 'Mock document generation response. This would contain structured document content in production.';
    }
    if (prompt.toLowerCase().includes('flow')) {
      return 'Mock flow generation response. This would contain process flow data in production.';
    }
    if (prompt.toLowerCase().includes('task')) {
      return 'Mock task extraction response. This would contain extracted tasks in production.';
    }

    return responses[Math.floor(Math.random() * responses.length)];
  }

  private createMockDocument(type: 'BRD' | 'PDD' | 'PRD', notes: string, hints: string[]): GeneratedDoc {
    const titles = {
      BRD: 'Mock Business Requirements Document',
      PDD: 'Mock Process Definition Document',
      PRD: 'Mock Product Requirements Document'
    };

    const sections = {
      BRD: [
        { id: '1', title: 'Executive Summary', body: 'This is a mock executive summary for the business requirements document.' },
        { id: '2', title: 'Business Objectives', body: 'Mock business objectives section with key goals and success metrics.' },
        { id: '3', title: 'Functional Requirements', body: 'Mock functional requirements detailing what the system should do.' },
        { id: '4', title: 'Non-Functional Requirements', body: 'Mock non-functional requirements covering performance, security, and usability.' }
      ],
      PDD: [
        { id: '1', title: 'Process Overview', body: 'This is a mock process overview describing the current state.' },
        { id: '2', title: 'Current Process Flow', body: 'Mock description of the existing process with identified pain points.' },
        { id: '3', title: 'Proposed Improvements', body: 'Mock recommendations for process optimization and automation.' },
        { id: '4', title: 'Implementation Plan', body: 'Mock implementation timeline and resource requirements.' }
      ],
      PRD: [
        { id: '1', title: 'Product Vision', body: 'This is a mock product vision statement and strategic goals.' },
        { id: '2', title: 'User Stories', body: 'Mock user stories describing key user interactions and needs.' },
        { id: '3', title: 'Feature Specifications', body: 'Mock detailed feature specifications with acceptance criteria.' },
        { id: '4', title: 'Technical Requirements', body: 'Mock technical requirements and system architecture considerations.' }
      ]
    };

    return {
      type,
      title: titles[type],
      content: `Mock ${type} content generated from notes: ${notes.substring(0, 100)}...`,
      sections: sections[type],
      extractedTasks: [
        {
          title: `Implement ${type} requirements`,
          description: `Mock task to implement the requirements defined in this ${type}`,
          priority: 'high'
        },
        {
          title: 'Review and validate',
          description: 'Mock task to review and validate the implementation',
          priority: 'medium'
        }
      ]
    };
  }

  private estimateTokens(text: string): number {
    // Rough estimation: ~4 characters per token
    return Math.ceil(text.length / 4);
  }
}