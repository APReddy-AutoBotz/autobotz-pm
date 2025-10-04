import { describe, it, expect } from 'vitest';
import {
  transcriptUploadSchema,
  transcriptAnalysisSchema,
  updateTranscriptSchema,
  transcriptQuerySchema,
  extractedDataSchema,
  stakeholderSchema,
  requirementSchema,
  decisionSchema,
  actionItemSchema,
  riskSchema,
} from '../validation';

describe('Transcript Validation Schemas', () => {
  describe('transcriptUploadSchema', () => {
    it('should validate valid transcript upload data', () => {
      const validData = {
        filename: 'meeting-2024-01-15.txt',
        content: 'This is a meeting transcript with sufficient content.',
        documentId: 'doc_123'
      };

      const result = transcriptUploadSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate without optional documentId', () => {
      const validData = {
        filename: 'meeting.txt',
        content: 'Meeting transcript content here.'
      };

      const result = transcriptUploadSchema.parse(validData);
      expect(result.filename).toBe('meeting.txt');
      expect(result.content).toBe('Meeting transcript content here.');
      expect(result.documentId).toBeUndefined();
    });

    it('should reject empty filename', () => {
      const invalidData = {
        filename: '',
        content: 'Valid content here.'
      };

      expect(() => transcriptUploadSchema.parse(invalidData)).toThrow('Filename is required');
    });

    it('should reject short content', () => {
      const invalidData = {
        filename: 'test.txt',
        content: 'Short'
      };

      expect(() => transcriptUploadSchema.parse(invalidData)).toThrow(
        'Transcript content must be at least 10 characters'
      );
    });
  });

  describe('transcriptAnalysisSchema', () => {
    it('should validate analysis request with all fields', () => {
      const validData = {
        transcriptId: 'clp123456789',
        analysisType: 'stakeholders' as const
      };

      const result = transcriptAnalysisSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should default to "all" analysis type', () => {
      const data = {
        transcriptId: 'clp123456789'
      };

      const result = transcriptAnalysisSchema.parse(data);
      expect(result.analysisType).toBe('all');
    });

    it('should validate all analysis types', () => {
      const analysisTypes = ['stakeholders', 'requirements', 'decisions', 'all'] as const;

      analysisTypes.forEach(type => {
        const data = {
          transcriptId: 'clp123456789',
          analysisType: type
        };

        const result = transcriptAnalysisSchema.parse(data);
        expect(result.analysisType).toBe(type);
      });
    });

    it('should reject invalid transcript ID format', () => {
      const invalidData = {
        transcriptId: 'invalid-id',
        analysisType: 'all' as const
      };

      expect(() => transcriptAnalysisSchema.parse(invalidData)).toThrow('Invalid transcript ID');
    });
  });

  describe('updateTranscriptSchema', () => {
    it('should validate partial update data', () => {
      const validData = {
        filename: 'updated-meeting.txt'
      };

      const result = updateTranscriptSchema.parse(validData);
      expect(result.filename).toBe('updated-meeting.txt');
    });

    it('should validate full update data', () => {
      const validData = {
        filename: 'updated-meeting.txt',
        content: 'Updated transcript content here.',
        documentId: 'doc_456',
        extractedData: {
          stakeholders: [{ name: 'John Doe', role: 'BA', organization: 'Finance' }],
          requirements: [],
          decisions: [],
          actionItems: [],
          risks: []
        }
      };

      const result = updateTranscriptSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should allow null documentId', () => {
      const validData = {
        documentId: null
      };

      const result = updateTranscriptSchema.parse(validData);
      expect(result.documentId).toBeNull();
    });
  });

  describe('transcriptQuerySchema', () => {
    it('should validate query with defaults', () => {
      const result = transcriptQuerySchema.parse({});
      
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.sortBy).toBe('createdAt');
      expect(result.sortOrder).toBe('desc');
    });

    it('should validate custom query parameters', () => {
      const queryData = {
        page: 2,
        limit: 50,
        search: 'invoice processing',
        documentId: 'clp123456789',
        uploadedBy: 'clp987654321',
        sortBy: 'filename' as const,
        sortOrder: 'asc' as const
      };

      const result = transcriptQuerySchema.parse(queryData);
      expect(result).toEqual(queryData);
    });

    it('should coerce string numbers to integers', () => {
      const queryData = {
        page: '3',
        limit: '25'
      };

      const result = transcriptQuerySchema.parse(queryData);
      expect(result.page).toBe(3);
      expect(result.limit).toBe(25);
    });

    it('should enforce minimum page number', () => {
      const invalidData = { page: 0 };

      expect(() => transcriptQuerySchema.parse(invalidData)).toThrow();
    });

    it('should enforce maximum limit', () => {
      const invalidData = { limit: 150 };

      expect(() => transcriptQuerySchema.parse(invalidData)).toThrow();
    });
  });

  describe('extractedDataSchema', () => {
    it('should validate complete extracted data', () => {
      const validData = {
        stakeholders: [
          { name: 'John Doe', role: 'Business Analyst', organization: 'Finance' },
          { name: 'Jane Smith', role: 'Project Manager' }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'Automate invoice processing',
            priority: 'HIGH' as const,
            category: 'Process Automation',
            source: 'John Doe'
          }
        ],
        decisions: [
          {
            id: 'DEC-001',
            description: 'Use RPA solution',
            rationale: 'Faster implementation',
            decisionMaker: 'Jane Smith',
            timestamp: '2024-01-15T10:30:00Z'
          }
        ],
        actionItems: [
          {
            id: 'ACT-001',
            description: 'Create technical specification',
            assignee: 'Mike Johnson',
            dueDate: '2024-01-30',
            priority: 'HIGH' as const
          }
        ],
        risks: [
          {
            id: 'RISK-001',
            description: 'Integration complexity',
            impact: 'MEDIUM' as const,
            probability: 'HIGH' as const,
            mitigation: 'Conduct feasibility study'
          }
        ]
      };

      const result = extractedDataSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate empty arrays', () => {
      const validData = {
        stakeholders: [],
        requirements: [],
        decisions: [],
        actionItems: [],
        risks: []
      };

      const result = extractedDataSchema.parse(validData);
      expect(result).toEqual(validData);
    });
  });

  describe('stakeholderSchema', () => {
    it('should validate stakeholder with all fields', () => {
      const validData = {
        name: 'John Doe',
        role: 'Business Analyst',
        organization: 'Finance Department'
      };

      const result = stakeholderSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate stakeholder without organization', () => {
      const validData = {
        name: 'Jane Smith',
        role: 'Project Manager'
      };

      const result = stakeholderSchema.parse(validData);
      expect(result.name).toBe('Jane Smith');
      expect(result.role).toBe('Project Manager');
      expect(result.organization).toBeUndefined();
    });

    it('should reject empty name', () => {
      const invalidData = {
        name: '',
        role: 'Manager'
      };

      expect(() => stakeholderSchema.parse(invalidData)).toThrow('Stakeholder name is required');
    });

    it('should reject empty role', () => {
      const invalidData = {
        name: 'John Doe',
        role: ''
      };

      expect(() => stakeholderSchema.parse(invalidData)).toThrow('Stakeholder role is required');
    });
  });

  describe('requirementSchema', () => {
    it('should validate requirement with all fields', () => {
      const validData = {
        id: 'REQ-001',
        description: 'System must process invoices automatically',
        priority: 'HIGH' as const,
        category: 'Process Automation',
        source: 'John Doe'
      };

      const result = requirementSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate all priority levels', () => {
      const priorities = ['HIGH', 'MEDIUM', 'LOW'] as const;

      priorities.forEach(priority => {
        const data = {
          id: 'REQ-001',
          description: 'Test requirement',
          priority,
          category: 'General',
          source: 'Test User'
        };

        const result = requirementSchema.parse(data);
        expect(result.priority).toBe(priority);
      });
    });

    it('should reject invalid priority', () => {
      const invalidData = {
        id: 'REQ-001',
        description: 'Test requirement',
        priority: 'CRITICAL',
        category: 'General',
        source: 'Test User'
      };

      expect(() => requirementSchema.parse(invalidData)).toThrow();
    });
  });

  describe('decisionSchema', () => {
    it('should validate decision with all fields', () => {
      const validData = {
        id: 'DEC-001',
        description: 'Implement RPA solution',
        rationale: 'Reduces manual effort significantly',
        decisionMaker: 'Jane Smith',
        timestamp: '2024-01-15T10:30:00.000Z'
      };

      const result = decisionSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject invalid timestamp format', () => {
      const invalidData = {
        id: 'DEC-001',
        description: 'Test decision',
        rationale: 'Test rationale',
        decisionMaker: 'Test User',
        timestamp: '2024-01-15 10:30:00'
      };

      expect(() => decisionSchema.parse(invalidData)).toThrow('Invalid timestamp format');
    });
  });

  describe('actionItemSchema', () => {
    it('should validate action item with all fields', () => {
      const validData = {
        id: 'ACT-001',
        description: 'Create technical specification',
        assignee: 'Mike Johnson',
        dueDate: '2024-01-30',
        priority: 'HIGH' as const
      };

      const result = actionItemSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate action item with optional fields', () => {
      const validData = {
        id: 'ACT-002',
        description: 'Review requirements',
        priority: 'MEDIUM' as const
      };

      const result = actionItemSchema.parse(validData);
      expect(result.assignee).toBeUndefined();
      expect(result.dueDate).toBeUndefined();
    });
  });

  describe('riskSchema', () => {
    it('should validate risk with all fields', () => {
      const validData = {
        id: 'RISK-001',
        description: 'Legacy system integration challenges',
        impact: 'HIGH' as const,
        probability: 'MEDIUM' as const,
        mitigation: 'Conduct technical feasibility study'
      };

      const result = riskSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate risk without mitigation', () => {
      const validData = {
        id: 'RISK-002',
        description: 'Resource availability concerns',
        impact: 'MEDIUM' as const,
        probability: 'LOW' as const
      };

      const result = riskSchema.parse(validData);
      expect(result.mitigation).toBeUndefined();
    });

    it('should validate all impact and probability levels', () => {
      const levels = ['HIGH', 'MEDIUM', 'LOW'] as const;

      levels.forEach(impact => {
        levels.forEach(probability => {
          const data = {
            id: 'RISK-001',
            description: 'Test risk',
            impact,
            probability
          };

          const result = riskSchema.parse(data);
          expect(result.impact).toBe(impact);
          expect(result.probability).toBe(probability);
        });
      });
    });
  });

  describe('Type Inference', () => {
    it('should infer correct types from schemas', () => {
      // This test ensures TypeScript type inference works correctly
      const transcriptUpload = transcriptUploadSchema.parse({
        filename: 'test.txt',
        content: 'Test content here.'
      });

      // TypeScript should infer these types correctly
      expect(typeof transcriptUpload.filename).toBe('string');
      expect(typeof transcriptUpload.content).toBe('string');
      expect(transcriptUpload.documentId).toBeUndefined();

      const extractedData = extractedDataSchema.parse({
        stakeholders: [],
        requirements: [],
        decisions: [],
        actionItems: [],
        risks: []
      });

      expect(Array.isArray(extractedData.stakeholders)).toBe(true);
      expect(Array.isArray(extractedData.requirements)).toBe(true);
      expect(Array.isArray(extractedData.decisions)).toBe(true);
      expect(Array.isArray(extractedData.actionItems)).toBe(true);
      expect(Array.isArray(extractedData.risks)).toBe(true);
    });
  });
});
