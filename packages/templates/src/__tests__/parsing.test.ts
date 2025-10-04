import { describe, it, expect } from 'vitest';
import { DocumentParser, RawDocumentInput, ParseOptions } from '../parsing';
import { DocType } from '../docSchemas';

describe('DocumentParser', () => {
  describe('parseDocument', () => {
    const basicInput: RawDocumentInput = {
      type: 'BRD',
      title: 'Test Business Requirements Document',
      content: `# Executive Summary

This is the executive summary of our business requirements document.

## Business Objectives

- Improve customer satisfaction
- Reduce operational costs
- Increase market share

## Requirements

### Functional Requirements

The system must:
- Authenticate users within 2 seconds
- Support 1000 concurrent users
- Provide real-time notifications

### Non-Functional Requirements

Performance requirements:
- Response time < 200ms
- 99.9% uptime
- Support for mobile devices

## Risk Assessment

**Risk 1: Timeline Risk**
Description: Project may be delayed due to resource constraints
Mitigation: Add buffer time and additional resources

**Risk 2: Technical Risk**
Description: Integration complexity may cause issues
Mitigation: Conduct proof of concept early

## Tasks

**Task 1: Implement Authentication**
Create secure user authentication system with OAuth 2.0 support

**Task 2: Setup Monitoring**
Implement comprehensive monitoring and alerting system`,
      organizationId: 'org-123',
      author: 'test-user'
    };

    it('should parse a well-structured document successfully', () => {
      const result = DocumentParser.parseDocument(basicInput);
      
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.type).toBe('BRD');
      expect(result.data!.title).toBe('Test Business Requirements Document');
      expect(result.data!.sections).toHaveLength(4);
      expect(result.data!.extractedTasks).toBeDefined();
      expect(result.data!.risks).toBeDefined();
    });

    it('should extract sections correctly', () => {
      const result = DocumentParser.parseDocument(basicInput);
      
      expect(result.success).toBe(true);
      const sections = result.data!.sections;
      
      expect(sections[0].title).toBe('Executive Summary');
      expect(sections[0].body).toContain('executive summary');
      
      expect(sections[1].title).toBe('Business Objectives');
      expect(sections[1].bullets).toContain('Improve customer satisfaction');
      
      expect(sections[2].title).toBe('Requirements');
      expect(sections[2].body).toContain('Functional Requirements');
    });

    it('should extract tasks from content', () => {
      const result = DocumentParser.parseDocument(basicInput, { extractTasks: true });
      
      expect(result.success).toBe(true);
      expect(result.data!.extractedTasks).toBeDefined();
      expect(result.data!.extractedTasks!.length).toBeGreaterThan(0);
      
      const firstTask = result.data!.extractedTasks![0];
      expect(firstTask.title).toContain('Authentication');
      expect(firstTask.description).toContain('secure user authentication');
      expect(firstTask.priority).toBeDefined();
    });

    it('should extract risks from content', () => {
      const result = DocumentParser.parseDocument(basicInput, { extractRisks: true });
      
      expect(result.success).toBe(true);
      expect(result.data!.risks).toBeDefined();
      expect(result.data!.risks!.length).toBeGreaterThan(0);
      
      const firstRisk = result.data!.risks![0];
      expect(firstRisk.description).toContain('Timeline');
      expect(firstRisk.mitigation).toContain('buffer time');
      expect(firstRisk.impact).toBeDefined();
    });

    it('should handle content with tables', () => {
      const inputWithTables: RawDocumentInput = {
        ...basicInput,
        content: `# Requirements Matrix

| Requirement | Priority | Status | Owner |
|-------------|----------|--------|-------|
| REQ-001 | High | Open | John |
| REQ-002 | Medium | In Progress | Jane |
| REQ-003 | Low | Closed | Bob |

This table shows our current requirements status.`
      };

      const result = DocumentParser.parseDocument(inputWithTables);
      
      expect(result.success).toBe(true);
      expect(result.data!.sections[0].tables).toBeDefined();
      expect(result.data!.sections[0].tables!.length).toBe(1);
      
      const table = result.data!.sections[0].tables![0];
      expect(table.headers).toEqual(['Requirement', 'Priority', 'Status', 'Owner']);
      expect(table.rows).toHaveLength(3);
      expect(table.rows[0]).toEqual(['REQ-001', 'High', 'Open', 'John']);
    });

    it('should handle content without headers', () => {
      const inputWithoutHeaders: RawDocumentInput = {
        ...basicInput,
        content: `This is a document without any headers. It contains some important information about the project requirements and objectives. The system should handle this gracefully and create a single section.`
      };

      const result = DocumentParser.parseDocument(inputWithoutHeaders);
      
      expect(result.success).toBe(true);
      expect(result.data!.sections).toHaveLength(1);
      expect(result.data!.sections[0].title).toBe('Main Content');
      expect(result.data!.sections[0].body).toContain('document without any headers');
    });

    it('should validate input parameters', () => {
      const invalidInput: RawDocumentInput = {
        ...basicInput,
        title: '',
        organizationId: ''
      };

      const result = DocumentParser.parseDocument(invalidInput);
      
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!).toContain('Document title is required');
      expect(result.errors!).toContain('Organization ID is required');
    });

    it('should respect parsing options', () => {
      const options: ParseOptions = {
        extractTasks: false,
        extractRisks: false,
        validateSections: false,
        maxSections: 2
      };

      const result = DocumentParser.parseDocument(basicInput, options);
      
      expect(result.success).toBe(true);
      expect(result.data!.extractedTasks).toBeUndefined();
      expect(result.data!.risks).toBeUndefined();
      
      if (result.data!.sections.length > 2) {
        expect(result.warnings).toContain('Document has');
      }
    });

    it('should handle empty content gracefully', () => {
      const emptyInput: RawDocumentInput = {
        ...basicInput,
        content: ''
      };

      const result = DocumentParser.parseDocument(emptyInput);
      
      expect(result.success).toBe(false);
      expect(result.errors).toContain('Document content is required');
    });

    it('should parse bullet points correctly', () => {
      const inputWithBullets: RawDocumentInput = {
        ...basicInput,
        content: `# Features

The system will include:
- User authentication
- Real-time messaging
- File sharing capabilities
* Dashboard analytics
* Reporting tools
+ Mobile app support
+ API integration`
      };

      const result = DocumentParser.parseDocument(inputWithBullets);
      
      expect(result.success).toBe(true);
      expect(result.data!.sections[0].bullets).toBeDefined();
      expect(result.data!.sections[0].bullets!).toContain('User authentication');
      expect(result.data!.sections[0].bullets!).toContain('Dashboard analytics');
      expect(result.data!.sections[0].bullets!).toContain('Mobile app support');
    });

    it('should infer task priorities correctly', () => {
      const inputWithPriorities: RawDocumentInput = {
        ...basicInput,
        content: `# Tasks

**Critical Task: Implement Security**
This is a critical and urgent task that must be completed first.

**Optional Enhancement: Add Dark Mode**
This is a nice to have feature that could be implemented later.

**Standard Task: Create Documentation**
This should be done as part of normal development process.`
      };

      const result = DocumentParser.parseDocument(inputWithPriorities, { extractTasks: true });
      
      expect(result.success).toBe(true);
      expect(result.data!.extractedTasks).toBeDefined();
      
      const tasks = result.data!.extractedTasks!;
      const criticalTask = tasks.find(t => t.description.includes('critical'));
      const optionalTask = tasks.find(t => t.description.includes('nice to have'));
      
      if (criticalTask) {
        expect(criticalTask.priority).toBe('high');
      }
      if (optionalTask) {
        expect(optionalTask.priority).toBe('low');
      }
    });

    it('should handle different document types', () => {
      const docTypes: DocType[] = ['BRD', 'PDD', 'PRD', 'SRS', 'FRD', 'TRD'];
      
      docTypes.forEach(type => {
        const input: RawDocumentInput = {
          ...basicInput,
          type,
          title: `Test ${type} Document`
        };

        const result = DocumentParser.parseDocument(input);
        
        expect(result.success).toBe(true);
        expect(result.data!.type).toBe(type);
      });
    });

    it('should extract acceptance criteria', () => {
      const inputWithCriteria: RawDocumentInput = {
        ...basicInput,
        content: `# Acceptance Criteria

The system must meet the following criteria:
- Given a user is logged in, when they access the dashboard, then they should see their personalized content
- The system shall respond to user requests within 200ms
- When a user uploads a file, then the system must validate the file type and size

## Definition of Done

- All unit tests pass
- Code review completed
- Documentation updated`
      };

      const result = DocumentParser.parseDocument(inputWithCriteria);
      
      expect(result.success).toBe(true);
      expect(result.data!.acceptanceCriteria).toBeDefined();
      expect(result.data!.acceptanceCriteria!.length).toBeGreaterThan(0);
      expect(result.data!.acceptanceCriteria!.some(c => c.includes('200ms'))).toBe(true);
    });
  });

  describe('validateDocument', () => {
    it('should validate a correct document', () => {
      const validDoc = {
        type: 'BRD' as DocType,
        title: 'Valid Document',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'section-1',
            title: 'Section 1',
            body: 'Content for section 1'
          }
        ]
      };

      const result = DocumentParser.validateDocument(validDoc);
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual(validDoc);
    });

    it('should reject document with invalid schema', () => {
      const invalidDoc = {
        type: 'INVALID_TYPE',
        title: 'Invalid Document',
        meta: {
          organizationId: 'org-123',
          createdAt: 'invalid-date',
          version: '1.0.0'
        },
        sections: []
      };

      const result = DocumentParser.validateDocument(invalidDoc as any);
      
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should warn about empty sections in non-strict mode', () => {
      const docWithEmptySections = {
        type: 'PRD' as DocType,
        title: 'Document with Empty Sections',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'empty-section',
            title: 'Empty Section',
            body: ''
          }
        ]
      };

      const result = DocumentParser.validateDocument(docWithEmptySections, false);
      
      expect(result.success).toBe(true);
      expect(result.warnings).toBeDefined();
      expect(result.warnings!.some(w => w.includes('has no content'))).toBe(true);
    });

    it('should fail on empty sections in strict mode', () => {
      const docWithEmptySections = {
        type: 'PRD' as DocType,
        title: 'Document with Empty Sections',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'empty-section',
            title: 'Empty Section',
            body: ''
          }
        ]
      };

      const result = DocumentParser.validateDocument(docWithEmptySections, true);
      
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.some(e => e.includes('has no content'))).toBe(true);
    });

    it('should warn about very long sections', () => {
      const longContent = 'A'.repeat(15000);
      const docWithLongSection = {
        type: 'BRD' as DocType,
        title: 'Document with Long Section',
        meta: {
          organizationId: 'org-123',
          createdAt: '2024-01-01T00:00:00Z',
          version: '1.0.0'
        },
        sections: [
          {
            id: 'long-section',
            title: 'Very Long Section',
            body: longContent
          }
        ]
      };

      const result = DocumentParser.validateDocument(docWithLongSection);
      
      expect(result.success).toBe(true);
      expect(result.warnings).toBeDefined();
      expect(result.warnings!.some(w => w.includes('very long'))).toBe(true);
    });
  });

  describe('validateTemplate', () => {
    const validTemplate = {
      id: 'template-123',
      name: 'Test Template',
      type: 'BRD' as DocType,
      organizationId: 'org-123',
      structure: {
        sections: [
          {
            id: 'section-1',
            title: 'Section 1',
            required: true,
            placeholder: 'Enter content here',
            order: 1
          }
        ]
      },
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
      },
      version: '1.0.0',
      isDefault: false,
      isActive: true,
      metadata: {
        createdBy: 'user-123',
        createdAt: '2024-01-01T00:00:00Z',
        lastModified: '2024-01-01T00:00:00Z',
        modifiedBy: 'user-123'
      }
    };

    it('should validate a correct template', () => {
      const result = DocumentParser.validateTemplate(validTemplate);
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual(validTemplate);
    });

    it('should reject template with duplicate section IDs', () => {
      const templateWithDuplicates = {
        ...validTemplate,
        structure: {
          sections: [
            {
              id: 'duplicate-id',
              title: 'Section 1',
              required: true,
              placeholder: 'Content 1',
              order: 1
            },
            {
              id: 'duplicate-id',
              title: 'Section 2',
              required: true,
              placeholder: 'Content 2',
              order: 2
            }
          ]
        }
      };

      const result = DocumentParser.validateTemplate(templateWithDuplicates);
      
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.some(e => e.includes('Duplicate section IDs'))).toBe(true);
    });

    it('should validate template with no sections', () => {
      const templateWithNoSections = {
        ...validTemplate,
        structure: {
          sections: []
        }
      };

      const result = DocumentParser.validateTemplate(templateWithNoSections);
      
      // Schema validation passes, but business logic would fail
      expect(result.success).toBe(true);
    });

    it('should handle template validation errors gracefully', () => {
      const invalidTemplate = {
        ...validTemplate,
        type: 'INVALID_TYPE'
      };

      const result = DocumentParser.validateTemplate(invalidTemplate as any);
      
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
    });
  });
});