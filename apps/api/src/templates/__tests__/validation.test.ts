import { describe, it, expect } from 'vitest';
import {
  CreateTemplateSchema,
  UpdateTemplateSchema,
  CloneTemplateSchema,
  GetTemplatesQuerySchema,
  ValidateTemplateSchema,
  DocumentTypeSchema,
} from '../validation';

describe('Template Validation Schemas', () => {
  describe('DocumentTypeSchema', () => {
    it('should accept valid document types', () => {
      const validTypes = ['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'];
      
      validTypes.forEach(type => {
        expect(() => DocumentTypeSchema.parse(type)).not.toThrow();
      });
    });

    it('should reject invalid document types', () => {
      const invalidTypes = ['INVALID', 'pdd', 'brd', ''];
      
      invalidTypes.forEach(type => {
        expect(() => DocumentTypeSchema.parse(type)).toThrow();
      });
    });
  });

  describe('CreateTemplateSchema', () => {
    const validTemplateData = {
      name: 'Test Template',
      type: 'PDD',
      structure: {
        metadata: {
          version: '1.0',
          description: 'Test template',
          category: 'automation',
          tags: ['rpa', 'process'],
        },
        sections: [
          {
            id: 'overview',
            type: 'process_overview',
            title: 'Process Overview',
            content: 'Overview content',
            order: 1,
            required: true,
            editable: true,
            fields: [
              {
                id: 'process_name',
                type: 'text',
                label: 'Process Name',
                placeholder: 'Enter process name',
                required: true,
              },
            ],
          },
        ],
        settings: {
          allowCustomSections: false,
          requireAllSections: true,
          autoNumbering: true,
          tableOfContents: true,
        },
      },
      styling: {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          headingFont: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        branding: {
          logo: {
            url: 'https://example.com/logo.png',
            width: 100,
            height: 50,
            position: 'header',
          },
          companyName: 'Test Company',
          companyAddress: '123 Test St',
          companyPhone: '+1-555-0123',
          companyEmail: 'contact@test.com',
          companyWebsite: 'https://test.com',
        },
        layout: {
          pageSize: 'A4',
          margins: {
            top: '1in',
            right: '1in',
            bottom: '1in',
            left: '1in',
          },
          headerHeight: '0.5in',
          footerHeight: '0.5in',
        },
        theme: 'professional',
      },
      isDefault: false,
    };

    it('should accept valid template data', () => {
      expect(() => CreateTemplateSchema.parse(validTemplateData)).not.toThrow();
    });

    it('should require name', () => {
      const invalidData = { ...validTemplateData, name: '' };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should require valid type', () => {
      const invalidData = { ...validTemplateData, type: 'INVALID' };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should require structure with metadata and sections', () => {
      const invalidData = { ...validTemplateData, structure: {} };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should require valid color hex codes', () => {
      const invalidData = {
        ...validTemplateData,
        styling: {
          ...validTemplateData.styling,
          colors: {
            ...validTemplateData.styling.colors,
            primary: 'invalid-color',
          },
        },
      };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should accept valid email in branding', () => {
      const validData = {
        ...validTemplateData,
        styling: {
          ...validTemplateData.styling,
          branding: {
            ...validTemplateData.styling.branding,
            companyEmail: 'valid@example.com',
          },
        },
      };
      expect(() => CreateTemplateSchema.parse(validData)).not.toThrow();
    });

    it('should reject invalid email in branding', () => {
      const invalidData = {
        ...validTemplateData,
        styling: {
          ...validTemplateData.styling,
          branding: {
            ...validTemplateData.styling.branding,
            companyEmail: 'invalid-email',
          },
        },
      };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should accept valid URL in branding', () => {
      const validData = {
        ...validTemplateData,
        styling: {
          ...validTemplateData.styling,
          branding: {
            ...validTemplateData.styling.branding,
            companyWebsite: 'https://valid-website.com',
          },
        },
      };
      expect(() => CreateTemplateSchema.parse(validData)).not.toThrow();
    });

    it('should reject invalid URL in branding', () => {
      const invalidData = {
        ...validTemplateData,
        styling: {
          ...validTemplateData.styling,
          branding: {
            ...validTemplateData.styling.branding,
            companyWebsite: 'invalid-url',
          },
        },
      };
      expect(() => CreateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should accept valid page sizes', () => {
      const validPageSizes = ['A4', 'Letter', 'Legal'];
      
      validPageSizes.forEach(pageSize => {
        const validData = {
          ...validTemplateData,
          styling: {
            ...validTemplateData.styling,
            layout: {
              ...validTemplateData.styling.layout,
              pageSize,
            },
          },
        };
        expect(() => CreateTemplateSchema.parse(validData)).not.toThrow();
      });
    });

    it('should accept valid themes', () => {
      const validThemes = ['professional', 'modern', 'minimal', 'corporate'];
      
      validThemes.forEach(theme => {
        const validData = {
          ...validTemplateData,
          styling: {
            ...validTemplateData.styling,
            theme,
          },
        };
        expect(() => CreateTemplateSchema.parse(validData)).not.toThrow();
      });
    });

    it('should accept valid field types', () => {
      const validFieldTypes = ['text', 'textarea', 'select', 'multiselect', 'date', 'number'];
      
      validFieldTypes.forEach(fieldType => {
        const validData = {
          ...validTemplateData,
          structure: {
            ...validTemplateData.structure,
            sections: [
              {
                ...validTemplateData.structure.sections[0],
                fields: [
                  {
                    id: 'test-field',
                    type: fieldType,
                    label: 'Test Field',
                    required: false,
                  },
                ],
              },
            ],
          },
        };
        expect(() => CreateTemplateSchema.parse(validData)).not.toThrow();
      });
    });
  });

  describe('UpdateTemplateSchema', () => {
    it('should accept partial updates', () => {
      const updateData = {
        name: 'Updated Template Name',
      };
      expect(() => UpdateTemplateSchema.parse(updateData)).not.toThrow();
    });

    it('should accept structure updates', () => {
      const updateData = {
        structure: {
          metadata: { version: '2.0' },
          sections: [
            {
              id: 'new-section',
              type: 'new_section',
              title: 'New Section',
              order: 1,
              required: false,
              editable: true,
            },
          ],
        },
      };
      expect(() => UpdateTemplateSchema.parse(updateData)).not.toThrow();
    });

    it('should accept styling updates', () => {
      const updateData = {
        styling: {
          colors: {
            primary: '#FF0000',
            secondary: '#00FF00',
            accent: '#0000FF',
            background: '#FFFFFF',
            text: '#000000',
            border: '#CCCCCC',
          },
          typography: {
            fontFamily: 'Arial, sans-serif',
            fontSize: {
              base: '16px',
              small: '14px',
              large: '18px',
              heading1: '28px',
              heading2: '24px',
              heading3: '20px',
            },
            lineHeight: {
              tight: '1.2',
              normal: '1.4',
              relaxed: '1.6',
            },
          },
          layout: {
            pageSize: 'Letter',
            margins: {
              top: '0.75in',
              right: '0.75in',
              bottom: '0.75in',
              left: '0.75in',
            },
            headerHeight: '0.75in',
            footerHeight: '0.75in',
          },
          theme: 'modern',
        },
      };
      expect(() => UpdateTemplateSchema.parse(updateData)).not.toThrow();
    });

    it('should accept isDefault updates', () => {
      const updateData = {
        isDefault: true,
      };
      expect(() => UpdateTemplateSchema.parse(updateData)).not.toThrow();
    });

    it('should reject invalid name length', () => {
      const invalidData = {
        name: 'a'.repeat(101), // Too long
      };
      expect(() => UpdateTemplateSchema.parse(invalidData)).toThrow();
    });
  });

  describe('CloneTemplateSchema', () => {
    it('should accept valid clone data', () => {
      const cloneData = {
        name: 'Cloned Template',
      };
      expect(() => CloneTemplateSchema.parse(cloneData)).not.toThrow();
    });

    it('should require name', () => {
      const invalidData = {
        name: '',
      };
      expect(() => CloneTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should reject name that is too long', () => {
      const invalidData = {
        name: 'a'.repeat(101),
      };
      expect(() => CloneTemplateSchema.parse(invalidData)).toThrow();
    });
  });

  describe('GetTemplatesQuerySchema', () => {
    it('should accept valid query parameters', () => {
      const queryData = {
        type: 'PDD',
        isDefault: 'true',
        createdBy: 'user-id',
        page: '2',
        limit: '10',
      };
      expect(() => GetTemplatesQuerySchema.parse(queryData)).not.toThrow();
    });

    it('should transform string values correctly', () => {
      const queryData = {
        isDefault: 'true',
        page: '3',
        limit: '25',
      };
      const parsed = GetTemplatesQuerySchema.parse(queryData);
      expect(parsed.isDefault).toBe(true);
      expect(parsed.page).toBe(3);
      expect(parsed.limit).toBe(25);
    });

    it('should handle false isDefault', () => {
      const queryData = {
        isDefault: 'false',
      };
      const parsed = GetTemplatesQuerySchema.parse(queryData);
      expect(parsed.isDefault).toBe(false);
    });

    it('should limit maximum page size', () => {
      const queryData = {
        limit: '200', // Should be capped at 100
      };
      const parsed = GetTemplatesQuerySchema.parse(queryData);
      expect(parsed.limit).toBe(100);
    });

    it('should provide default values', () => {
      const queryData = {};
      const parsed = GetTemplatesQuerySchema.parse(queryData);
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(20);
    });
  });

  describe('ValidateTemplateSchema', () => {
    it('should accept valid validation data', () => {
      const validationData = {
        type: 'PDD',
        structure: {
          metadata: { version: '1.0' },
          sections: [
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
          ],
        },
      };
      expect(() => ValidateTemplateSchema.parse(validationData)).not.toThrow();
    });

    it('should require type', () => {
      const invalidData = {
        structure: {
          metadata: { version: '1.0' },
          sections: [],
        },
      };
      expect(() => ValidateTemplateSchema.parse(invalidData)).toThrow();
    });

    it('should require structure', () => {
      const invalidData = {
        type: 'PDD',
      };
      expect(() => ValidateTemplateSchema.parse(invalidData)).toThrow();
    });
  });
});
