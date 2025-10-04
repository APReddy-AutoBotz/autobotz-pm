/**
 * Demo AI Provider for demo mode
 * Returns realistic mock responses for AI operations
 */

import { LLM, GeneratedDoc, FlowPair, TaskSuggestion } from './types';

export class DemoAIProvider implements LLM {
  private config: any;

  constructor(config: any) {
    this.config = config;
  }

  async complete(prompt: string, opts?: {
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
  }): Promise<string> {
    // Simulate AI processing delay
    await this.delay(1000 + Math.random() * 2000);

    // Generate contextual response based on prompt content
    if (prompt.toLowerCase().includes('business requirements')) {
      return `Based on the provided context, here are the key business requirements:

1. **User Authentication**: Implement secure login and registration system
2. **Project Management**: Create, update, and manage projects with role-based access
3. **Task Tracking**: Kanban-style task management with status tracking
4. **Document Generation**: AI-powered document creation from meeting notes
5. **Process Flows**: Visual workflow representation and optimization

These requirements align with modern project management needs and provide a solid foundation for the system architecture.`;
    }

    if (prompt.toLowerCase().includes('process') && prompt.toLowerCase().includes('flow')) {
      return `Process Analysis Summary:

**Current State (As-Is):**
- Manual handoffs between team members
- Email-based status updates
- Spreadsheet tracking
- Weekly status meetings

**Future State (To-Be):**
- Automated workflow transitions
- Real-time status dashboards
- Integrated notification system
- Self-service status reporting

**Recommended Improvements:**
1. Implement automated status updates
2. Create centralized dashboard
3. Establish clear escalation paths
4. Add performance metrics tracking`;
    }

    if (prompt.toLowerCase().includes('meeting') || prompt.toLowerCase().includes('transcript')) {
      return `Meeting Summary and Action Items:

**Key Discussion Points:**
- Project timeline and milestones
- Resource allocation and team assignments
- Technical architecture decisions
- Risk assessment and mitigation strategies

**Action Items:**
1. Finalize technical specifications by end of week
2. Schedule follow-up meetings with stakeholders
3. Create detailed project timeline
4. Identify potential risks and mitigation plans

**Next Steps:**
- Review and approve requirements document
- Begin development phase planning
- Set up project tracking systems`;
    }

    // Default response
    return `Thank you for your request. In demo mode, this AI provider generates sample responses to demonstrate the system capabilities. 

Key points addressed:
- Contextual understanding of the input
- Structured response format
- Actionable insights and recommendations
- Professional tone and clarity

This demonstrates how the AI integration would work with your actual BYOK (Bring Your Own Key) configuration using OpenAI, Azure OpenAI, or other supported providers.`;
  }

