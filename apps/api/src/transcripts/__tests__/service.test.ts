import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TranscriptService } from '../service';

// Mock Prisma Client
const mockPrisma = {
  meetingTranscript: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  document: {
    findFirst: vi.fn(),
  },
} as unknown as PrismaClient;

describe('TranscriptService', () => {
  let service: TranscriptService;

  beforeEach(() => {
    service = new TranscriptService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('uploadTranscript', () => {
    it('should upload and analyze transcript content', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        filename: 'meeting-2024-01-15.txt',
        content: `
          John: We need to automate the invoice processing workflow.
          Jane: What are the current pain points?
          John: Manual data entry takes 2 hours per invoice. This is critical.
          Jane: We decided to implement RPA for this process.
          Mike: I will create the technical specification by next week.
          Sarah: There's a risk of integration issues with the legacy system.
        `,
        extractedData: JSON.stringify({
          stakeholders: [
            { name: 'John', role: 'Participant' },
            { name: 'Jane', role: 'Participant' },
            { name: 'Mike', role: 'Participant' },
            { name: 'Sarah', role: 'Participant' }
          ],
          requirements: [
            {
              id: 'REQ-001',
              description: 'We need to automate the invoice processing workflow.',
              priority: 'MEDIUM',
              category: 'Process Automation',
              source: 'John'
            }
          ],
          decisions: [
            {
              id: 'DEC-001',
              description: 'We decided to implement RPA for this process.',
              rationale: 'Discussed in meeting',
              decisionMaker: 'Jane',
              timestamp: expect.any(String)
            }
          ],
          actionItems: [
            {
              id: 'ACT-001',
              description: 'I will create the technical specification by next week.',
              assignee: 'Mike',
              priority: 'MEDIUM'
            }
          ],
          risks: [
            {
              id: 'RISK-001',
              description: 'There\'s a risk of integration issues with the legacy system.',
              impact: 'MEDIUM',
              probability: 'MEDIUM'
            }
          ]
        }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: {
          id: 'user_123',
          name: 'Test User',
          email: 'test@example.com'
        },
        document: null
      };

      mockPrisma.meetingTranscript.create.mockResolvedValue(mockTranscript);

      const result = await service.uploadTranscript(
        {
          filename: 'meeting-2024-01-15.txt',
          content: mockTranscript.content,
        },
        'user_123',
        'org_123'
      );

      expect(mockPrisma.meetingTranscript.create).toHaveBeenCalledWith({
        data: {
          filename: 'meeting-2024-01-15.txt',
          content: mockTranscript.content,
          extractedData: expect.any(String),
          documentId: null,
          uploadedBy: 'user_123',
          orgId: 'org_123',
        },
        include: {
          uploader: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          document: {
            select: {
              id: true,
              title: true,
              type: true,
            },
          },
        },
      });

      expect(result.id).toBe('transcript_123');
      expect(result.filename).toBe('meeting-2024-01-15.txt');
      expect(result.extractedData).toBeDefined();
      expect(result.extractedData.stakeholders).toHaveLength(4);
      expect(result.extractedData.requirements).toHaveLength(1);
      expect(result.extractedData.decisions).toHaveLength(1);
      expect(result.extractedData.actionItems).toHaveLength(1);
      expect(result.extractedData.risks).toHaveLength(1);
    });

    it('should extract stakeholders from speaker patterns', async () => {
      const content = `
        John Doe (Business Analyst): We need to automate this process.
        Jane Smith: I agree with John's assessment.
        Mike Johnson (Technical Lead): Let me review the technical requirements.
      `;

      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content,
        extractedData: JSON.stringify({
          stakeholders: [
            { name: 'John Doe', role: 'Business Analyst' },
            { name: 'Jane Smith', role: 'Participant' },
            { name: 'Mike Johnson', role: 'Technical Lead' }
          ],
          requirements: [],
          decisions: [],
          actionItems: [],
          risks: []
        }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.create.mockResolvedValue(mockTranscript);

      const result = await service.uploadTranscript(
        { filename: 'test.txt', content },
        'user_123',
        'org_123'
      );

      const stakeholders = result.extractedData.stakeholders;
      expect(stakeholders).toHaveLength(3);
      expect(stakeholders.find(s => s.name === 'John Doe')?.role).toBe('Business Analyst');
      expect(stakeholders.find(s => s.name === 'Jane Smith')?.role).toBe('Participant');
      expect(stakeholders.find(s => s.name === 'Mike Johnson')?.role).toBe('Technical Lead');
    });

    it('should categorize requirements correctly', async () => {
      const content = `
        John: We need to automate the invoice processing workflow.
        Jane: The system must integrate with our existing ERP.
        Mike: We require enhanced security for user access.
        Sarah: We should add reporting capabilities to the dashboard.
      `;

      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content,
        extractedData: JSON.stringify({
          stakeholders: [],
          requirements: [
            {
              id: 'REQ-001',
              description: 'We need to automate the invoice processing workflow.',
              priority: 'MEDIUM',
              category: 'Process Automation',
              source: 'John'
            },
            {
              id: 'REQ-002',
              description: 'The system must integrate with our existing ERP.',
              priority: 'MEDIUM',
              category: 'System Integration',
              source: 'Jane'
            },
            {
              id: 'REQ-003',
              description: 'We require enhanced security for user access.',
              priority: 'MEDIUM',
              category: 'Security',
              source: 'Mike'
            },
            {
              id: 'REQ-004',
              description: 'We should add reporting capabilities to the dashboard.',
              priority: 'MEDIUM',
              category: 'Reporting',
              source: 'Sarah'
            }
          ],
          decisions: [],
          actionItems: [],
          risks: []
        }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.create.mockResolvedValue(mockTranscript);

      const result = await service.uploadTranscript(
        { filename: 'test.txt', content },
        'user_123',
        'org_123'
      );

      const requirements = result.extractedData.requirements;
      expect(requirements).toHaveLength(4);
      expect(requirements.find(r => r.description.includes('automate'))?.category).toBe('Process Automation');
      expect(requirements.find(r => r.description.includes('integrate'))?.category).toBe('System Integration');
      expect(requirements.find(r => r.description.includes('security'))?.category).toBe('Security');
      expect(requirements.find(r => r.description.includes('reporting'))?.category).toBe('Reporting');
    });

    it('should determine priority levels correctly', async () => {
      const content = `
        John: This is critical - we need to fix the security vulnerability immediately.
        Jane: We should add this feature, but it's nice to have for later.
        Mike: This requirement is urgent and high priority.
        Sarah: This is optional and can be done in the future.
      `;

      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content,
        extractedData: JSON.stringify({
          stakeholders: [],
          requirements: [
            {
              id: 'REQ-001',
              description: 'This is critical - we need to fix the security vulnerability immediately.',
              priority: 'HIGH',
              category: 'Security',
              source: 'John'
            },
            {
              id: 'REQ-002',
              description: 'We should add this feature, but it\'s nice to have for later.',
              priority: 'LOW',
              category: 'General',
              source: 'Jane'
            },
            {
              id: 'REQ-003',
              description: 'This requirement is urgent and high priority.',
              priority: 'HIGH',
              category: 'General',
              source: 'Mike'
            },
            {
              id: 'REQ-004',
              description: 'This is optional and can be done in the future.',
              priority: 'LOW',
              category: 'General',
              source: 'Sarah'
            }
          ],
          decisions: [],
          actionItems: [],
          risks: []
        }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.create.mockResolvedValue(mockTranscript);

      const result = await service.uploadTranscript(
        { filename: 'test.txt', content },
        'user_123',
        'org_123'
      );

      const requirements = result.extractedData.requirements;
      expect(requirements).toHaveLength(4);
      expect(requirements.find(r => r.description.includes('critical'))?.priority).toBe('HIGH');
      expect(requirements.find(r => r.description.includes('nice to have'))?.priority).toBe('LOW');
      expect(requirements.find(r => r.description.includes('urgent'))?.priority).toBe('HIGH');
      expect(requirements.find(r => r.description.includes('optional'))?.priority).toBe('LOW');
    });
  });

  describe('getTranscript', () => {
    it('should retrieve transcript with organization scoping', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content: 'Meeting content',
        extractedData: JSON.stringify({ stakeholders: [], requirements: [] }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);

      const result = await service.getTranscript('transcript_123', 'org_123');

      expect(mockPrisma.meetingTranscript.findFirst).toHaveBeenCalledWith({
        where: { id: 'transcript_123', orgId: 'org_123' },
        include: {
          uploader: {
            select: { id: true, name: true, email: true }
          },
          document: {
            select: { id: true, title: true, type: true, status: true }
          }
        }
      });

      expect(result.id).toBe('transcript_123');
      expect(result.extractedData).toEqual({ stakeholders: [], requirements: [] });
    });

    it('should throw error if transcript not found', async () => {
      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(null);

      await expect(
        service.getTranscript('nonexistent', 'org_123')
      ).rejects.toThrow('Transcript not found');
    });
  });

  describe('listTranscripts', () => {
    it('should list transcripts with pagination', async () => {
      const mockTranscripts = [
        {
          id: 'transcript_1',
          filename: 'meeting1.txt',
          content: 'Content 1',
          extractedData: JSON.stringify({ stakeholders: [] }),
          uploadedBy: 'user_123',
          orgId: 'org_123',
          createdAt: new Date(),
          uploader: { id: 'user_123', name: 'User 1', email: 'user1@example.com' },
          document: null
        },
        {
          id: 'transcript_2',
          filename: 'meeting2.txt',
          content: 'Content 2',
          extractedData: JSON.stringify({ stakeholders: [] }),
          uploadedBy: 'user_456',
          orgId: 'org_123',
          createdAt: new Date(),
          uploader: { id: 'user_456', name: 'User 2', email: 'user2@example.com' },
          document: null
        }
      ];

      mockPrisma.meetingTranscript.findMany.mockResolvedValue(mockTranscripts);
      mockPrisma.meetingTranscript.count.mockResolvedValue(2);

      const result = await service.listTranscripts(
        { page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' },
        'org_123'
      );

      expect(result.data).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pages).toBe(1);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('should filter transcripts by search term', async () => {
      mockPrisma.meetingTranscript.findMany.mockResolvedValue([]);
      mockPrisma.meetingTranscript.count.mockResolvedValue(0);

      await service.listTranscripts(
        { page: 1, limit: 20, search: 'invoice', sortBy: 'createdAt', sortOrder: 'desc' },
        'org_123'
      );

      expect(mockPrisma.meetingTranscript.findMany).toHaveBeenCalledWith({
        where: {
          orgId: 'org_123',
          OR: [
            { filename: { contains: 'invoice', mode: 'insensitive' } },
            { content: { contains: 'invoice', mode: 'insensitive' } }
          ]
        },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
        include: expect.any(Object)
      });
    });
  });

  describe('updateTranscript', () => {
    it('should update transcript successfully', async () => {
      const mockUpdatedTranscript = {
        id: 'transcript_123',
        filename: 'updated-meeting.txt',
        content: 'Updated content',
        extractedData: JSON.stringify({ stakeholders: [] }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockUpdatedTranscript);

      const result = await service.updateTranscript(
        'transcript_123',
        { filename: 'updated-meeting.txt', content: 'Updated content' },
        'org_123'
      );

      expect(mockPrisma.meetingTranscript.updateMany).toHaveBeenCalledWith({
        where: { id: 'transcript_123', orgId: 'org_123' },
        data: { filename: 'updated-meeting.txt', content: 'Updated content' }
      });

      expect(result.filename).toBe('updated-meeting.txt');
    });

    it('should throw error if transcript not found for update', async () => {
      mockPrisma.meetingTranscript.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateTranscript('nonexistent', { filename: 'new.txt' }, 'org_123')
      ).rejects.toThrow('Transcript not found or access denied');
    });
  });

  describe('deleteTranscript', () => {
    it('should delete transcript successfully', async () => {
      mockPrisma.meetingTranscript.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteTranscript('transcript_123', 'org_123');

      expect(mockPrisma.meetingTranscript.deleteMany).toHaveBeenCalledWith({
        where: { id: 'transcript_123', orgId: 'org_123' }
      });

      expect(result.success).toBe(true);
    });

    it('should throw error if transcript not found for deletion', async () => {
      mockPrisma.meetingTranscript.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.deleteTranscript('nonexistent', 'org_123')
      ).rejects.toThrow('Transcript not found or access denied');
    });
  });

  describe('linkToDocument', () => {
    it('should link transcript to document successfully', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        orgId: 'org_123'
      };

      const mockDocument = {
        id: 'doc_123',
        orgId: 'org_123'
      };

      const mockLinkedTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content: 'Content',
        extractedData: JSON.stringify({ stakeholders: [] }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: 'doc_123',
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: { id: 'doc_123', title: 'Test Document', type: 'PDD', status: 'DRAFT' }
      };

      mockPrisma.meetingTranscript.findFirst
        .mockResolvedValueOnce(mockTranscript)
        .mockResolvedValueOnce(mockLinkedTranscript);
      mockPrisma.document.findFirst.mockResolvedValue(mockDocument);
      mockPrisma.meetingTranscript.update.mockResolvedValue(mockLinkedTranscript);

      const result = await service.linkToDocument('transcript_123', 'doc_123', 'org_123');

      expect(mockPrisma.meetingTranscript.update).toHaveBeenCalledWith({
        where: { id: 'transcript_123' },
        data: { documentId: 'doc_123' }
      });

      expect(result.documentId).toBe('doc_123');
      expect(result.document?.id).toBe('doc_123');
    });

    it('should throw error if transcript not found for linking', async () => {
      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(null);

      await expect(
        service.linkToDocument('nonexistent', 'doc_123', 'org_123')
      ).rejects.toThrow('Transcript not found');
    });

    it('should throw error if document not found for linking', async () => {
      mockPrisma.meetingTranscript.findFirst.mockResolvedValue({ id: 'transcript_123', orgId: 'org_123' });
      mockPrisma.document.findFirst.mockResolvedValue(null);

      await expect(
        service.linkToDocument('transcript_123', 'nonexistent', 'org_123')
      ).rejects.toThrow('Document not found');
    });
  });

  describe('reanalyzeWithAI', () => {
    it('should return existing analysis when AI is disabled', async () => {
      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content: 'Content',
        extractedData: JSON.stringify({ stakeholders: [] }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);

      const result = await service.reanalyzeWithAI('transcript_123', 'org_123');

      expect(result.id).toBe('transcript_123');
      expect(result.extractedData).toEqual({ stakeholders: [] });
    });

    it('should log AI analysis when enabled', async () => {
      const originalEnv = process.env.ENABLE_AI;
      process.env.ENABLE_AI = '1';

      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const mockTranscript = {
        id: 'transcript_123',
        filename: 'test.txt',
        content: 'Content',
        extractedData: JSON.stringify({ stakeholders: [] }),
        uploadedBy: 'user_123',
        orgId: 'org_123',
        documentId: null,
        createdAt: new Date(),
        uploader: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        document: null
      };

      mockPrisma.meetingTranscript.findFirst.mockResolvedValue(mockTranscript);

      await service.reanalyzeWithAI('transcript_123', 'org_123');

      expect(consoleSpy).toHaveBeenCalledWith('AI analysis would be performed here');

      consoleSpy.mockRestore();
      process.env.ENABLE_AI = originalEnv;
    });
  });
});
