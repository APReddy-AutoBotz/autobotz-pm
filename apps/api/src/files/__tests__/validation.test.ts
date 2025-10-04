// File validation tests
import { describe, it, expect } from 'vitest';
import {
  FileMetadataSchema,
  FileUploadRequestSchema,
  FileDownloadParamsSchema,
  AttachmentCreateSchema,
  AttachmentUpdateSchema,
  validateFileType,
  validateFileSize,
  sanitizeFilename,
  getMimeTypeFromExtension
} from '../validation.js';
import { FILE_CONFIG } from '../config.js';

describe('File Validation', () => {
  describe('Zod Schemas', () => {
    describe('FileMetadataSchema', () => {
      it('should validate valid file metadata', () => {
        const validData = {
          filename: 'test_123_abc.pdf',
          originalName: 'test document.pdf',
          filepath: '2024/01/15/test_123_abc.pdf',
          mimetype: 'application/pdf',
          size: 1024000
        };

        const result = FileMetadataSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });

      it('should reject invalid file metadata', () => {
        const invalidData = {
          filename: '',
          originalName: 'test.pdf',
          filepath: 'path/to/file.pdf',
          mimetype: 'application/pdf',
          size: FILE_CONFIG.MAX_FILE_SIZE + 1 // Too large
        };

        const result = FileMetadataSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });
    });

    describe('FileUploadRequestSchema', () => {
      it('should validate valid upload request', () => {
        const validData = {
          taskId: 'clp123456789',
          description: 'Test file upload'
        };

        const result = FileUploadRequestSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });

      it('should allow empty request', () => {
        const result = FileUploadRequestSchema.safeParse({});
        expect(result.success).toBe(true);
      });

      it('should reject invalid taskId', () => {
        const invalidData = {
          taskId: 'invalid-id',
          description: 'Test'
        };

        const result = FileUploadRequestSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });
    });

    describe('AttachmentCreateSchema', () => {
      it('should validate valid attachment data', () => {
        const validData = {
          filename: 'test_123.pdf',
          originalName: 'test.pdf',
          filepath: '2024/01/15/test_123.pdf',
          mimetype: 'application/pdf',
          size: 1024000,
          taskId: 'clp123456789',
          description: 'Test attachment'
        };

        const result = AttachmentCreateSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });
    });

    describe('AttachmentUpdateSchema', () => {
      it('should validate attachment updates', () => {
        const validData = {
          description: 'Updated description'
        };

        const result = AttachmentUpdateSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });

      it('should allow empty updates', () => {
        const result = AttachmentUpdateSchema.safeParse({});
        expect(result.success).toBe(true);
      });
    });
  });

  describe('Validation Functions', () => {
    describe('validateFileType', () => {
      it('should validate allowed file types', () => {
        expect(validateFileType('image/jpeg', 'test.jpg')).toBe(true);
        expect(validateFileType('application/pdf', 'document.pdf')).toBe(true);
        expect(validateFileType('text/plain', 'readme.txt')).toBe(true);
      });

      it('should reject disallowed file types', () => {
        expect(validateFileType('application/x-executable', 'virus.exe')).toBe(false);
        expect(validateFileType('text/html', 'page.html')).toBe(false);
      });

      it('should reject mismatched mime type and extension', () => {
        expect(validateFileType('image/jpeg', 'document.pdf')).toBe(false);
        expect(validateFileType('application/pdf', 'image.jpg')).toBe(false);
      });

      it('should handle files without extension', () => {
        expect(validateFileType('text/plain', 'README')).toBe(false);
      });
    });

    describe('validateFileSize', () => {
      it('should validate allowed file sizes', () => {
        expect(validateFileSize(1024)).toBe(true);
        expect(validateFileSize(FILE_CONFIG.MAX_FILE_SIZE)).toBe(true);
        expect(validateFileSize(FILE_CONFIG.MAX_FILE_SIZE - 1)).toBe(true);
      });

      it('should reject invalid file sizes', () => {
        expect(validateFileSize(0)).toBe(false);
        expect(validateFileSize(-1)).toBe(false);
        expect(validateFileSize(FILE_CONFIG.MAX_FILE_SIZE + 1)).toBe(false);
      });
    });

    describe('sanitizeFilename', () => {
      it('should sanitize special characters', () => {
        expect(sanitizeFilename('file with spaces.txt')).toBe('file_with_spaces.txt');
        expect(sanitizeFilename('file@#$%^&*().txt')).toBe('file_________.txt');
        expect(sanitizeFilename('file/\\:*?"<>|.txt')).toBe('file_________.txt');
      });

      it('should preserve allowed characters', () => {
        expect(sanitizeFilename('file-name_123.txt')).toBe('file-name_123.txt');
        expect(sanitizeFilename('File.Name.123.txt')).toBe('File.Name.123.txt');
      });

      it('should collapse multiple underscores', () => {
        expect(sanitizeFilename('file   with   spaces.txt')).toBe('file_with_spaces.txt');
        expect(sanitizeFilename('file@@@name.txt')).toBe('file_name.txt');
      });

      it('should truncate long filenames', () => {
        const longName = 'a'.repeat(300) + '.txt';
        const sanitized = sanitizeFilename(longName);
        expect(sanitized.length).toBe(255);
        expect(sanitized).toEndWith('.txt');
      });
    });

    describe('getMimeTypeFromExtension', () => {
      it('should return correct mime types for common extensions', () => {
        expect(getMimeTypeFromExtension('document.pdf')).toBe('application/pdf');
        expect(getMimeTypeFromExtension('image.jpg')).toBe('image/jpeg');
        expect(getMimeTypeFromExtension('image.jpeg')).toBe('image/jpeg');
        expect(getMimeTypeFromExtension('image.png')).toBe('image/png');
        expect(getMimeTypeFromExtension('text.txt')).toBe('text/plain');
      });

      it('should handle case insensitive extensions', () => {
        expect(getMimeTypeFromExtension('document.PDF')).toBe('application/pdf');
        expect(getMimeTypeFromExtension('image.JPG')).toBe('image/jpeg');
      });

      it('should return null for unknown extensions', () => {
        expect(getMimeTypeFromExtension('file.unknown')).toBe(null);
        expect(getMimeTypeFromExtension('file.exe')).toBe(null);
      });

      it('should return null for files without extension', () => {
        expect(getMimeTypeFromExtension('README')).toBe(null);
        expect(getMimeTypeFromExtension('file.')).toBe(null);
      });
    });
  });
});
