import type { DocType } from '../docSchemas';

// Base prompt interface
export interface PromptTemplate {
  type: DocType;
  systemPrompt: string;
  userPromptTemplate: string;
  extractionPrompts: {
    tasks: string;
    risks: string;
    acceptanceCriteria: string;
  };
  sectionPrompts: Record<string, string>;
}

// Role-based context for template selection
export interface RoleContext {
  role: 'business_analyst' | 'product_manager' | 'solution_architect' | 'process_analyst';
  experience: 'junior' | 'mid' | 'senior';
  domain?: string;
}

// Import specific prompt templates
import { BRD_PROMPT_TEMPLATE } from './brd';
import { PDD_PROMPT_TEMPLATE } from './pdd';
import { PRD_PROMPT_TEMPLATE } from './prd';

// Prompt template registry
export const PROMPT_TEMPLATES: Record<DocType, PromptTemplate> = {
  BRD: BRD_PROMPT_TEMPLATE,
  PDD: PDD_PROMPT_TEMPLATE,
  PRD: PRD_PROMPT_TEMPLATE,
  SRS: BRD_PROMPT_TEMPLATE, // Use BRD as base for SRS
  FRD: BRD_PROMPT_TEMPLATE, // Use BRD as base for FRD
  TRD: BRD_PROMPT_TEMPLATE  // Use BRD as base for TRD
};

// Get prompt template by document type and role
export function getPromptTemplate(type: DocType, roleContext?: RoleContext): PromptTemplate {
  const baseTemplate = PROMPT_TEMPLATES[type];
  
  if (!roleContext) {
    return baseTemplate;
  }
  
  // Customize prompts based on role and experience
  return {
    ...baseTemplate,
    systemPrompt: customizeSystemPrompt(baseTemplate.systemPrompt, roleContext),
    userPromptTemplate: customizeUserPrompt(baseTemplate.userPromptTemplate, roleContext)
  };
}

// Customize system prompt based on role context
function customizeSystemPrompt(basePrompt: string, roleContext: RoleContext): string {
  let customPrompt = basePrompt;
  
  // Add role-specific guidance
  switch (roleContext.role) {
    case 'business_analyst':
      customPrompt += '\n\nFocus on business value, stakeholder needs, and process improvements. Emphasize clear requirements and acceptance criteria.';
      break;
    case 'product_manager':
      customPrompt += '\n\nEmphasize user experience, market fit, and feature prioritization. Include competitive analysis and success metrics.';
      break;
    case 'solution_architect':
      customPrompt += '\n\nFocus on technical feasibility, system integration, and architectural considerations. Include technical constraints and dependencies.';
      break;
    case 'process_analyst':
      customPrompt += '\n\nEmphasize process optimization, efficiency gains, and workflow improvements. Include current state analysis and future state design.';
      break;
  }
  
  // Add experience-level guidance
  switch (roleContext.experience) {
    case 'junior':
      customPrompt += '\n\nProvide detailed explanations and include best practice guidance. Use clear, simple language and provide examples.';
      break;
    case 'senior':
      customPrompt += '\n\nFocus on strategic implications and advanced considerations. Include industry best practices and innovation opportunities.';
      break;
  }
  
  return customPrompt;
}

// Customize user prompt based on role context
function customizeUserPrompt(basePrompt: string, roleContext: RoleContext): string {
  let customPrompt = basePrompt;
  
  if (roleContext.domain) {
    customPrompt = customPrompt.replace(
      '{{DOMAIN_CONTEXT}}',
      `Consider the specific context of the ${roleContext.domain} domain when generating this document.`
    );
  } else {
    customPrompt = customPrompt.replace('{{DOMAIN_CONTEXT}}', '');
  }
  
  return customPrompt;
}

// Utility function to format prompts with variables
export function formatPrompt(template: string, variables: Record<string, string>): string {
  let formatted = template;
  
  Object.entries(variables).forEach(([key, value]) => {
    const placeholder = `{{${key.toUpperCase()}}}`;
    formatted = formatted.replace(new RegExp(placeholder, 'g'), value);
  });
  
  return formatted;
}