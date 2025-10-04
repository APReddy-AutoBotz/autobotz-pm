import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../service.js';
import { DocumentExportService } from '../export-service.js';

describe('Document Generation Simple Tests', () => {
  let prisma: PrismaClient;
  let documentService: DocumentService;
  let exportService: DocumentExportService;
  let orgId: string;
  let userId: string;

  beforeAll(async () => {
    prisma = new PrismaClient();
    documentService = new DocumentService(prisma);
    exportService = new DocumentExportService(prisma);

    // Create test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Test Org' }
    });
    orgId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hash',
        name: 'Test User',
        orgId
      }
    });
    userId = user.id;
  });

  afterAll(async () => {
    // Clean up
    await prisma.documentVersion.deleteMany({});
    await prisma.document.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.$disconnect();
  });

  describe('DocumentService', () => {
    it('should create document with proper organization scoping', async () => {
      const documentData = {
        title: 'Test Document',
        type: 'BRD' as const,
        content: JSON.stringify({
          sections: [
            { id: '1', title: 'Overview', body: 'Test overview content' }
          ]
        }),
        status: 'DRAFT' as const
      };

      const document = await documentService.createDocument(
        documentData,
        userId,
        orgId
      );

      expect(document).toBeDefined();
      expect(document.title).toBe(documentData.title);
      expect(document.type).toBe(documentData.type);
      expect(document.orgId).toBe(orgId);
      expect(document.authorId).toBe(userId);
      expect(document.version).toBe(1);
    });

    it('should get document with organization scoping', async () => {
      // Create document
      const document = await documentService.createDocument(
        {
          title: 'Get Test Document',
          type: 'PRD',
          content: '{}',
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      // Get document
      const retrieved = await documentService.getDocument(document.id, orgId);

      expect(retrieved).toBeDefined();
      expect(retrieved.id).toBe(document.id);
      expect(retrieved.title).toBe('Get Test Document');
    });

    it('should create document version with audit trail', async () => {
      // Create initial document
      const document = await documentService.createDocument(
        {
          title: 'Version Test Document',
          type: 'BRD',
          content: JSON.stringify({ sections: [] }),
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      // Create version
      const version = await documentService.createVersion(
        document.id,
        { changes: 'Added new section' },
        userId,
        orgId
      );

      expect(version).toBeDefined();
      expect(version.version).toBe(2);
      expect(version.changes).toBe('Added new section');

      // Verify audit log was created
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          action: 'DOCUMENT_VERSION_CREATED',
          entityId: document.id
        }
      });

      expect(auditLogs.length).toBe(1);
    });

    it('should extract tasks from document sections', async () => {
      // Create project with board and lists
      const project = await prisma.project.create({
        data: { name: 'Test Project', orgId }
      });

      const board = await prisma.board.create({
        data: { name: 'Test Board', projectId: project.id }
      });

      const list = await prisma.list.create({
        data: { name: 'Todo', position: 1, boardId: board.id }
      });

      // Create document with actionable content
      const document = await documentService.createDocument(
        {
          title: 'Task Extraction Test',
          type: 'BRD',
          content: JSON.stringify({
            sections: [
              {
                id: 'next-steps',
                title: 'Next Steps',
                body: '- Implement authentication\n- Create dashboard\n- Set up reporting'
              },
              {
                id: 'requirements',
                title: 'Requirements',
                body: 'The system SHALL support user login\nUsers MUST be able to view data'
              }
            ]
          }),
          status: 'DRAFT',
          projectId: project.id
        },
        userId,
        orgId
      );

      // Extract tasks
      const result = await documentService.extractAndCreateTasks(
        document.id,
        project.id,
        [],
        orgId,
        userId
      );

      expect(result.success).toBe(true);
      expect(result.totalTasks).toBeGreaterThan(0);
      expect(result.createdTasks.length).toBe(result.totalTasks);

      // Verify tasks were created in database
      const tasks = await prisma.task.findMany({
        where: { listId: list.id }
      });

      expect(tasks.length).toBe(result.totalTasks);
    });
  });

  describe('DocumentExportService', () => {
    it('should export document to PDF format', async () => {
      // Create test document
      const document = await documentService.createDocument(
        {
          title: 'Export Test Document',
          type: 'BRD',
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Overview', body: 'Test content for export' }
            ]
          }),
          status: 'APPROVED'
        },
        userId,
        orgId
      );

      // Export document
      const result = await exportService.exportDocument(
        document.id,
        'pdf',
        {
          includeMetadata: true,
          includeBranding: false
        },
        orgId
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe(document.id);
      expect(result.filePath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
      expect(result.exportedAt).toBeDefined();
    });

    it('should export document to DOCX format', async () => {
      const document = await documentService.createDocument(
        {
          title: 'DOCX Export Test',
          type: 'PRD',
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Product Vision', body: 'Vision content' },
              { id: '2', title: 'Features', body: 'Feature list' }
            ]
          }),
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      const result = await exportService.exportDocument(
        document.id,
        'docx',
        {
          includeMetadata: true,
          includeBranding: true
        },
        orgId
      );

      expect(result.success).toBe(true);
      expect(result.filePath).toContain('.docx');
    });

    it('should handle batch export', async () => {
      // Create multiple documents
      const documents = await Promise.all([
        documentService.createDocument({
          title: 'Batch Doc 1',
          type: 'BRD',
          content: JSON.stringify({ sections: [] }),
          status: 'DRAFT'
        }, userId, orgId),
        documentService.createDocument({
          title: 'Batch Doc 2',
          type: 'PRD',
          content: JSON.stringify({ sections: [] }),
          status: 'DRAFT'
        }, userId, orgId)
      ]);

      const results = await exportService.batchExport(
        documents.map(d => d.id),
        'pdf',
        {
          includeMetadata: true,
          includeBranding: false,
          createArchive: true
        },
        orgId
      );

      expect(results.length).toBeGreaterThanOrEqual(2);
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should handle export errors gracefully', async () => {
      // Try to export non-existent document
      const result = await exportService.exportDocument(
        'non-existent-id',
        'pdf',
        { includeMetadata: true, includeBranding: false },
        orgId
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Task Extraction Logic', () => {
    it('should extract tasks from various section types', async () => {
      const sections = [
        {
          id: 'next-steps',
          title: 'Next Steps',
          body: '- Implement user authentication\n- Create dashboard\n- Set up reporting'
        },
        {
          id: 'requirements',
          title: 'Functional Requirements',
          body: 'REQ-001: The system SHALL support OAuth 2.0\nREQ-002: Users MUST be able to view analytics'
        },
        {
          id: 'acceptance',
          title: 'Acceptance Criteria',
          body: '- User can log in with Google\n- Dashboard loads within 2 seconds'
        },
        {
          id: 'implementation',
          title: 'Implementation Details',
          body: 'Implement database schema\nDevelop API endpoints\nCreate frontend components'
        }
      ];

      // Use reflection to access private method for testing
      const extractMethod = (documentService as any).extractTasksFromSections.bind(documentService);
      const extractedTasks = extractMethod(sections);

      expect(extractedTasks.length).toBeGreaterThan(0);
      
      // Verify different types of tasks were extracted
      const taskTitles = extractedTasks.map((t: any) => t.title.toLowerCase());
      expect(taskTitles.some((title: string) => title.includes('authentication'))).toBe(true);
      expect(taskTitles.some((title: string) => title.includes('dashboard'))).toBe(true);
    });

    it('should determine task priorities correctly', async () => {
      const testCases = [
        { text: 'CRITICAL: Fix security vulnerability', expectedPriority: 'high' },
        { text: 'HIGH: Implement user authentication', expectedPriority: 'high' },
        { text: 'MEDIUM: Create dashboard', expectedPriority: 'medium' },
        { text: 'LOW: Update documentation', expectedPriority: 'low' },
        { text: 'Regular task without priority', expectedPriority: 'medium' }
      ];

      // Use reflection to access private method
      const priorityMethod = (documentService as any).determinePriority.bind(documentService);

      testCases.forEach(testCase => {
        const priority = priorityMethod(testCase.text);
        expect(priority).toBe(testCase.expectedPriority);
      });
    });

    it('should deduplicate similar tasks', async () => {
      const sections = [
        {
          id: 'section1',
          title: 'Next Steps',
          body: '- Implement user authentication\n- Create user login system'
        },
        {
          id: 'section2',
          title: 'Requirements',
          body: 'The system SHALL implement user authentication\nUsers MUST be able to authenticate'
        }
      ];

      const extractMethod = (documentService as any).extractTasksFromSections.bind(documentService);
      const extractedTasks = extractMethod(sections);

      // Should have fewer tasks than total items due to deduplication
      const authTasks = extractedTasks.filter((t: any) => 
        t.title.toLowerCase().includes('authentication') || 
        t.title.toLowerCase().includes('login')
      );

      // Should deduplicate similar authentication tasks
      expect(authTasks.length).toBeLessThan(4); // Less than the 4 similar items in sections
    });
  });
});