/**
 * Product Requirements Document (PRD) Template Definition
 */

import { TemplateDefinition, TemplateSection } from '../types';

export const PRD_SECTIONS: TemplateSection[] = [
  {
    id: 'product-vision',
    title: 'Product Vision',
    order: 1,
    mandatory: true,
    contentType: 'text',
    description: 'Overall vision and strategic direction for the product',
    validationRules: [
      { type: 'required', message: 'Product vision is required' }
    ]
  },
  {
    id: 'target-audience',
    title: 'Target Audience & Personas',
    order: 2,
    mandatory: true,
    contentType: 'mixed',
    description: 'User personas and target market segments'
  },
  {
    id: 'goals-success-metrics',
    title: 'Goals and Success Metrics',
    order: 3,
    mandatory: true,
    contentType: 'table',
    description: 'Measurable goals and KPIs for product success'
  },
  {
    id: 'feature-overview',
    title: 'Feature Overview',
    order: 4,
    mandatory: true,
    contentType: 'list',
    description: 'High-level list of product features and capabilities'
  },
  {
    id: 'detailed-requirements',
    title: 'Detailed Requirements',
    order: 5,
    mandatory: true,
    contentType: 'mixed',
    description: 'Detailed functional requirements organized by feature',
    subsections: []
  },
  {
    id: 'user-flows',
    title: 'User Flows',
    order: 6,
    mandatory: true,
    contentType: 'diagram',
    description: 'Key user journeys and interaction flows'
  },
  {
    id: 'ui-ux-requirements',
    title: 'UI/UX Requirements',
    order: 7,
    mandatory: false,
    contentType: 'mixed',
    description: 'User interface and experience requirements'
  },
  {
    id: 'non-functional-requirements',
    title: 'Non-Functional Requirements',
    order: 8,
    mandatory: true,
    contentType: 'list',
    description: 'Performance, security, accessibility, and other NFRs'
  },
  {
    id: 'analytics-tracking',
    title: 'Analytics and Tracking Plan',
    order: 9,
    mandatory: true,
    contentType: 'table',
    description: 'Events, metrics, and analytics to be tracked'
  },
  {
    id: 'rollout-plan',
    title: 'Rollout Plan',
    order: 10,
    mandatory: true,
    contentType: 'mixed',
    description: 'Phased rollout strategy and release plan',
    subsections: [
      {
        id: 'release-phases',
        title: 'Release Phases',
        order: 1,
        mandatory: true,
        contentType: 'table'
      },
      {
        id: 'feature-flags',
        title: 'Feature Flags',
        order: 2,
        mandatory: false,
        contentType: 'list'
      }
    ]
  },
  {
    id: 'risks-mitigations',
    title: 'Risks and Mitigations',
    order: 11,
    mandatory: true,
    contentType: 'table',
    description: 'Identified risks and mitigation strategies'
  },
  {
    id: 'open-questions',
    title: 'Open Questions',
    order: 12,
    mandatory: false,
    contentType: 'list',
    description: 'Unresolved questions requiring further investigation'
  },
  {
    id: 'appendix',
    title: 'Appendix',
    order: 13,
    mandatory: false,
    contentType: 'mixed',
    description: 'Supporting documentation and references'
  }
];

export const PRD_TEMPLATE: TemplateDefinition = {
  id: 'prd-default-v1',
  name: 'Product Requirements Document',
  type: 'PRD',
  version: '1.0.0',
  description: 'Standard Product Requirements Document template for defining product features and specifications',
  sections: PRD_SECTIONS,
  metadata: {
    isDefault: true,
    isPublic: true,
    tags: ['product', 'requirements', 'features']
  },
  createdAt: new Date(),
  updatedAt: new Date()
};
