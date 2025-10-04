import { describe, it, expect } from 'vitest';
import { professionalExportSchema, batchExportSchema } from '../validation';

describe('Export Validation', () => {
  describe('professionalExportSchema', () => {
    it('should validate valid export request', () => {
      const validData = {
        format: 'pdf' as const,
        includeMetadata: true,
        includeBranding: true,
        includeVersionHistory: false
      };

      const result = professionalExportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    it('should apply default values', () => {
      const minimalData = {
        format: 'docx' as const
      };

      const result = professionalExportSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.includeMetadata).toBe(true);
        expect(result.data.includeBranding).toBe(true);
        expect(result.data.includeVersionHistory).toBe(false);
      }
    });

    it('should reject invalid format', () => {
      const invalidData = {
        format: 'invalid'
      };

      const result = professionalExportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should validate templateId when provided', () => {
      const dataWithTemplate = {
        format: 'pdf' as const,
        templateId: 'clh1234567890123456789012'
      };

      const result = professionalExportSchema.safeParse(dataWithTemplate);
      expect(result.success).toBe(true);
    });

    it('should reject invalid templateId', () => {
      const dataWithInvalidTemplate = {
        format: 'pdf' as const,
        templateId: 'invalid-id'
      };

      const result = professionalExportSchema.safeParse(dataWithInvalidTemplate);
      expect(result.success).toBe(false);
    });

    it('should validate all supported formats', () => {
      const formats = ['pdf', 'docx', 'pptx'] as const;

      formats.forEach(format => {
        const data = { format };
        const result = professionalExportSchema.safeParse(data);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('batchExportSchema', () => {
    it('should validate valid batch export request', () => {
      const validData = {
        documentIds: ['clh1234567890123456789012', 'clh1234567890123456789013'],
        format: 'pdf' as const,
        includeMetadata: true,
        includeBranding: true,
        createArchive: true
      };

      const result = batchExportSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    it('should apply default values', () => {
      const minimalData = {
        documentIds: ['clh1234567890123456789012'],
        format: 'docx' as const
      };

      const result = batchExportSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.includeMetadata).toBe(true);
        expect(result.data.includeBranding).toBe(true);
        expect(result.data.createArchive).toBe(true);
      }
    });

    it('should require at least one document ID', () => {
      const emptyData = {
        documentIds: [],
        format: 'pdf' as const
      };

      const result = batchExportSchema.safeParse(emptyData);
      expect(result.success).toBe(false);
    });

    it('should validate document ID format', () => {
      const invalidData = {
        documentIds: ['invalid-id'],
        format: 'pdf' as const
      };

      const result = batchExportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid format', () => {
      const invalidData = {
        documentIds: ['clh1234567890123456789012'],
        format: 'invalid'
      };

      const result = batchExportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should validate multiple valid document IDs', () => {
      const validData = {
        documentIds: [
          'clh1234567890123456789012',
          'clh1234567890123456789013',
          'clh1234567890123456789014'
        ],
        format: 'pptx' as const
      };

      const result = batchExportSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should validate all supported formats', () => {
      const formats = ['pdf', 'docx', 'pptx'] as const;

      formats.forEach(format => {
        const data = {
          documentIds: ['clh1234567890123456789012'],
          format
        };
        const result = batchExportSchema.safeParse(data);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('Type exports', () => {
    it('should export correct types', () => {
      // This test ensures the types are properly exported
      expect(typeof professionalExportSchema).toBe('object');
      expect(typeof batchExportSchema).toBe('object');
    });
  });
});
