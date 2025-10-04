import { z } from 'zod';

// Document creation validation
export const createDocumentSchema = z.object({
  title: z.string().min(1, 'Document title is required'),
  type: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'], {
    errorMap: () => ({ message: 'Invalid document type' })
  }),
  content: z.string().optional().default('{}'),
  status: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  templateId: z.string().cuid().optional(),
  projectId: z.string().cuid().optional(),
});

// Document update validation
export const updateDocumentSchema = z.object({
  title: z.string().min(1).optional(),
  type: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']).optional(),
  content: z.string().optional(),
  status: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED']).optional(),
  templateId: z.string().cuid().optional(),
  projectId: z.string().cuid().optional(),
});

// Document generation from transcript validation
export const generateFromTranscriptSchema = z.object({
  transcriptId: z.string().cuid('Invalid transcript ID'),
  documentType: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']),
  templateId: z.string().cuid().optional(),
  projectId: z.string().cuid().optional(),
  title: z.string().min(1, 'Document title is required'),
  generateTasks: z.boolean().default(false),
});

// Document query validation
export const documentQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  type: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']).optional(),
  status: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED']).optional(),
  projectId: z.string().cuid().optional(),
  authorId: z.string().cuid().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'type', 'status']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// Document section validation
export const documentSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content: z.string(),
  order: z.number().min(0),
  type: z.enum(['text', 'table', 'list', 'image', 'chart']),
});

// Document content validation
export const documentContentSchema = z.object({
  sections: z.array(documentSectionSchema),
  metadata: z.object({
    stakeholders: z.array(z.string()).optional(),
    requirements: z.array(z.string()).optional(),
    decisions: z.array(z.string()).optional(),
    risks: z.array(z.string()).optional(),
  }).optional(),
});

// Document export validation
export const documentExportSchema = z.object({
  format: z.enum(['pdf', 'docx', 'markdown', 'html']),
  includeMetadata: z.boolean().default(true),
  includeVersionHistory: z.boolean().default(false),
});

// Professional document export validation
export const professionalExportSchema = z.object({
  format: z.enum(['pdf', 'docx', 'pptx']),
  includeMetadata: z.boolean().default(true),
  includeBranding: z.boolean().default(true),
  includeVersionHistory: z.boolean().default(false),
  templateId: z.string().cuid().optional(),
});

// Batch export validation
export const batchExportSchema = z.object({
  documentIds: z.array(z.string().cuid()).min(1, 'At least one document ID is required'),
  format: z.enum(['pdf', 'docx', 'pptx']),
  includeMetadata: z.boolean().default(true),
  includeBranding: z.boolean().default(true),
  createArchive: z.boolean().default(true),
});

// Document version creation validation
export const createVersionSchema = z.object({
  changes: z.string().min(1, 'Version changes description is required'),
});

// Bulk document operations validation
export const bulkDocumentSchema = z.object({
  documentIds: z.array(z.string().cuid()).min(1, 'At least one document ID is required'),
  operation: z.enum(['delete', 'archive', 'publish', 'export']),
  exportFormat: z.enum(['pdf', 'docx', 'markdown', 'html']).optional(),
});

// Document-task linking validation
export const linkDocumentTasksSchema = z.object({
  taskIds: z.array(z.string().cuid()).min(1, 'At least one task ID is required'),
});

// Document task extraction validation
export const extractTasksSchema = z.object({
  projectId: z.string().cuid('Project ID is required'),
  sectionIds: z.array(z.string()).optional(),
});

// Document section task extraction validation
export const getSectionTasksSchema = z.object({
  includeExisting: z.boolean().default(false),
});

export type CreateDocument = z.infer<typeof createDocumentSchema>;
export type UpdateDocument = z.infer<typeof updateDocumentSchema>;
export type GenerateFromTranscript = z.infer<typeof generateFromTranscriptSchema>;
export type DocumentQuery = z.infer<typeof documentQuerySchema>;
export type DocumentSection = z.infer<typeof documentSectionSchema>;
export type DocumentContent = z.infer<typeof documentContentSchema>;
export type DocumentExport = z.infer<typeof documentExportSchema>;
export type CreateVersion = z.infer<typeof createVersionSchema>;
export type BulkDocument = z.infer<typeof bulkDocumentSchema>;
export type LinkDocumentTasks = z.infer<typeof linkDocumentTasksSchema>;
export type ExtractTasks = z.infer<typeof extractTasksSchema>;
export type GetSectionTasks = z.infer<typeof getSectionTasksSchema>;
export type ProfessionalExport = z.infer<typeof professionalExportSchema>;
export type BatchExport = z.infer<typeof batchExportSchema>;

// AI document generation validation
export const aiDocumentGenerateSchema = z.object({
  title: z.string().min(1, 'Document title is required'),
  type: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']),
  notes: z.string().min(1, 'Notes are required for document generation'),
  templateId: z.string().cuid().optional(),
  projectId: z.string().cuid().optional(),
  generateTasks: z.boolean().default(false),
  hints: z.array(z.string()).optional()
});

export type AIDocumentGenerate = z.infer<typeof aiDocumentGenerateSchema>;

// Export result types
export type DocumentExportFormat = 'pdf' | 'docx' | 'pptx';

export interface DocumentExportOptions {
  includeMetadata: boolean;
  includeBranding: boolean;
  includeVersionHistory?: boolean;
  templateId?: string;
}

export interface ExportResult {
  success: boolean;
  documentId: string;
  filePath: string;
  fileSize: number;
  exportedAt: string;
  error?: string;
  batchResults?: ExportResult[];
}
