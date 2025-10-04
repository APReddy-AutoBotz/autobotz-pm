/**
 * Document Template Engine Types
 * Defines core types for template management, rendering, and versioning
 */

export type DocumentType = 'BRD' | 'PRD' | 'PDD' | 'SDD' | 'ADLC';

export interface TemplateSection {
  id: string;
  title: string;
  order: number;
  mandatory: boolean;
  description?: string;
  subsections?: TemplateSection[];
  contentType: 'text' | 'list' | 'table' | 'diagram' | 'mixed';
  placeholder?: string;
  validationRules?: ValidationRule[];
}

export interface ValidationRule {
  type: 'required' | 'minLength' | 'maxLength' | 'pattern' | 'custom';
  value?: any;
  message: string;
  validator?: (content: string) => boolean;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  type: DocumentType;
  version: string;
  description: string;
  sections: TemplateSection[];
  metadata: TemplateMetadata;
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateMetadata {
  author?: string;
  organizationId?: string;
  tags?: string[];
  isDefault: boolean;
  isPublic: boolean;
  customBranding?: BrandingConfig;
}

export interface BrandingConfig {
  logo?: string;
  primaryColor?: string;
  secondaryColor?: string;
  headerText?: string;
  footerText?: string;
  fontFamily?: string;
}

export interface TemplateVariable {
  key: string;
  value: string;
  type: 'string' | 'number' | 'date' | 'array' | 'object';
}

export interface RenderContext {
  variables: Record<string, any>;
  requirements?: any[];
  stakeholders?: any[];
  citations?: any[];
  metadata?: Record<string, any>;
}

export interface RenderedDocument {
  templateId: string;
  templateVersion: string;
  content: RenderedSection[];
  tableOfContents: TOCEntry[];
  metadata: DocumentMetadata;
  generatedAt: Date;
}

export interface RenderedSection {
  sectionId: string;
  title: string;
  content: string;
  order: number;
  subsections?: RenderedSection[];
}

export interface TOCEntry {
  title: string;
  level: number;
  sectionId: string;
  pageNumber?: number;
}

export interface DocumentMetadata {
  title: string;
  documentType: DocumentType;
  version: string;
  author?: string;
  createdDate: Date;
  lastModified: Date;
  status: 'draft' | 'review' | 'approved';
  wordCount: number;
}

export interface TemplateVersion {
  version: string;
  templateId: string;
  changes: string;
  createdAt: Date;
  createdBy: string;
  isActive: boolean;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  sectionId: string;
  field: string;
  message: string;
  rule: string;
}

export interface ValidationWarning {
  sectionId: string;
  message: string;
  suggestion?: string;
}
