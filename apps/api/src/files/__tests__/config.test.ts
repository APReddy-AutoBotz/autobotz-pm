// File configuration tests
import { describe, it, expect } from 'vitest';
import { FILE_CONFIG, generateDatePath, generateUniqueFilename } from '../config.js';

describe('File Configuration', () => {
  describe('FILE_CONFIG', () => {
    it('should have valid configuration values', () => {
      expect(FILE_CONFIG.MAX_FILE_SIZE).toBe(10 * 1024 * 1024); // 10MB
      expect(FILE_CONFIG.ALLOWED_MIME_TYPES).toContain('image/jpeg');
      expect(FILE_CONFIG.ALLOWED_MIME_TYPES).toContain('application/pdf');
      expect(FILE_CONFIG.ALLOWED_EXTENSIONS).toContain('.jpg');
      expect(FILE_CONFIG.ALLOWED_EXTENSIONS).toContain('.pdf');
      expect(FILE_CONFIG.SIGNED_URL_EXPIRY).toBe(60 * 60 * 1000); // 1 hour
    });

    it('should have consistent mime types and extensions', () => {
      // Check that common types have both mime type and extension
      expect(FILE_CONFIG.ALLOWED_MIME_TYPES).toContain('image/jpeg');
      expect(FILE_CONFIG.ALLOWED_EXTENSIONS).toContain('.jpg');
      expect(FILE_CONFIG.ALLOWED_EXTENSIONS).toContain('.jpeg');
      
      expect(FILE_CONFIG.ALLOWED_MIME_TYPES).toContain('application/pdf');
      expect(FILE_CONFIG.ALLOWED_EXTENSIONS).toContain('.pdf');
    });
  });

  describe('generateDatePath', () => {
    it('should generate date path in YYYY/MM/DD format', () => {
      const datePath = generateDatePath();
      const pathRegex = /^\d{4}\/\d{2}\/\d{2}$/;
      
      expect(datePath).toMatch(pathRegex);
    });

    it('should generate current date path', () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const expected = `${year}/${month}/${day}`;
      
      const datePath = generateDatePath();
      expect(datePath).toBe(expected);
    });
  });

  describe('generateUniqueFilename', () => {
    it('should generate unique filename with timestamp and random suffix', () => {
      const originalName = 'test-file.pdf';
      const filename1 = generateUniqueFilename(originalName);
      const filename2 = generateUniqueFilename(originalName);
      
      expect(filename1).not.toBe(filename2);
      expect(filename1).toMatch(/^test-file_\d+_[a-z0-9]+\.pdf$/);
      expect(filename2).toMatch(/^test-file_\d+_[a-z0-9]+\.pdf$/);
    });

    it('should sanitize filename', () => {
      const originalName = 'test file with spaces & symbols!.pdf';
      const filename = generateUniqueFilename(originalName);
      
      expect(filename).toMatch(/^test_file_with_spaces___symbols__\d+_[a-z0-9]+\.pdf$/);
    });

    it('should preserve file extension', () => {
      const originalName = 'document.docx';
      const filename = generateUniqueFilename(originalName);
      
      expect(filename).toEndWith('.docx');
    });

    it('should handle files without extension', () => {
      const originalName = 'README';
      const filename = generateUniqueFilename(originalName);
      
      expect(filename).toMatch(/^README_\d+_[a-z0-9]+$/);
    });

    it('should truncate long filenames', () => {
      const longName = 'a'.repeat(100) + '.txt';
      const filename = generateUniqueFilename(longName);
      
      // Should be truncated to 50 chars + timestamp + random + extension
      expect(filename.length).toBeLessThan(100);
      expect(filename).toEndWith('.txt');
    });
  });
});