  async generateDocument(
    type: 'BRD' | 'PDD' | 'PRD',
    notes: string,
    hints?: string[]
  ): Promise<GeneratedDoc> {
    // Simulate processing delay
    await this.delay(2000 + Math.random() * 3000);

    const baseDoc: GeneratedDoc = {
      type,
      title: `${type} - Demo Generated Document`,
      meta: {
        author: 'Demo AI Assistant',
        organizationId: 'demo-org',
        createdAt: new Date().toISOString(),
        version: '1.0.0'
      },
      sections: [],
      extractedTasks: []
    };

    switch (type) {
      case 'BRD':
        baseDoc.title = 'Business Requirements Document - Demo Project';
        baseDoc.sections = [
          {
            id: 'executive-summary',
            title: 'Executive Summary',
            body: 'This Business Requirements Document outlines the functional and non-functional requirements for the demo project. The system aims to improve operational efficiency and user experience through modern project management capabilities.'
          },
          {
            id: 'business-objectives',
            title: 'Business Objectives',
            body: 'The primary business objectives include: 1) Streamline project management processes, 2) Improve team collaboration and communication, 3) Provide real-time visibility into project status, 4) Reduce manual overhead and administrative tasks.'
          },
          {
            id: 'functional-requirements',
            title: 'Functional Requirements',
            body: 'The system shall provide user authentication, project creation and management, task tracking with Kanban boards, document generation capabilities, and process flow visualization.',
            bullets: [
              'User registration and authentication system',
              'Project and task management interface',
              'Real-time collaboration features',
              'Document generation from meeting notes',
              'Process flow creation and editing',
              'Reporting and analytics dashboard'
            ]
          },
          {
            id: 'non-functional-requirements',
            title: 'Non-Functional Requirements',
            body: 'Performance, security, and usability requirements for the system.',
            bullets: [
              'System response time under 2 seconds',
              'Support for 100+ concurrent users',
              'Role-based access control',
              'Data encryption at rest and in transit',
              'Mobile-responsive design',
              '99.9% uptime availability'
            ]
          }
        ];
        baseDoc.extractedTasks = [
          {
            title: 'Implement user authentication system',
            description: 'Create secure login/registration with role-based access control',
            priority: 'high',
            estimatedHours: 16
          },
          {
            title: 'Design project management interface',
            description: 'Build intuitive UI for project creation and management',
            priority: 'high',
            estimatedHours: 24
          },
          {
            title: 'Develop Kanban board functionality',
            description: 'Implement drag-and-drop task management with status tracking',
            priority: 'medium',
            estimatedHours: 20
          }
        ];
        break;

      case 'PDD':
        baseDoc.title = 'Process Definition Document - Demo Workflow';
        baseDoc.sections = [
          {
            id: 'process-overview',
            title: 'Process Overview',
            body: 'This document defines the standard workflow process for project management activities, including task creation, assignment, tracking, and completion procedures.'
          },
          {
            id: 'process-steps',
            title: 'Process Steps',
            body: 'The workflow consists of the following key steps:',
            bullets: [
              'Project initiation and setup',
              'Requirements gathering and documentation',
              'Task breakdown and assignment',
              'Development and implementation',
              'Testing and quality assurance',
              'Deployment and go-live',
              'Post-implementation review'
            ]
          },
          {
            id: 'roles-responsibilities',
            title: 'Roles and Responsibilities',
            body: 'Clear definition of roles and their associated responsibilities in the process.',
            tables: [
              {
                headers: ['Role', 'Responsibilities', 'Authority Level'],
                rows: [
                  ['Project Manager', 'Overall project coordination and planning', 'High'],
                  ['Business Analyst', 'Requirements gathering and documentation', 'Medium'],
                  ['Developer', 'Implementation and coding', 'Medium'],
                  ['QA Tester', 'Testing and quality assurance', 'Medium'],
                  ['Stakeholder', 'Requirements approval and feedback', 'High']
                ]
              }
            ]
          },
          {
            id: 'process-metrics',
            title: 'Process Metrics',
            body: 'Key performance indicators for measuring process effectiveness.',
            bullets: [
              'Cycle time from initiation to completion',
              'Task completion rate and velocity',
              'Quality metrics and defect rates',
              'Stakeholder satisfaction scores',
              'Resource utilization efficiency'
            ]
          }
        ];
        break;

      case 'PRD':
        baseDoc.title = 'Product Requirements Document - Demo Feature';
        baseDoc.sections = [
          {
            id: 'product-overview',
            title: 'Product Overview',
            body: 'This PRD outlines the requirements for the demo project management platform, focusing on core features that enable efficient project tracking and team collaboration.'
          },
          {
            id: 'user-stories',
            title: 'User Stories',
            body: 'Key user stories that define the product functionality:',
            bullets: [
              'As a project manager, I want to create and manage projects so that I can organize work effectively',
              'As a team member, I want to view and update task status so that I can track my progress',
              'As a stakeholder, I want to generate reports so that I can monitor project health',
              'As a business analyst, I want to create documents from meeting notes so that I can capture requirements efficiently'
            ]
          },
          {
            id: 'feature-requirements',
            title: 'Feature Requirements',
            body: 'Detailed feature specifications and acceptance criteria.',
            bullets: [
              'Project dashboard with real-time status updates',
              'Kanban board with drag-and-drop functionality',
              'Document generation with AI assistance',
              'Process flow visualization and editing',
              'User management and role-based permissions',
              'Integration with external tools and APIs'
            ]
          },
          {
            id: 'success-metrics',
            title: 'Success Metrics',
            body: 'Metrics to measure product success and user adoption.',
            bullets: [
              'User engagement and daily active users',
              'Task completion rates and velocity',
              'Document generation usage and quality',
              'User satisfaction and NPS scores',
              'System performance and reliability'
            ]
          }
        ];
        baseDoc.acceptanceCriteria = [
          'Users can create and manage projects with appropriate permissions',
          'Task status updates are reflected in real-time across all users',
          'Document generation produces high-quality, structured output',
          'System maintains sub-2 second response times under normal load',
          'All user actions are properly audited and logged'
        ];
        break;
    }

    return baseDoc;
  }

