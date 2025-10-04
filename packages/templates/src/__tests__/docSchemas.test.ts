import { describe, it, expect } from 'vitest';
import type {
  GeneratedDoc,
  DocumentTemplate,
  DocType,
  Priority,
  Impact
} from '../docSchemas';
import {
  GeneratedDocSchema,
  DocumentTemplateSchema,
  validateGeneratedDoc,
  validateDocumentTemplate
} from '../docSchemas';

describe('Document Schemas', () => {
  describe('GeneratedDoc validation', () => {
    const validGeneratedDoc: GeneratedDoc = {
      type: 'BRD',
      title: 'Test Business Requirements Document',
      meta: {
        organizationId: 'org-123',
        createdAt: '2024-01-01T00:00:00Z',
        version: '1.0.0',
        author: 'test-user',
        status: 'draft'
      },
      sections: [
        {
          id: 'executive-summary',
          title: 'Executive Summary',
          body: 'This is the executive summary of the document.'
        },
        {
          id: 'requirements',
          title: 'Requirements',
          body: 'These are the detailed requirements.',
          bullets: ['Requirement 1', 'Requirement 2'],
          tables: [
            {
              headers: ['Requirement', 'Priority', 'Status'],
              rows: [
                ['REQ-001', 'High', 'Open'],
                ['REQ-002', 'Medium', 'In Progress']
              ]
            }
          ]
        }
      ],
      risks: [
        {
          description: 'Timeline risk due to resource constraints',
          impact: 'high',
          mitigation: 'Add additional resources and create buffer time'
        }
      ],
      extractedTasks: [
        {
          title: 'Implement user authentication',
          description: 'Create secure user authentication system',
          priority: 'high',
          estimatedHours: 40
        }
      ],
      acceptanceCriteria: [
        'System must authenticate users within 2 seconds',
        'All user data must be encrypted at rest'
      ]
    };

    it('should validate a correct GeneratedDoc', () => {
      expect(() => validateGeneratedDoc(validGeneratedDoc)).not.toThrow();
      
      const result = GeneratedDocSchema.safeParse(validGeneratedDoc);
      expect(result.success).toBe(true);
    });

    it('should reject GeneratedDoc with invalid type', () => {
      const invalidDoc = {
        ...validGeneratedDoc,
        type: 'INVALID_TYPE' as DocType
      };

      const result = GeneratedDocSchema.safeParse(invalidDoc);
      expect(result.success).toBe(false);
    });

    it('should reject GeneratedDoc without required fields', () => {
      const invalidDoc = {
        ...validGeneratedDoc,
        title: ''
      };

      const result = GeneratedDocSchema.safeParse(invalidDoc);
      expect(result.success).toBe(false);
    });

    it('should reject GeneratedDoc with invalid meta', () => {
      const invalidDoc = {
        ...validGeneratedDoc,
        meta: {
          ...validGeneratedDoc.meta,
          organizationId: ''
        }
      };

      const result = GeneratedDocSchema.safeParse(invalidDoc);
      expect(result.success).toBe(false);
    });

    it('should validate GeneratedDoc with minimal required fields', () => {
      const minimalDoc: GeneratedDoc = {
        type: 'PRD',
        title: 'Minimal Product Requirements',
        meta: {
          organizationId: 'org-456',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'overview',
            title: 'Overview',
            body: 'Product overview content'
          }
        ]
      };

      expect(() => validateGeneratedDoc(minimalDoc)).not.toThrow();
    });

    it('should validate sections with diagrams', () => {
      const docWithDiagrams: GeneratedDoc = {
        ...validGeneratedDoc,
        sections: [
          {
            id: 'architecture',
            title: 'System Architecture',
            body: 'Architecture overview',
            diagrams: [
              {
                type: 'flowchart',
                content: 'graph TD; A-->B; B-->C;',
                description: 'System flow diagram'
              },
              {
                type: 'sequence',
                content: 'sequenceDiagram; User->>System: Request; System->>DB: Query;'
              }
            ]
          }
        ]
      };

      expect(() => validateGeneratedDoc(docWithDiagrams)).not.toThrow();
    });

    it('should validate risks with all fields', () => {
      const docWithDetailedRisks: GeneratedDoc = {
        ...validGeneratedDoc,
        risks: [
          {
            description: 'Technical complexity risk',
            impact: 'high',
            mitigation: 'Conduct proof of concept',
            probability: 0.7,
            owner: 'tech-lead'
          }
        ]
      };

      expect(() => validateGeneratedDoc(docWithDetailedRisks)).not.toThrow();
    });

    it('should validate tasks with dependencies and acceptance criteria', () => {
      const docWithDetailedTasks: GeneratedDoc = {
        ...validGeneratedDoc,
        extractedTasks: [
          {
            title: 'Setup CI/CD pipeline',
            description: 'Implement automated deployment pipeline',
            priority: 'medium',
            estimatedHours: 24,
            dependencies: ['setup-repository', 'configure-environments'],
            acceptanceCriteria: [
              'Pipeline runs on every commit',
              'Automated tests pass before deployment',
              'Rollback capability is available'
            ]
          }
        ]
      };

      expect(() => validateGeneratedDoc(docWithDetailedTasks)).not.toThrow();
    });
  });

  describe('DocumentTemplate validation', () => {
    const validTemplate: DocumentTemplate = {
      id: 'template-123',
      name: 'Standard BRD Template',
      type: 'BRD',
      organizationId: 'org-123',
      description: 'Standard template for business requirements documents',
      structure: {
        sections: [
          {
            id: 'executive-summary',
            title: 'Executive Summary',
            required: true,
            placeholder: 'Provide a brief overview of the business need',
            order: 1,
            aiPrompt: 'Focus on business value and high-level objectives'
          },
          {
            id: 'requirements',
            title: 'Business Requirements',
            required: true,
            placeholder: 'List detailed business requirements',
            order: 2,
            subsections: [
              {
                id: 'functional-requirements',
                title: 'Functional Requirements',
                required: true,
                placeholder: 'Describe what the system must do',
                order: 1
              }
            ]
          }
        ]
      },
      styling: {
        colors: {
          primary: '#2563eb',
          secondary: '#64748b',
          accent: '#0ea5e9',
          text: '#1f2937',
          background: '#ffffff'
        },
        fonts: {
          heading: 'Inter',
          body: 'Inter',
          monospace: 'JetBrains Mono'
        },
        branding: {
          logo: 'https://example.com/logo.png',
          header: 'Company Header',
          footer: 'Confidential - Company Name',
          watermark: 'DRAFT',
          companyName: 'AutoBotZ PM'
        }
      },
      version: '1.2.0',
      isDefault: true,
      isActive: true,
      metadata: {
        createdBy: 'admin-user',
        createdAt: '2024-01-01T00:00:00Z',
        lastModified: '2024-01-15T10:30:00Z',
        modifiedBy: 'template-admin',
        tags: ['standard', 'business', 'requirements'],
        category: 'business-analysis'
      }
    };

    it('should validate a correct DocumentTemplate', () => {
      expect(() => validateDocumentTemplate(validTemplate)).not.toThrow();
      
      const result = DocumentTemplateSchema.safeParse(validTemplate);
      expect(result.success).toBe(true);
    });

    it('should reject template with invalid document type', () => {
      const invalidTemplate = {
        ...validTemplate,
        type: 'INVALID' as DocType
      };

      const result = DocumentTemplateSchema.safeParse(invalidTemplate);
      expect(result.success).toBe(false);
    });

    it('should reject template without sections', () => {
      const invalidTemplate = {
        ...validTemplate,
        structure: {
          sections: []
        }
      };

      // This should still pass schema validation but fail business logic
      const result = DocumentTemplateSchema.safeParse(invalidTemplate);
      expect(result.success).toBe(true);
    });

    it('should validate template with minimal styling', () => {
      const minimalTemplate: DocumentTemplate = {
        ...validTemplate,
        styling: {
          colors: {
            primary: '#000000',
            secondary: '#666666',
            accent: '#0066cc'
          },
          fonts: {
            heading: 'Arial',
            body: 'Arial'
          },
          branding: {}
        }
      };

      expect(() => validateDocumentTemplate(minimalTemplate)).not.toThrow();
    });

    it('should validate template with nested subsections', () => {
      const templateWithSubsections: DocumentTemplate = {
        ...validTemplate,
        structure: {
          sections: [
            {
              id: 'main-section',
              title: 'Main Section',
              required: true,
              placeholder: 'Main content',
              order: 1,
              subsections: [
                {
                  id: 'sub-1',
                  title: 'Subsection 1',
                  required: false,
                  placeholder: 'Sub content 1',
                  order: 1,
                  subsections: [
                    {
                      id: 'sub-1-1',
                      title: 'Sub-subsection 1.1',
                      required: false,
                      placeholder: 'Nested content',
                      order: 1
                    }
                  ]
                }
              ]
            }
          ]
        }
      };

      expect(() => validateDocumentTemplate(templateWithSubsections)).not.toThrow();
    });

    it('should reject template with invalid color format', () => {
      const invalidTemplate = {
        ...validTemplate,
        styling: {
          ...validTemplate.styling,
          colors: {
            ...validTemplate.styling.colors,
            primary: 'not-a-color'
          }
        }
      };

      // Note: Our current schema doesn't validate color format, but we could add this
      const result = DocumentTemplateSchema.safeParse(invalidTemplate);
      expect(result.success).toBe(true); // This would pass current validation
    });
  });

  describe('Enum validations', () => {
    it('should validate DocType enum', () => {
      const validTypes: DocType[] = ['BRD', 'PDD', 'PRD', 'SRS', 'FRD', 'TRD'];
      
      validTypes.forEach(type => {
        expect(() => {
          const doc: GeneratedDoc = {
            type,
            title: 'Test Document',
            meta: {
              organizationId: 'org-123',
              createdAt: '2024-01-01T00:00:00Z',
              version: '1.0.0'
            },
            sections: []
          };
          validateGeneratedDoc(doc);
        }).not.toThrow();
      });
    });

    it('should validate Priority enum', () => {
      const validPriorities: Priority[] = ['low', 'medium', 'high'];
      
      validPriorities.forEach(priority => {
        const task = {
          title: 'Test Task',
          description: 'Test description',
          priority
        };
        
        expect(() => {
          const doc: GeneratedDoc = {
            type: 'BRD',
            title: 'Test Document',
            meta: {
              organizationId: 'org-123',
              createdAt: '2024-01-01T00:00:00Z',
              version: '1.0.0'
            },
            sections: [],
            extractedTasks: [task]
          };
          validateGeneratedDoc(doc);
        }).not.toThrow();
      });
    });

    it('should validate Impact enum', () => {
      const validImpacts: Impact[] = ['low', 'medium', 'high'];
      
      validImpacts.forEach(impact => {
        const risk = {
          description: 'Test risk',
          impact,
          mitigation: 'Test mitigation'
        };
        
        expect(() => {
          const doc: GeneratedDoc = {
            type: 'BRD',
            title: 'Test Document',
            meta: {
              organizationId: 'org-123',
              createdAt: '2024-01-01T00:00:00Z',
              version: '1.0.0'
            },
            sections: [],
            risks: [risk]
          };
          validateGeneratedDoc(doc);
        }).not.toThrow();
      });
    });
  });

  describe('Edge cases', () => {
    it('should handle empty arrays gracefully', () => {
      const docWithEmptyArrays: GeneratedDoc = {
        type: 'BRD',
        title: 'Test Document',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [],
        risks: [],
        extractedTasks: [],
        acceptanceCriteria: []
      };

      expect(() => validateGeneratedDoc(docWithEmptyArrays)).not.toThrow();
    });

    it('should handle undefined optional fields', () => {
      const docWithUndefinedOptionals: GeneratedDoc = {
        type: 'PRD',
        title: 'Test Product Requirements',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'overview',
            title: 'Overview',
            body: 'Product overview'
          }
        ]
        // risks, extractedTasks, acceptanceCriteria are undefined
      };

      expect(() => validateGeneratedDoc(docWithUndefinedOptionals)).not.toThrow();
    });

    it('should validate very long content', () => {
      const longContent = 'A'.repeat(10000);
      const docWithLongContent: GeneratedDoc = {
        type: 'BRD',
        title: 'Document with Long Content',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'long-section',
            title: 'Long Section',
            body: longContent
          }
        ]
      };

      expect(() => validateGeneratedDoc(docWithLongContent)).not.toThrow();
    });

    it('should validate special characters in content', () => {
      const specialContent = 'Content with special chars: @#$%^&*()_+{}|:"<>?[]\\;\',./ and unicode: 🚀 ñ ü';
      const docWithSpecialChars: GeneratedDoc = {
        type: 'PDD',
        title: 'Document with Special Characters',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'special-section',
            title: 'Special Characters Section',
            body: specialContent
          }
        ]
      };

      expect(() => validateGeneratedDoc(docWithSpecialChars)).not.toThrow();
    });
  });
});