/**
 * Business Requirements Document (BRD) Template Definition
 */

import { TemplateDefinition, TemplateSection } from '../types';

export const BRD_SECTIONS: TemplateSection[] = [
  {
    id: 'executive-summary',
    title: 'Executive Summary',
    order: 1,
    mandatory: true,
    contentType: 'text',
    description: 'High-level overview of the business need and proposed solution',
    placeholder: 'Provide a concise summary of the business problem, proposed solution, and expected benefits.',
    validationRules: [
      { type: 'required', message: 'Executive summary is required' },
      { type: 'minLength', value: 100, message: 'Executive summary must be at least 100 characters' }
    ]
  },
  {
    id: 'problem-statement',
    title: 'Problem Statement',
    order: 2,
    mandatory: true,
    contentType: 'text',
    description: 'Clear articulation of the business problem or opportunity',
    validationRules: [
      { type: 'required', message: 'Problem statement is required' }
    ]
  },
  {
    id: 'business-objectives',
    title: 'Business Objectives',
    order: 3,
    mandatory: true,
    contentType: 'list',
    description: 'Measurable business goals and objectives',
    validationRules: [
      { type: 'required', message: 'At least one business objective is required' }
    ]
  },
  {
    id: 'stakeholders',
    title: 'Stakeholders',
    order: 4,
    mandatory: true,
    contentType: 'table',
    description: 'Key stakeholders and their roles',
    subsections: [
      {
        id: 'stakeholder-list',
        title: 'Stakeholder List',
        order: 1,
        mandatory: true,
        contentType: 'table'
      },
      {
        id: 'raci-matrix',
        title: 'RACI Matrix',
        order: 2,
        mandatory: false,
        contentType: 'table'
      }
    ]
  },
  {
    id: 'scope',
    title: 'Scope',
    order: 5,
    mandatory: true,
    contentType: 'mixed',
    subsections: [
      {
        id: 'in-scope',
        title: 'In Scope',
        order: 1,
        mandatory: true,
        contentType: 'list'
      },
      {
        id: 'out-of-scope',
        title: 'Out of Scope',
        order: 2,
        mandatory: true,
        contentType: 'list'
      }
    ]
  },
  {
    id: 'current-state',
    title: 'Current State',
    order: 6,
    mandatory: true,
    contentType: 'text',
    description: 'Description of the current business process or system'
  },
  {
    id: 'future-state',
    title: 'Future State',
    order: 7,
    mandatory: true,
    contentType: 'text',
    description: 'Vision of the desired future state'
  },
  {
    id: 'business-rules',
    title: 'Business Rules',
    order: 8,
    mandatory: true,
    contentType: 'list',
    description: 'Business rules and constraints that govern the solution'
  },
  {
    id: 'user-stories',
    title: 'User Stories',
    order: 9,
    mandatory: true,
    contentType: 'list',
    description: 'User stories with acceptance criteria'
  },
  {
    id: 'non-functional-requirements',
    title: 'Non-Functional Requirements',
    order: 10,
    mandatory: true,
    contentType: 'list',
    description: 'Performance, security, scalability, and other NFRs'
  },
  {
    id: 'risks-assumptions',
    title: 'Risks and Assumptions',
    order: 11,
    mandatory: true,
    contentType: 'mixed',
    subsections: [
      {
        id: 'risks',
        title: 'Risks',
        order: 1,
        mandatory: true,
        contentType: 'table'
      },
      {
        id: 'assumptions',
        title: 'Assumptions',
        order: 2,
        mandatory: true,
        contentType: 'list'
      }
    ]
  },
  {
    id: 'dependencies',
    title: 'Dependencies',
    order: 12,
    mandatory: false,
    contentType: 'list',
    description: 'External dependencies and prerequisites'
  },
  {
    id: 'timeline',
    title: 'Timeline',
    order: 13,
    mandatory: true,
    contentType: 'table',
    description: 'High-level project timeline and milestones'
  },
  {
    id: 'approvals',
    title: 'Approvals',
    order: 14,
    mandatory: true,
    contentType: 'table',
    description: 'Approval signatures and dates'
  }
];

export const BRD_TEMPLATE: TemplateDefinition = {
  id: 'brd-default-v1',
  name: 'Business Requirements Document',
  type: 'BRD',
  version: '1.0.0',
  description: 'Standard Business Requirements Document template for capturing business needs and requirements',
  sections: BRD_SECTIONS,
  metadata: {
    isDefault: true,
    isPublic: true,
    tags: ['business', 'requirements', 'standard']
  },
  createdAt: new Date(),
  updatedAt: new Date()
};
