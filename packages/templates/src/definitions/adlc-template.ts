/**
 * Agent Design & Lifecycle (ADLC) Template Definition
 */

import { TemplateDefinition, TemplateSection } from '../types';

export const ADLC_SECTIONS: TemplateSection[] = [
  {
    id: 'problem-frame',
    title: 'Problem Frame',
    order: 1,
    mandatory: true,
    contentType: 'text',
    description: 'Clear definition of the problem the agent will solve',
    validationRules: [
      { type: 'required', message: 'Problem frame is required' }
    ]
  },
  {
    id: 'agent-roles',
    title: 'Agent Roles and Responsibilities',
    order: 2,
    mandatory: true,
    contentType: 'mixed',
    description: 'Defined roles and responsibilities for the AI agent'
  },
  {
    id: 'tool-schema',
    title: 'Tool Schema',
    order: 3,
    mandatory: true,
    contentType: 'mixed',
    description: 'Available tools and their specifications',
    subsections: [
      {
        id: 'tool-definitions',
        title: 'Tool Definitions',
        order: 1,
        mandatory: true,
        contentType: 'table'
      },
      {
        id: 'tool-usage-patterns',
        title: 'Tool Usage Patterns',
        order: 2,
        mandatory: true,
        contentType: 'text'
      }
    ]
  },
  {
    id: 'knowledge-policy',
    title: 'Knowledge Policy',
    order: 4,
    mandatory: true,
    contentType: 'mixed',
    description: 'Knowledge sources and retrieval strategies',
    subsections: [
      {
        id: 'knowledge-sources',
        title: 'Knowledge Sources',
        order: 1,
        mandatory: true,
        contentType: 'list'
      },
      {
        id: 'retrieval-strategy',
        title: 'Retrieval Strategy',
        order: 2,
        mandatory: true,
        contentType: 'text'
      }
    ]
  },
  {
    id: 'guardrails',
    title: 'Guardrails and Constraints',
    order: 5,
    mandatory: true,
    contentType: 'list',
    description: 'Safety constraints and operational boundaries'
  },
  {
    id: 'autonomy-tier',
    title: 'Autonomy Tier',
    order: 6,
    mandatory: true,
    contentType: 'text',
    description: 'Level of autonomy and human-in-the-loop requirements'
  },
  {
    id: 'reasoning-strategy',
    title: 'Reasoning Strategy',
    order: 7,
    mandatory: true,
    contentType: 'mixed',
    description: 'Agent reasoning approach and decision-making logic',
    subsections: [
      {
        id: 'reasoning-approach',
        title: 'Reasoning Approach',
        order: 1,
        mandatory: true,
        contentType: 'text'
      },
      {
        id: 'prompt-templates',
        title: 'Prompt Templates',
        order: 2,
        mandatory: true,
        contentType: 'text'
      }
    ]
  },
  {
    id: 'kpis-metrics',
    title: 'KPIs and Success Metrics',
    order: 8,
    mandatory: true,
    contentType: 'table',
    description: 'Measurable success criteria for the agent'
  },
  {
    id: 'failure-modes',
    title: 'Failure Modes and Recovery',
    order: 9,
    mandatory: true,
    contentType: 'table',
    description: 'Potential failure scenarios and recovery strategies'
  },
  {
    id: 'compliance-governance',
    title: 'Compliance and Governance',
    order: 10,
    mandatory: true,
    contentType: 'mixed',
    description: 'Regulatory compliance and governance requirements',
    subsections: [
      {
        id: 'compliance-requirements',
        title: 'Compliance Requirements',
        order: 1,
        mandatory: true,
        contentType: 'list'
      },
      {
        id: 'audit-logging',
        title: 'Audit Logging',
        order: 2,
        mandatory: true,
        contentType: 'text'
      }
    ]
  },
  {
    id: 'testing-validation',
    title: 'Testing and Validation',
    order: 11,
    mandatory: true,
    contentType: 'mixed',
    description: 'Testing strategy and validation criteria'
  },
  {
    id: 'deployment-monitoring',
    title: 'Deployment and Monitoring',
    order: 12,
    mandatory: true,
    contentType: 'text',
    description: 'Deployment strategy and ongoing monitoring'
  }
];

export const ADLC_TEMPLATE: TemplateDefinition = {
  id: 'adlc-default-v1',
  name: 'Agent Design & Lifecycle Document',
  type: 'ADLC',
  version: '1.0.0',
  description: 'Standard Agent Design & Lifecycle template for AI agent specifications and governance',
  sections: ADLC_SECTIONS,
  metadata: {
    isDefault: true,
    isPublic: true,
    tags: ['agent', 'ai', 'governance', 'lifecycle']
  },
  createdAt: new Date(),
  updatedAt: new Date()
};
