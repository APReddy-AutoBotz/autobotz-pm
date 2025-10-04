/**
 * Process Design Document (PDD) Template Definition
 */

import { TemplateDefinition, TemplateSection } from '../types';

export const PDD_SECTIONS: TemplateSection[] = [
  {
    id: 'process-overview',
    title: 'Process Overview',
    order: 1,
    mandatory: true,
    contentType: 'text',
    description: 'High-level description of the business process',
    validationRules: [
      { type: 'required', message: 'Process overview is required' }
    ]
  },
  {
    id: 'applications-systems',
    title: 'Applications and Systems',
    order: 2,
    mandatory: true,
    contentType: 'table',
    description: 'List of applications and systems involved in the process'
  },
  {
    id: 'process-steps',
    title: 'Detailed Process Steps',
    order: 3,
    mandatory: true,
    contentType: 'mixed',
    description: 'Step-by-step breakdown of the process',
    subsections: []
  },
  {
    id: 'business-rules',
    title: 'Business Rules',
    order: 4,
    mandatory: true,
    contentType: 'list',
    description: 'Business rules governing the process'
  },
  {
    id: 'exception-handling',
    title: 'Exception Handling',
    order: 5,
    mandatory: true,
    contentType: 'table',
    description: 'Exception scenarios and handling procedures'
  },
  {
    id: 'data-inputs',
    title: 'Data Inputs',
    order: 6,
    mandatory: true,
    contentType: 'table',
    description: 'Input data requirements and sources'
  },
  {
    id: 'data-outputs',
    title: 'Data Outputs',
    order: 7,
    mandatory: true,
    contentType: 'table',
    description: 'Output data and destinations'
  },
  {
    id: 'security-compliance',
    title: 'Security and Compliance',
    order: 8,
    mandatory: true,
    contentType: 'mixed',
    description: 'Security requirements and compliance considerations'
  },
  {
    id: 'performance-requirements',
    title: 'Performance Requirements',
    order: 9,
    mandatory: true,
    contentType: 'table',
    description: 'Performance metrics and SLAs'
  },
  {
    id: 'error-recovery',
    title: 'Error Recovery',
    order: 10,
    mandatory: true,
    contentType: 'text',
    description: 'Error handling and recovery procedures'
  },
  {
    id: 'process-flow-diagram',
    title: 'Process Flow Diagram',
    order: 11,
    mandatory: true,
    contentType: 'diagram',
    description: 'Visual representation of the process flow'
  },
  {
    id: 'automation-opportunities',
    title: 'Automation Opportunities',
    order: 12,
    mandatory: false,
    contentType: 'list',
    description: 'Identified opportunities for automation'
  }
];

export const PDD_TEMPLATE: TemplateDefinition = {
  id: 'pdd-default-v1',
  name: 'Process Design Document',
  type: 'PDD',
  version: '1.0.0',
  description: 'Standard Process Design Document template for documenting business processes and automation',
  sections: PDD_SECTIONS,
  metadata: {
    isDefault: true,
    isPublic: true,
    tags: ['process', 'automation', 'rpa']
  },
  createdAt: new Date(),
  updatedAt: new Date()
};
