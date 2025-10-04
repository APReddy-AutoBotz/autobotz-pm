// File upload validation schemas
import { z } from 'zod';
import { FILE_CONFIG } from './config.js';

// File metadata validation
export const FileMetadataSchema = z.object({
  filename: z.string().min(1).max(255),
  originalName: z.string().min(1).max(255),
  filepath: z.string().min(1).max(500),
  mimetype: z.string().min(1).max(100),
  size: z.number().int().min(1).max(FILE_CONFIG.MAX_FILE_SIZE),
});

// File upload request validation
export const FileUploadRequestSchema = z.object({
  taskId: z.string().cuid().optional(),
  description: z.string().max(500).optional(),
});

// File download request validation
export const FileDownloadParamsSchema = z.object({
  token: z.string().min(1),
});

// Attachment creation validation
export const AttachmentCreateSchema = z.object({
  filename: z.string().min(1).max(255),
  originalName: z.string().min(1).max(255),
  filepath: z.string().min(1).max(500),
  mimetype: z.string().min(1).max(100),
  size: z.number().int().min(1).max(FILE_CONFIG.MAX_FILE_SIZE),
  taskId: z.string().cuid(),
  description: z.string().max(500).optional(),
});

// Attachment update validation
export const AttachmentUpdateSchema = z.object({
  description: z.string().max(500).optional(),
});

// File validation utilities
export function validateFileType(mimetype: string, filename: string): boolean {
  // Check MIME type
  if (!(FILE_CONFIG.ALLOWED_MIME_TYPES as readonly string[]).includes(mimetype)) {
    return false;
  }
  
  // Check file extension
  const ext = filename.toLowerCase().split('.').pop();
  if (!ext) return false;
  
  const allowedExts = FILE_CONFIG.ALLOWED_EXTENSIONS.map(e => e.substring(1));
  return allowedExts.includes(`.${ext}`);
}

export function validateFileSize(size: number): boolean {
  return size > 0 && size <= FILE_CONFIG.MAX_FILE_SIZE;
}

export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 255);
}

// File type detection from extension
export function getMimeTypeFromExtension(filename: string): string | null {
  const ext = filename.toLowerCase().split('.').pop();
  
  const mimeMap: Record<string, string> = {
    // Images
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    
    // Documents
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ppt': 'application/vnd.ms-powerpoint',
    'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    
    // Text
    'txt': 'text/plain',
    'csv': 'text/csv',
    'json': 'application/json',
    'xml': 'application/xml',
    
    // Archives
    'zip': 'application/zip',
    'rar': 'application/x-rar-compressed',
    '7z': 'application/x-7z-compressed',
  };
  
  return ext ? mimeMap[ext] || null : null;
}
