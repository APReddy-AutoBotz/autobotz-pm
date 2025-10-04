/**
 * Solution Design Document (SDD) Template Definition
 */

import { TemplateDefinition, TemplateSection } from '../types';

export const SDD_SECTIONS: TemplateSection[] = [
  {
    id: 'solution-overview',
    title: 'Solution Overview',
    order: 1,
    mandatory: true,
    contentType: 'text',
    description: 'High-level overview of the technical solution',
    validationRules: [
      { type: 'required', message: 'Solution overview is required' }
    ]
  },
  {
    id: 'architecture',
    title: 'Architecture',
    order: 2,
    mandatory: true,
    contentType: 'mixed',
    description: 'System architecture and design patterns',
    subsections: [
      {
        id: 'architecture-diagram',
        title: 'Architecture Diagram',
        order: 1,
        mandatory: true,
        contentType: 'diagram'
      },
      {
        id: 'architecture-decisions',
        title: 'Architecture Decisions',
        order: 2,
        mandatory: true,
        contentType: 'list'
      }
    ]
  },
  {
    id: 'components',
    title: 'Components and Modules',
    order: 3,
    mandatory: true,
    contentType: 'mixed',
    description: 'Detailed component specifications'
  },
  {
    id: 'sequence-diagrams',
    title: 'Sequence Diagrams',
    order: 4,
    mandatory: true,
    contentType: 'diagram',
    description: 'Interaction flows between components'
  },
  {
    id: 'api-contracts',
    title: 'API Contracts',
    order: 5,
    mandatory: true,
    contentType: 'mixed',
    description: 'API specifications and contracts',
    subsections: [
      {
        id: 'rest-apis',
        title: 'REST APIs',
        order: 1,
        mandatory: false,
        contentType: 'table'
      },
      {
        id: 'graphql-schema',
        title: 'GraphQL Schema',
        order: 2,
        mandatory: false,
        contentType: 'text'
      },
      {
        id: 'message-queues',
        title: 'Message Queues',
        order: 3,
        mandatory: false,
        contentType: 'table'
      }
    ]
  },
  {
    id: 'data-model',
    title: 'Data Model',
    order: 6,
    mandatory: true,
    contentType: 'mixed',
    description: 'Database schema and data structures',
    subsections: [
      {
        id: 'entity-relationship',
        title: 'Entity Relationship Diagram',
        order: 1,
        mandatory: true,
        contentType: 'diagram'
      },
      {
        id: 'data-dictionary',
        title: 'Data Dictionary',
        order: 2,
        mandatory: true,
        contentType: 'table'
      }
    ]
  },
  {
    id: 'observability',
    title: 'Observability',
    order: 7,
    mandatory: true,
    contentType: 'mixed',
    description: 'Logging, monitoring, and alerting strategy',
    subsections: [
      {
        id: 'logging',
        title: 'Logging',
        order: 1,
        mandatory: true,
        contentType: 'text'
      },
      {
        id: 'monitoring',
        title: 'Monitoring',
        order: 2,
        mandatory: true,
        contentType: 'text'
      },
      {
        id: 'alerting',
        title: 'Alerting',
        order: 3,
        mandatory: true,
        contentType: 'table'
      }
    ]
  },
  {
    id: 'security-design',
    title: 'Security Design',
    order: 8,
    mandatory: true,
    contentType: 'mixed',
    description: 'Security architecture and controls'
  },
  {
    id: 'deployment',
    title: 'Deployment',
    order: 9,
    mandatory: true,
    contentType: 'mixed',
    description: 'Deployment architecture and strategy',
    subsections: [
      {
        id: 'deployment-diagram',
        title: 'Deployment Diagram',
        order: 1,
        mandatory: true,
        contentType: 'diagram'
      },
      {
        id: 'ci-cd-pipeline',
        title: 'CI/CD Pipeline',
        order: 2,
        mandatory: true,
        contentType: 'text'
      }
    ]
  },
  {
    id: 'scalability-performance',
    title: 'Scalability and Performance',
    order: 10,
    mandatory: true,
    contentType: 'text',
    description: 'Scalability strategy and performance considerations'
  },
  {
    id: 'disaster-recovery',
    title: 'Disaster Recovery',
    order: 11,
    mandatory: true,
    contentType: 'text',
    description: 'Backup and disaster recovery procedures'
  }
];

export const SDD_TEMPLATE: TemplateDefinition = {
  id: 'sdd-default-v1',
  name: 'Solution Design Document',
  type: 'SDD',
  version: '1.0.0',
  description: 'Standard Solution Design Document template for technical architecture and design',
  sections: SDD_SECTIONS,
  metadata: {
    isDefault: true,
    isPublic: true,
    tags: ['solution', 'architecture', 'technical']
  },
  createdAt: new Date(),
  updatedAt: new Date()
};
