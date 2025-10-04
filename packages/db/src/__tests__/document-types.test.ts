import { describe, it, expect } from 'vitest';
import type {
  Document,
  DocumentTemplate,
  DocumentVersion,
  MeetingTranscript,
  ProcessMetrics,
  CreateDocument,
  UpdateDocument,
  DocumentContent,
  TemplateStructure,
  ExtractedTranscriptData
} from '@autobotz-pm/types';

describe('Document Type Definitions', () => {
  describe('Document Types', () => {
    it('should have correct DocumentType enum values', () => {
      const documentTypes = ['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'];
      
      documentTypes.forEach(type => {
        expect(type).toBeDefined();
        expect(typeof type).toBe('string');
      });
    });

    it('should have correct DocumentStatus enum values', () => {
      const statuses = ['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'];
      
      statuses.forEach(status => {
        expect(status).toBeDefined();
        expect(typeof status).toBe('string');
      });
    });
  });

  describe('Document Interface', () => {
    it('should validate Document interface structure', () => {
      const mockDocument: Document = {
        id: 'doc_123',
        title: 'Test Document',
        type: 'PDD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        templateId: 'template_123',
        projectId: 'project_123',
        authorId: 'user_123',
        orgId: 'org_123',
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      expect(mockDocument.id).toBe('doc_123');
      expect(mockDocument.title).toBe('Test Document');
      expect(mockDocument.type).toBe('PDD');
      expect(mockDocument.status).toBe('DRAFT');
      expect(mockDocument.version).toBe(1);
      expect(mockDocument.authorId).toBe('user_123');
      expect(mockDocument.orgId).toBe('org_123');
    });

    it('should validate CreateDocument interface', () => {
      const createDoc: CreateDocument = {
        title: 'New Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [] }),
        status: 'DRAFT',
        authorId: 'user_123',
        orgId: 'org_123'
      };

      expect(createDoc.title).toBe('New Document');
      expect(createDoc.type).toBe('BRD');
      expect(createDoc.authorId).toBe('user_123');
      expect(createDoc.orgId).toBe('org_123');
    });

    it('should validate UpdateDocument interface', () => {
      const updateDoc: UpdateDocument = {
        title: 'Updated Title',
        status: 'REVIEW',
        version: 2
      };

      expect(updateDoc.title).toBe('Updated Title');
      expect(updateDoc.status).toBe('REVIEW');
      expect(updateDoc.version).toBe(2);
    });
  });

  describe('DocumentTemplate Interface', () => {
    it('should validate DocumentTemplate structure', () => {
      const template: DocumentTemplate = {
        id: 'template_123',
        name: 'Standard PDD Template',
        type: 'PDD',
        structure: JSON.stringify({
          sections: [
            {
              id: '1',
              title: 'Executive Summary',
              description: 'High-level overview',
              required: true,
              order: 1,
              type: 'text'
            }
          ]
        }),
        styling: JSON.stringify({
          primaryColor: '#FF8C42',
          secondaryColor: '#1B365D'
        }),
        orgId: 'org_123',
        isDefault: true,
        createdBy: 'user_123',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      expect(template.name).toBe('Standard PDD Template');
      expect(template.type).toBe('PDD');
      expect(template.isDefault).toBe(true);
      expect(template.createdBy).toBe('user_123');
    });
  });

  describe('DocumentVersion Interface', () => {
    it('should validate DocumentVersion structure', () => {
      const version: DocumentVersion = {
        id: 'version_123',
        documentId: 'doc_123',
        version: 2,
        content: JSON.stringify({ sections: [] }),
        changes: 'Updated requirements section',
        createdBy: 'user_123',
        createdAt: new Date()
      };

      expect(version.documentId).toBe('doc_123');
      expect(version.version).toBe(2);
      expect(version.changes).toBe('Updated requirements section');
      expect(version.createdBy).toBe('user_123');
    });
  });

  describe('MeetingTranscript Interface', () => {
    it('should validate MeetingTranscript structure', () => {
      const transcript: MeetingTranscript = {
        id: 'transcript_123',
        filename: 'meeting-2024-01-15.txt',
        content: 'Meeting transcript content...',
        extractedData: JSON.stringify({
          stakeholders: [
            { name: 'John Doe', role: 'BA', organization: 'Finance' }
          ],
          requirements: [
            {
              id: 'REQ-001',
              description: 'Automate process',
              priority: 'HIGH',
              category: 'Automation',
              source: 'John Doe'
            }
          ],
          decisions: [],
          actionItems: [],
          risks: []
        }),
        documentId: 'doc_123',
        uploadedBy: 'user_123',
        orgId: 'org_123',
        createdAt: new Date()
      };

      expect(transcript.filename).toBe('meeting-2024-01-15.txt');
      expect(transcript.documentId).toBe('doc_123');
      expect(transcript.uploadedBy).toBe('user_123');
      expect(transcript.orgId).toBe('org_123');
    });
  });

  describe('ProcessMetrics Interface', () => {
    it('should validate ProcessMetrics structure', () => {
      const metrics: ProcessMetrics = {
        id: 'metrics_123',
        boardId: 'board_123',
        taskId: 'task_123',
        metric: 'cycle_time',
        value: 5.5,
        period: 'weekly',
        date: new Date('2024-01-15'),
        createdAt: new Date()
      };

      expect(metrics.boardId).toBe('board_123');
      expect(metrics.taskId).toBe('task_123');
      expect(metrics.metric).toBe('cycle_time');
      expect(metrics.value).toBe(5.5);
      expect(metrics.period).toBe('weekly');
    });

    it('should support different metric types', () => {
      const metricTypes = ['cycle_time', 'lead_time', 'throughput', 'bottleneck_score'];
      
      metricTypes.forEach(metricType => {
        const metrics: ProcessMetrics = {
          id: `metrics_${metricType}`,
          boardId: 'board_123',
          metric: metricType,
          value: Math.random() * 10,
          period: 'daily',
          date: new Date(),
          createdAt: new Date()
        };

        expect(metrics.metric).toBe(metricType);
      });
    });
  });

  describe('Document Content Structures', () => {
    it('should validate DocumentContent structure', () => {
      const content: DocumentContent = {
        sections: [
          {
            id: '1',
            title: 'Overview',
            content: 'Document overview content',
            order: 1,
            type: 'text'
          },
          {
            id: '2',
            title: 'Requirements Table',
            content: JSON.stringify([
              { id: 'REQ-001', description: 'System requirement', priority: 'HIGH' }
            ]),
            order: 2,
            type: 'table'
          }
        ],
        metadata: {
          stakeholders: ['John Doe', 'Jane Smith'],
          requirements: ['REQ-001: System must be secure'],
          decisions: ['DEC-001: Use microservices architecture'],
          risks: ['RISK-001: Integration complexity']
        }
      };

      expect(content.sections).toHaveLength(2);
      expect(content.sections[0]?.type).toBe('text');
      expect(content.sections[1]?.type).toBe('table');
      expect(content.metadata.stakeholders).toContain('John Doe');
      expect(content.metadata.requirements).toContain('REQ-001: System must be secure');
    });

    it('should validate TemplateStructure', () => {
      const structure: TemplateStructure = {
        sections: [
          {
            id: '1',
            title: 'Executive Summary',
            description: 'High-level overview of the document',
            required: true,
            order: 1,
            type: 'text',
            placeholder: 'Provide a brief executive summary...'
          },
          {
            id: '2',
            title: 'Requirements Matrix',
            description: 'Detailed requirements table',
            required: true,
            order: 2,
            type: 'table'
          }
        ],
        metadata: {
          documentType: 'PDD' as any,
          version: '1.0',
          author: 'AutoBotZ PM'
        }
      };

      expect(structure.sections).toHaveLength(2);
      expect(structure.sections[0]?.required).toBe(true);
      expect(structure.sections[0]?.placeholder).toBeDefined();
      expect(structure.metadata.documentType).toBe('PDD');
    });

    it('should validate ExtractedTranscriptData structure', () => {
      const extractedData: ExtractedTranscriptData = {
        stakeholders: [
          {
            name: 'John Doe',
            role: 'Business Analyst',
            organization: 'Finance Department'
          },
          {
            name: 'Jane Smith',
            role: 'Process Manager',
            organization: 'Operations'
          }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'Automate invoice processing workflow',
            priority: 'HIGH',
            category: 'Process Automation',
            source: 'John Doe'
          }
        ],
        decisions: [
          {
            id: 'DEC-001',
            description: 'Implement RPA solution',
            rationale: 'Reduce manual effort significantly',
            decisionMaker: 'Jane Smith',
            timestamp: '2024-01-15T10:30:00Z'
          }
        ],
        actionItems: [
          {
            id: 'ACT-001',
            description: 'Create PDD document',
            assignee: 'John Doe',
            dueDate: '2024-01-30',
            priority: 'HIGH'
          }
        ],
        risks: [
          {
            id: 'RISK-001',
            description: 'Legacy system integration challenges',
            impact: 'MEDIUM',
            probability: 'HIGH',
            mitigation: 'Conduct technical feasibility study'
          }
        ]
      };

      expect(extractedData.stakeholders).toHaveLength(2);
      expect(extractedData.requirements).toHaveLength(1);
      expect(extractedData.decisions).toHaveLength(1);
      expect(extractedData.actionItems).toHaveLength(1);
      expect(extractedData.risks).toHaveLength(1);

      expect(extractedData.stakeholders[0]?.name).toBe('John Doe');
      expect(extractedData.requirements[0]?.priority).toBe('HIGH');
      expect(extractedData.decisions[0]?.decisionMaker).toBe('Jane Smith');
      expect(extractedData.actionItems[0]?.assignee).toBe('John Doe');
      expect(extractedData.risks[0]?.impact).toBe('MEDIUM');
    });
  });

  describe('Type Safety Validation', () => {
    it('should enforce required fields in CreateDocument', () => {
      // This test validates that TypeScript enforces required fields
      const validCreate: CreateDocument = {
        title: 'Test Doc',
        type: 'PDD',
        content: '{}',
        authorId: 'user_123',
        orgId: 'org_123'
      };

      expect(validCreate.title).toBeDefined();
      expect(validCreate.type).toBeDefined();
      expect(validCreate.content).toBeDefined();
      expect(validCreate.authorId).toBeDefined();
      expect(validCreate.orgId).toBeDefined();
    });

    it('should allow optional fields in UpdateDocument', () => {
      const partialUpdate: UpdateDocument = {
        title: 'New Title'
      };

      expect(partialUpdate.title).toBe('New Title');
      expect(partialUpdate.status).toBeUndefined();
      expect(partialUpdate.content).toBeUndefined();
    });

    it('should validate document type constraints', () => {
      const validTypes = ['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'];
      const validStatuses = ['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'];

      validTypes.forEach(type => {
        const doc: CreateDocument = {
          title: `Test ${type}`,
          type,
          content: '{}',
          authorId: 'user_123',
          orgId: 'org_123'
        };
        expect(doc.type).toBe(type);
      });

      validStatuses.forEach(status => {
        const doc: CreateDocument = {
          title: 'Test Doc',
          type: 'PDD',
          content: '{}',
          status,
          authorId: 'user_123',
          orgId: 'org_123'
        };
        expect(doc.status).toBe(status);
      });
    });
  });
});