  async generateFlow(source: 'notes' | 'project', input: string): Promise<FlowPair> {
    // Simulate processing delay
    await this.delay(1500 + Math.random() * 2500);

    if (source === 'notes') {
      return {
        asIs: {
          nodes: [
            { id: 'start', label: 'Process Start', kind: 'start', position: { x: 100, y: 100 } },
            { id: 'input', label: 'Gather Input', kind: 'process', position: { x: 250, y: 100 } },
            { id: 'review', label: 'Manual Review', kind: 'process', position: { x: 400, y: 100 } },
            { id: 'decision', label: 'Approve?', kind: 'decision', position: { x: 550, y: 100 } },
            { id: 'rework', label: 'Rework Required', kind: 'process', position: { x: 400, y: 200 } },
            { id: 'complete', label: 'Process Complete', kind: 'end', position: { x: 700, y: 100 } }
          ],
          edges: [
            { id: 'e1', from: 'start', to: 'input', label: 'Begin' },
            { id: 'e2', from: 'input', to: 'review', label: 'Submit' },
            { id: 'e3', from: 'review', to: 'decision', label: 'Review Complete' },
            { id: 'e4', from: 'decision', to: 'complete', label: 'Approved' },
            { id: 'e5', from: 'decision', to: 'rework', label: 'Rejected' },
            { id: 'e6', from: 'rework', to: 'review', label: 'Resubmit' }
          ],
          metadata: {
            title: 'Current Process (As-Is)',
            description: 'Manual process with multiple review cycles',
            lastUpdated: new Date().toISOString()
          }
        },
        toBe: {
          nodes: [
            { id: 'start', label: 'Process Start', kind: 'start', position: { x: 100, y: 100 } },
            { id: 'input', label: 'Automated Input', kind: 'process', position: { x: 250, y: 100 } },
            { id: 'validate', label: 'Auto Validation', kind: 'process', position: { x: 400, y: 100 } },
            { id: 'decision', label: 'Valid?', kind: 'decision', position: { x: 550, y: 100 } },
            { id: 'notify', label: 'Notify Stakeholders', kind: 'process', position: { x: 700, y: 100 } },
            { id: 'complete', label: 'Auto Complete', kind: 'end', position: { x: 850, y: 100 } },
            { id: 'exception', label: 'Exception Handling', kind: 'process', position: { x: 550, y: 200 } }
          ],
          edges: [
            { id: 'e1', from: 'start', to: 'input', label: 'Trigger' },
            { id: 'e2', from: 'input', to: 'validate', label: 'Process' },
            { id: 'e3', from: 'validate', to: 'decision', label: 'Check' },
            { id: 'e4', from: 'decision', to: 'notify', label: 'Valid' },
            { id: 'e5', from: 'notify', to: 'complete', label: 'Notified' },
            { id: 'e6', from: 'decision', to: 'exception', label: 'Invalid' },
            { id: 'e7', from: 'exception', to: 'input', label: 'Retry' }
          ],
          metadata: {
            title: 'Optimized Process (To-Be)',
            description: 'Automated process with exception handling',
            improvements: [
              'Automated input validation',
              'Reduced manual intervention',
              'Faster processing time',
              'Better error handling'
            ],
            estimatedSavings: {
              timeReduction: '60% faster processing',
              costSavings: '$50K annually in labor costs',
              qualityImprovement: '90% reduction in errors'
            }
          }
        },
        rationale: [
          'Current process has too many manual steps causing delays',
          'Automation can reduce errors and improve consistency',
          'Exception handling provides better error recovery',
          'Stakeholder notifications improve transparency'
        ],
        implementationPlan: [
          {
            phase: 'Phase 1: Automation Setup',
            tasks: [
              'Implement automated input processing',
              'Create validation rules engine',
              'Set up notification system'
            ],
            timeline: '4-6 weeks',
            dependencies: ['API development', 'Database schema updates']
          },
          {
            phase: 'Phase 2: Exception Handling',
            tasks: [
              'Build exception handling workflows',
              'Create error logging and monitoring',
              'Implement retry mechanisms'
            ],
            timeline: '2-3 weeks',
            dependencies: ['Phase 1 completion', 'Monitoring infrastructure']
          }
        ]
      };
    }

    // Project-based flow generation
    return {
      asIs: {
        nodes: [
          { id: 'planning', label: 'Project Planning', kind: 'start', position: { x: 100, y: 100 } },
          { id: 'requirements', label: 'Requirements Gathering', kind: 'process', position: { x: 300, y: 100 } },
          { id: 'design', label: 'System Design', kind: 'process', position: { x: 500, y: 100 } },
          { id: 'development', label: 'Development', kind: 'process', position: { x: 700, y: 100 } },
          { id: 'testing', label: 'Testing', kind: 'process', position: { x: 900, y: 100 } },
          { id: 'deployment', label: 'Deployment', kind: 'end', position: { x: 1100, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: 'planning', to: 'requirements', label: 'Start' },
          { id: 'e2', from: 'requirements', to: 'design', label: 'Complete' },
          { id: 'e3', from: 'design', to: 'development', label: 'Approved' },
          { id: 'e4', from: 'development', to: 'testing', label: 'Code Complete' },
          { id: 'e5', from: 'testing', to: 'deployment', label: 'QA Passed' }
        ],
        metadata: {
          title: 'Current Project Workflow',
          description: 'Sequential waterfall approach',
          lastUpdated: new Date().toISOString()
        }
      },
      toBe: {
        nodes: [
          { id: 'planning', label: 'Agile Planning', kind: 'start', position: { x: 100, y: 100 } },
          { id: 'sprint', label: 'Sprint Execution', kind: 'process', position: { x: 300, y: 100 } },
          { id: 'review', label: 'Sprint Review', kind: 'decision', position: { x: 500, y: 100 } },
          { id: 'retrospective', label: 'Retrospective', kind: 'process', position: { x: 700, y: 100 } },
          { id: 'release', label: 'Continuous Release', kind: 'process', position: { x: 900, y: 100 } },
          { id: 'monitor', label: 'Monitor & Improve', kind: 'end', position: { x: 1100, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: 'planning', to: 'sprint', label: 'Sprint Start' },
          { id: 'e2', from: 'sprint', to: 'review', label: 'Sprint End' },
          { id: 'e3', from: 'review', to: 'retrospective', label: 'Reviewed' },
          { id: 'e4', from: 'retrospective', to: 'release', label: 'Improved' },
          { id: 'e5', from: 'release', to: 'monitor', label: 'Deployed' },
          { id: 'e6', from: 'monitor', to: 'planning', label: 'Next Sprint' }
        ],
        metadata: {
          title: 'Agile Project Workflow',
          description: 'Iterative agile approach with continuous improvement',
          improvements: [
            'Faster feedback cycles',
            'Continuous delivery',
            'Better stakeholder engagement',
            'Adaptive planning'
          ],
          estimatedSavings: {
            timeReduction: '40% faster time to market',
            costSavings: 'Reduced rework costs',
            qualityImprovement: 'Higher customer satisfaction'
          }
        }
      },
      rationale: [
        'Waterfall approach causes long feedback cycles',
        'Agile enables faster adaptation to changes',
        'Continuous delivery reduces deployment risks',
        'Regular retrospectives drive continuous improvement'
      ]
    };
  }

  async extractTasks(specification: string): Promise<TaskSuggestion[]> {
    // Simulate processing delay
    await this.delay(1000 + Math.random() * 1500);

    return [
      {
        title: 'Set up project infrastructure',
        description: 'Initialize project repository, CI/CD pipeline, and development environment',
        priority: 'high',
        estimatedHours: 8
      },
      {
        title: 'Design database schema',
        description: 'Create entity relationship diagrams and database migration scripts',
        priority: 'high',
        estimatedHours: 12
      },
      {
        title: 'Implement user authentication',
        description: 'Build secure login, registration, and session management system',
        priority: 'high',
        estimatedHours: 16
      },
      {
        title: 'Create project management interface',
        description: 'Build UI components for project creation, editing, and management',
        priority: 'medium',
        estimatedHours: 20
      },
      {
        title: 'Develop Kanban board functionality',
        description: 'Implement drag-and-drop task management with real-time updates',
        priority: 'medium',
        estimatedHours: 24
      },
      {
        title: 'Add document generation features',
        description: 'Integrate AI-powered document creation from meeting transcripts',
        priority: 'medium',
        estimatedHours: 18
      },
      {
        title: 'Implement process flow visualization',
        description: 'Create interactive flow diagrams with editing capabilities',
        priority: 'low',
        estimatedHours: 16
      },
      {
        title: 'Set up monitoring and analytics',
        description: 'Implement logging, metrics collection, and performance monitoring',
        priority: 'low',
        estimatedHours: 10
      }
    ];
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}