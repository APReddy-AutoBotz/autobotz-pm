// Multer configuration tests
import { describe, it, expect, vi } from 'vitest';
import { handleMulterError } from '../multer.js';
import { FILE_CONFIG } from '../config.js';

// Mock multer error
class MockMulterError extends Error {
  code: string;
  field?: string;

  constructor(code: string, field?: string) {
    super(`Multer error: ${code}`);
    this.code = code;
    this.field = field;
    this.name = 'MulterError';
  }
}

describe('Multer Configuration', () => {
  describe('handleMulterError', () => {
    it('should handle LIMIT_FILE_SIZE error', () => {
      const error = new MockMulterError('LIMIT_FILE_SIZE');
      const result = handleMulterError(error);

      expect(result.code).toBe('FILE_TOO_LARGE');
      expect(result.message).toContain('10MB');
    });

    it('should handle LIMIT_FILE_COUNT error', () => {
      const error = new MockMulterError('LIMIT_FILE_COUNT');
      const result = handleMulterError(error);

      expect(result.code).toBe('TOO_MANY_FILES');
      expect(result.message).toBe('Too many files uploaded');
    });

    it('should handle LIMIT_UNEXPECTED_FILE error', () => {
      const error = new MockMulterError('LIMIT_UNEXPECTED_FILE', 'avatar');
      const result = handleMulterError(error);

      expect(result.code).toBe('UNEXPECTED_FILE');
      expect(result.message).toBe('Unexpected file field');
    });

    it('should handle unknown multer error', () => {
      const error = new MockMulterError('UNKNOWN_ERROR');
      const result = handleMulterError(error);

      expect(result.code).toBe('UPLOAD_ERROR');
      expect(result.message).toContain('Multer error: UNKNOWN_ERROR');
    });

    it('should handle file type validation error', () => {
      const error = new Error('File type image/bmp is not allowed');
      const result = handleMulterError(error);

      expect(result.code).toBe('INVALID_FILE_TYPE');
      expect(result.message).toBe('File type image/bmp is not allowed');
    });

    it('should handle file extension validation error', () => {
      const error = new Error('File extension .exe is not allowed');
      const result = handleMulterError(error);

      expect(result.code).toBe('INVALID_FILE_TYPE');
      expect(result.message).toBe('File extension .exe is not allowed');
    });

    it('should handle generic error', () => {
      const error = new Error('Something went wrong');
      const result = handleMulterError(error);

      expect(result.code).toBe('UPLOAD_ERROR');
      expect(result.message).toBe('Something went wrong');
    });

    it('should handle error without message', () => {
      const error = {};
      const result = handleMulterError(error);

      expect(result.code).toBe('UPLOAD_ERROR');
      expect(result.message).toBe('Unknown upload error');
    });
  });

  describe('File Filter Logic', () => {
    // Note: These tests would require more complex setup to test the actual multer fileFilter
    // For now, we test the validation logic that the fileFilter uses

    it('should validate allowed mime types', () => {
      const allowedTypes = FILE_CONFIG.ALLOWED_MIME_TYPES;
      
      expect(allowedTypes).toContain('image/jpeg');
      expect(allowedTypes).toContain('image/png');
      expect(allowedTypes).toContain('application/pdf');
      expect(allowedTypes).toContain('text/plain');
      
      expect(allowedTypes).not.toContain('application/x-executable');
      expect(allowedTypes).not.toContain('text/html');
    });

    it('should validate allowed extensions', () => {
      const allowedExts = FILE_CONFIG.ALLOWED_EXTENSIONS;
      
      expect(allowedExts).toContain('.jpg');
      expect(allowedExts).toContain('.jpeg');
      expect(allowedExts).toContain('.png');
      expect(allowedExts).toContain('.pdf');
      expect(allowedExts).toContain('.txt');
      
      expect(allowedExts).not.toContain('.exe');
      expect(allowedExts).not.toContain('.bat');
      expect(allowedExts).not.toContain('.sh');
    });

    it('should have reasonable file size limit', () => {
      expect(FILE_CONFIG.MAX_FILE_SIZE).toBe(10 * 1024 * 1024); // 10MB
      expect(FILE_CONFIG.MAX_FILE_SIZE).toBeGreaterThan(1024 * 1024); // At least 1MB
      expect(FILE_CONFIG.MAX_FILE_SIZE).toBeLessThan(100 * 1024 * 1024); // Less than 100MB
    });
  });
});
