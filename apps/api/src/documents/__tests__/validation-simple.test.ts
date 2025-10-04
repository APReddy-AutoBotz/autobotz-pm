import { describe, it, expect } from 'vitest';
import { 
  createDocumentSchema, 
  updateDocumentSchema,
  documentExportSchema,
  aiDocumentGenerateSchema
} from '../validation.js';

describe('Document Validation Tests', () => {
  describe('createDocumentSchema', () => {
    it('should validate valid document creation data', () => {
      const validData = {
        title: 'Test Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [] }),
        status: 'DRAFT'
      };

      const result = createDocumentSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject invalid document type', () => {
      const invalidData = {
        title: 'Test Document',
        type: 'INVALID_TYPE',
        content: '{}',
        status: 'DRAFT'
      };

      const result = createDocumentSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject empty title', () => {
      const invalidData = {
        title: '',
        type: 'BRD',
        content: '{}',
        status: 'DRAFT'
      };

      const result = createDocumentSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('aiDocumentGenerateSchema', () => {
    it('should validate AI document generation request', () => {
      const validData = {
        title: 'AI Generated Document',
        type: 'BRD',
        notes: 'Meeting notes for document generation',
        generateTasks: true,
        hints: ['Focus on security', 'Include performance requirements']
      };

      const result = aiDocumentGenerateSchema.safeParse(validData);
      expect(result.success).toBe(true);
      
      if (result.success) {
        expect(result.data.title).toBe(validData.title);
        expect(result.data.type).toBe(validData.type);
        expect(result.data.generateTasks).toBe(true);
        expect(result.data.hints).toEqual(validData.hints);
      }
    });

    it('should set default values correctly', () => {
      const minimalData = {
        title: 'Minimal Document',
        type: 'PRD',
        notes: 'Basic notes'
      };

      const result = aiDocumentGenerateSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      
      if (result.success) {
        expect(result.data.generateTasks).toBe(false); // default value
        expect(result.data.hints).toBeUndefined();
      }
    });

    it('should reject empty notes', () => {
      const invalidData = {
        title: 'Test Document',
        type: 'BRD',
        notes: ''
      };

      const result = aiDocumentGenerateSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('documentExportSchema', () => {
    it('should validate export request', () => {
      const validData = {
        format: 'pdf',
        includeMetadata: true,
        includeVersionHistory: false
      };

      const result = documentExportSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should set default values', () => {
      const minimalData = {
        format: 'docx'
      };

      const result = documentExportSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      
      if (result.success) {
        expect(result.data.includeMetadata).toBe(true); // default
        expect(result.data.includeVersionHistory).toBe(false); // default
      }
    });

    it('should reject invalid format', () => {
      const invalidData = {
        format: 'invalid_format'
      };

      const result = documentExportSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });
});