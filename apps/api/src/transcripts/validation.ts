import { z } from 'zod';

// Transcript upload validation
export const transcriptUploadSchema = z.object({
  filename: z.string().min(1, 'Filename is required'),
  content: z.string().min(10, 'Transcript content must be at least 10 characters'),
  documentId: z.string().optional(),
});

// Transcript analysis request validation
export const transcriptAnalysisSchema = z.object({
  transcriptId: z.string().cuid('Invalid transcript ID'),
  analysisType: z.enum(['stakeholders', 'requirements', 'decisions', 'all']).default('all'),
});

// Extracted data validation schemas
export const stakeholderSchema = z.object({
  name: z.string().min(1, 'Stakeholder name is required'),
  role: z.string().min(1, 'Stakeholder role is required'),
  organization: z.string().optional(),
});

export const requirementSchema = z.object({
  id: z.string().min(1, 'Requirement ID is required'),
  description: z.string().min(1, 'Requirement description is required'),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  category: z.string().min(1, 'Requirement category is required'),
  source: z.string().min(1, 'Requirement source is required'),
});

export const decisionSchema = z.object({
  id: z.string().min(1, 'Decision ID is required'),
  description: z.string().min(1, 'Decision description is required'),
  rationale: z.string().min(1, 'Decision rationale is required'),
  decisionMaker: z.string().min(1, 'Decision maker is required'),
  timestamp: z.string().datetime('Invalid timestamp format'),
});

export const actionItemSchema = z.object({
  id: z.string().min(1, 'Action item ID is required'),
  description: z.string().min(1, 'Action item description is required'),
  assignee: z.string().optional(),
  dueDate: z.string().optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
});

export const riskSchema = z.object({
  id: z.string().min(1, 'Risk ID is required'),
  description: z.string().min(1, 'Risk description is required'),
  impact: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  probability: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  mitigation: z.string().optional(),
});

export const extractedDataSchema = z.object({
  stakeholders: z.array(stakeholderSchema),
  requirements: z.array(requirementSchema),
  decisions: z.array(decisionSchema),
  actionItems: z.array(actionItemSchema),
  risks: z.array(riskSchema),
});

// Update transcript validation
export const updateTranscriptSchema = z.object({
  filename: z.string().min(1).optional(),
  content: z.string().min(10).optional(),
  extractedData: extractedDataSchema.optional(),
  documentId: z.string().cuid().optional(),
});

// Query validation
export const transcriptQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  documentId: z.string().cuid().optional(),
  uploadedBy: z.string().cuid().optional(),
  sortBy: z.enum(['createdAt', 'filename', 'uploadedBy']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type TranscriptUpload = z.infer<typeof transcriptUploadSchema>;
export type TranscriptAnalysis = z.infer<typeof transcriptAnalysisSchema>;
export type ExtractedData = z.infer<typeof extractedDataSchema>;
export type UpdateTranscript = z.infer<typeof updateTranscriptSchema>;
export type TranscriptQuery = z.infer<typeof transcriptQuerySchema>;
