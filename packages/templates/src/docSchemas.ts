import { z } from 'zod';

// Document types supported by the system
export type DocType = 'BRD' | 'PDD' | 'PRD' | 'SRS' | 'FRD' | 'TRD';

// Priority levels for extracted tasks
export type Priority = 'low' | 'medium' | 'high';

// Impact levels for risks
export type Impact = 'low' | 'medium' | 'high';

// Diagram types supported in documents
export type DiagramType = 'flowchart' | 'sequence' | 'gantt' | 'architecture' | 'process';

// Document section interface
export interface DocumentSection {
  id: string;
  title: string;
  body: string;
  bullets?: string[];
  tables?: Array<{
    headers: string[];
    rows: string[][];
  }>;
  diagrams?: Array<{
    type: DiagramType;
    content: string;
    description?: string;
  }>;
}

// Risk assessment interface
export interface Risk {
  description: string;
  impact: Impact;
  mitigation: string;
  probability?: number;
  owner?: string;
}

// Extracted task interface
export interface ExtractedTask {
  title: string;
  description: string;
  priority: Priority;
  estimatedHours?: number;
  dependencies?: string[];
  acceptanceCriteria?: string[];
}

// Main generated document interface
export interface GeneratedDoc {
  type: DocType;
  title: string;
  meta: {
    author?: string;
    projectId?: string;
    organizationId: string;
    createdAt: string;
    version: string;
    lastModified?: string;
    status?: 'draft' | 'review' | 'approved' | 'published';
  };
  sections: DocumentSection[];
  risks?: Risk[];
  acceptanceCriteria?: string[];
  extractedTasks?: ExtractedTask[];
  glossary?: Array<{
    term: string;
    definition: string;
  }>;
  references?: Array<{
    title: string;
    url?: string;
    description?: string;
  }>;
}

// Template structure for document generation
export interface TemplateSection {
  id: string;
  title: string;
  required: boolean;
  placeholder: string;
  aiPrompt?: string;
  order: number;
  subsections?: TemplateSection[];
}

// Branding configuration for templates
export interface TemplateBranding {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    text?: string;
    background?: string;
  };
  fonts: {
    heading: string;
    body: string;
    monospace?: string;
  };
  branding: {
    logo?: string;
    header?: string;
    footer?: string;
    watermark?: string;
    companyName?: string;
  };
}

// Document template interface
export interface DocumentTemplate {
  id: string;
  name: string;
  type: DocType;
  organizationId: string;
  description?: string;
  structure: {
    sections: TemplateSection[];
  };
  styling: TemplateBranding;
  version: string;
  isDefault: boolean;
  isActive: boolean;
  metadata: {
    createdBy: string;
    createdAt: string;
    lastModified: string;
    modifiedBy: string;
    tags?: string[];
    category?: string;
  };
}

// Template version for change tracking
export interface TemplateVersion {
  id: string;
  templateId: string;
  version: string;
  changes: string;
  createdBy: string;
  createdAt: string;
  template: DocumentTemplate;
}

// Zod schemas for validation
export const DocTypeSchema = z.enum(['BRD', 'PDD', 'PRD', 'SRS', 'FRD', 'TRD']);
export const PrioritySchema = z.enum(['low', 'medium', 'high']);
export const ImpactSchema = z.enum(['low', 'medium', 'high']);
export const DiagramTypeSchema = z.enum(['flowchart', 'sequence', 'gantt', 'architecture', 'process']);

export const DocumentSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  bullets: z.array(z.string()).optional(),
  tables: z.array(z.object({
    headers: z.array(z.string()),
    rows: z.array(z.array(z.string()))
  })).optional(),
  diagrams: z.array(z.object({
    type: DiagramTypeSchema,
    content: z.string(),
    description: z.string().optional()
  })).optional()
});

export const RiskSchema = z.object({
  description: z.string(),
  impact: ImpactSchema,
  mitigation: z.string(),
  probability: z.number().min(0).max(1).optional(),
  owner: z.string().optional()
});

export const ExtractedTaskSchema = z.object({
  title: z.string(),
  description: z.string(),
  priority: PrioritySchema,
  estimatedHours: z.number().positive().optional(),
  dependencies: z.array(z.string()).optional(),
  acceptanceCriteria: z.array(z.string()).optional()
});

export const GeneratedDocSchema = z.object({
  type: DocTypeSchema,
  title: z.string(),
  meta: z.object({
    author: z.string().optional(),
    projectId: z.string().optional(),
    organizationId: z.string(),
    createdAt: z.string(),
    version: z.string(),
    lastModified: z.string().optional(),
    status: z.enum(['draft', 'review', 'approved', 'published']).optional()
  }),
  sections: z.array(DocumentSectionSchema),
  risks: z.array(RiskSchema).optional(),
  acceptanceCriteria: z.array(z.string()).optional(),
  extractedTasks: z.array(ExtractedTaskSchema).optional(),
  glossary: z.array(z.object({
    term: z.string(),
    definition: z.string()
  })).optional(),
  references: z.array(z.object({
    title: z.string(),
    url: z.string().optional(),
    description: z.string().optional()
  })).optional()
});

export const TemplateSectionSchema: z.ZodType<TemplateSection> = z.object({
  id: z.string(),
  title: z.string(),
  required: z.boolean(),
  placeholder: z.string(),
  aiPrompt: z.string().optional(),
  order: z.number(),
  subsections: z.array(z.lazy(() => TemplateSectionSchema)).optional()
});

export const TemplateBrandingSchema = z.object({
  colors: z.object({
    primary: z.string(),
    secondary: z.string(),
    accent: z.string(),
    text: z.string().optional(),
    background: z.string().optional()
  }),
  fonts: z.object({
    heading: z.string(),
    body: z.string(),
    monospace: z.string().optional()
  }),
  branding: z.object({
    logo: z.string().optional(),
    header: z.string().optional(),
    footer: z.string().optional(),
    watermark: z.string().optional(),
    companyName: z.string().optional()
  })
});

export const DocumentTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: DocTypeSchema,
  organizationId: z.string(),
  description: z.string().optional(),
  structure: z.object({
    sections: z.array(TemplateSectionSchema)
  }),
  styling: TemplateBrandingSchema,
  version: z.string(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  metadata: z.object({
    createdBy: z.string(),
    createdAt: z.string(),
    lastModified: z.string(),
    modifiedBy: z.string(),
    tags: z.array(z.string()).optional(),
    category: z.string().optional()
  })
});

export const TemplateVersionSchema = z.object({
  id: z.string(),
  templateId: z.string(),
  version: z.string(),
  changes: z.string(),
  createdBy: z.string(),
  createdAt: z.string(),
  template: DocumentTemplateSchema
});

// Validation functions
export function validateGeneratedDoc(doc: unknown): GeneratedDoc {
  return GeneratedDocSchema.parse(doc) as GeneratedDoc;
}

export function validateDocumentTemplate(template: unknown): DocumentTemplate {
  return DocumentTemplateSchema.parse(template) as DocumentTemplate;
}

export function validateTemplateVersion(version: unknown): TemplateVersion {
  return TemplateVersionSchema.parse(version) as TemplateVersion;
}