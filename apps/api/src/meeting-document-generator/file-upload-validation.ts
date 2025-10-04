// Meeting Document Generator - File Upload Validation Schemas
import { z } from 'zod';

// Multi-file upload request schema
export const MultiFileUploadRequestSchema = z.object({
  projectId: z.string().uuid().optional(),
  description: z.string().max(500).optional()
});

// File upload progress params schema
export const FileUploadProgressParamsSchema = z.object({
  uploadId: z.string().uuid()
});

// File metadata update schema
export const FileMetadataUpdateSchema = z.object({
  description: z.string().max(500).optional()
});

// File processing status update schema
export const FileProcessingStatusSchema = z.object({
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']),
  error: z.string().optional()
});

// Project files query schema
export const ProjectFilesQuerySchema = z.object({
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  type: z.enum(['text', 'document', 'audio']).optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0)
});

export type MultiFileUploadRequest = z.infer<typeof MultiFileUploadRequestSchema>;
export type FileUploadProgressParams = z.infer<typeof FileUploadProgressParamsSchema>;
export type FileMetadataUpdate = z.infer<typeof FileMetadataUpdateSchema>;
export type FileProcessingStatus = z.infer<typeof FileProcessingStatusSchema>;
export type ProjectFilesQuery = z.infer<typeof ProjectFilesQuerySchema>;