import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../../index.js';
import { DocumentService } from '../service.js';
import { DocumentExportService } from '../export-service.js';
import { AIService } from '../../ai/service.js';
import { FLAGS } from '../../config/flags.js';

describe('Document Generation API Integration Tests', () => {
  let app: any;
  let prisma: PrismaClient;
  let documentService: DocumentService;
  let exportService: DocumentExportService;
  let authToken: string;
  let orgId: string;
  let userId: string;
  let projectId: string;
  let templateId: string;

  beforeAll(async () => {
    prisma = new PrismaClient();
    app = createApp();
    documentService = new DocumentService(prisma);
    exportService = new DocumentExportService(prisma);

    // Clean up any existing test data
    await prisma.documentVersion.deleteMany({});
    await prisma.document.deleteMany({});
    await prisma.documentTemplate.deleteMany({});
    await prisma.task.deleteMany({});
    await prisma.list.deleteMany({});
    await prisma.board.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.organization.deleteMany({});
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.documentVersion.deleteMany({});
    await prisma.document.deleteMany({});
    await prisma.documentTemplate.deleteMany({});
    await prisma.task.deleteMany({});
    await prisma.list.deleteMany({});
    await prisma.board.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      }
    });
    orgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed_password',
        name: 'Test User',
        role: 'ADMIN',
        orgId,
      }
    });
    userId = user.id;

    // Create test project with board and lists
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        description: 'Test project for document generation',
        orgId,
      }
    });
    projectId = project.id;

    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        type: 'KANBAN',
        projectId,
      }
    });

    await prisma.list.createMany({
      data: [
        { name: 'Backlog', position: 1, boardId: board.id },
        { name: 'Todo', position: 2, boardId: board.id },
        { name: 'In Progress', position: 3, boardId: board.id },
        { name: 'Done', position: 4, boardId: board.id },
      ]
    });

    // Create test template
    const template = await prisma.documentTemplate.create({
      data: {
        name: 'Test BRD Template',
        type: 'BRD',
        structure: JSON.stringify({
          sections: [
            {
              id: 'overview',
              title: 'Overview',
              required: true,
              placeholder: 'Document overview',
              order: 1
            },
            {
              id: 'requirements',
              title: 'Requirements',
              required: true,
              placeholder: 'Functional requirements',
              order: 2
            }
          ]
        }),
        styling: JSON.stringify({
          colors: { primary: '#2563eb', secondary: '#64748b', accent: '#f59e0b' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: { companyName: 'Test Company' }
        }),
        orgId,
        createdBy: userId,
      }
    });
    templateId = template.id;

    // Mock auth token (in real tests, you'd generate a proper JWT)
    authToken = 'mock-jwt-token';
  });

  describe('POST /api/ai/documents/generate', () => {
    it('should generate document with AI integration and save to database', async () => {
      // Skip if AI is not enabled
      if (!FLAGS.ENABLE_AI) {
        console.log('Skipping AI test - AI not enabled');
        return;
      }

      const requestData = {
        title: 'Test Generated Document',
        type: 'BRD',
        notes: `
          Meeting Notes:
          - Implement user authentication system
          - Create dashboard for analytics
          - Set up automated reporting
          - Integrate with third-party APIs
          
          Requirements:
          - The system SHALL support OAuth 2.0 authentication
          - Users MUST be able to view real-time analytics
          - Reports SHOULD be generated automatically daily
          
          Next Steps:
          - Design database schema
          - Create API endpoints
          - Implement frontend components
        `,
        templateId,
        projectId,
        generateTasks: true,
        hints: ['Focus on security requirements', 'Include performance considerations']
      };

      const response = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send(requestData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.document).toBeDefined();
      expect(response.body.data.document.title).toBe(requestData.title);
      expect(response.body.data.document.type).toBe(requestData.type);
      expect(response.body.data.document.orgId).toBe(orgId);
      expect(response.body.data.document.authorId).toBe(userId);

      // Verify AI result is included
      expect(response.body.data.aiResult).toBeDefined();
      expect(response.body.data.aiResult.data).toBeDefined();

      // Verify tasks were created if requested
      if (requestData.generateTasks) {
        expect(response.body.data.createdTasks).toBeDefined();
      }

      // Verify document was saved to database
      const savedDocument = await prisma.document.findUnique({
        where: { id: response.body.data.document.id }
      });
      expect(savedDocument).toBeDefined();
      expect(savedDocument!.title).toBe(requestData.title);
    });

    it('should handle validation errors', async () => {
      const invalidData = {
        title: '', // Invalid: empty title
        type: 'INVALID_TYPE', // Invalid: not in enum
        notes: '' // Invalid: empty notes
      };

      const response = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toBeDefined();
    });

    it('should handle missing authentication', async () => {
      const requestData = {
        title: 'Test Document',
        type: 'BRD',
        notes: 'Test notes'
      };

      await request(app)
        .post('/api/ai/documents/generate')
        .send(requestData)
        .expect(401);
    });
  });

  describe('GET /api/documents/:id', () => {
    it('should get document with organization scoping', async () => {
      // Create test document
      const document = await documentService.createDocument(
        {
          title: 'Test Document',
          type: 'BRD',
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Overview', body: 'Test overview' }
            ]
          }),
          status: 'DRAFT',
          templateId,
          projectId
        },
        userId,
        orgId
      );

      const response = await request(app)
        .get(`/api/documents/${document.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(document.id);
      expect(response.body.data.title).toBe('Test Document');
      expect(response.body.data.orgId).toBe(orgId);
    });

    it('should return 404 for document from different organization', async () => {
      // Create another organization and document
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Organization' }
      });

      const otherUser = await prisma.user.create({
        data: {
          email: 'other@example.com',
          passwordHash: 'hashed_password',
          name: 'Other User',
          orgId: otherOrg.id,
        }
      });

      const otherDocument = await prisma.document.create({
        data: {
          title: 'Other Document',
          type: 'BRD',
          content: '{}',
          authorId: otherUser.id,
          orgId: otherOrg.id,
        }
      });

      await request(app)
        .get(`/api/documents/${otherDocument.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('POST /api/documents/:id/export', () => {
    it('should export document to PDF format', async () => {
      // Create test document
      const document = await documentService.createDocument(
        {
          title: 'Export Test Document',
          type: 'BRD',
          content: JSON.stringify({
            sections: [
              { 
                id: '1', 
                title: 'Overview', 
                body: 'This is a test document for export functionality.' 
              },
              { 
                id: '2', 
                title: 'Requirements', 
                body: 'The system SHALL export documents in multiple formats.' 
              }
            ]
          }),
          status: 'APPROVED',
          templateId
        },
        userId,
        orgId
      );

      const exportRequest = {
        format: 'pdf',
        includeMetadata: true,
        includeBranding: true,
        includeVersionHistory: false
      };

      const response = await request(app)
        .post(`/api/documents/${document.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(exportRequest)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.result.success).toBe(true);
      expect(response.body.result.documentId).toBe(document.id);
      expect(response.body.result.filePath).toBeDefined();
      expect(response.body.result.fileSize).toBeGreaterThan(0);
      expect(response.body.result.exportedAt).toBeDefined();
    });

    it('should export document to DOCX format', async () => {
      // Create test document
      const document = await documentService.createDocument(
        {
          title: 'DOCX Export Test',
          type: 'PRD',
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Product Vision', body: 'Test product vision' },
              { id: '2', title: 'Features', body: 'Feature list here' }
            ]
          }),
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      const exportRequest = {
        format: 'docx',
        includeMetadata: true,
        includeBranding: false
      };

      const response = await request(app)
        .post(`/api/documents/${document.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(exportRequest)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.result.success).toBe(true);
      expect(response.body.result.filePath).toContain('.docx');
    });

    it('should handle export validation errors', async () => {
      const document = await documentService.createDocument(
        {
          title: 'Test Document',
          type: 'BRD',
          content: '{}',
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      const invalidExportRequest = {
        format: 'invalid_format', // Invalid format
        includeMetadata: 'not_boolean' // Invalid type
      };

      await request(app)
        .post(`/api/documents/${document.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidExportRequest)
        .expect(400);
    });
  });

  describe('Document-to-Task Extraction', () => {
    it('should extract and create tasks from document sections', async () => {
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
                body: `
                  - Implement user authentication system
                  - Create dashboard for analytics
                  - Set up automated reporting
                  - Integrate with third-party APIs
                `
              },
              {
                id: 'requirements',
                title: 'Functional Requirements',
                body: `
                  REQ-001: The system SHALL support OAuth 2.0 authentication
                  REQ-002: Users MUST be able to view real-time analytics
                  REQ-003: Reports SHOULD be generated automatically daily
                `
              },
              {
                id: 'acceptance',
                title: 'Acceptance Criteria',
                body: `
                  - User can log in with Google OAuth
                  - Dashboard loads within 2 seconds
                  - Reports are sent via email daily at 9 AM
                `
              }
            ]
          }),
          status: 'APPROVED',
          projectId
        },
        userId,
        orgId
      );

      const response = await request(app)
        .post(`/api/documents/${document.id}/tasks/extract`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.createdTasks).toBeDefined();
      expect(response.body.totalTasks).toBeGreaterThan(0);
      expect(response.body.targetList).toBeDefined();
      expect(response.body.targetBoard).toBeDefined();

      // Verify tasks were actually created in the database
      const createdTasks = await prisma.task.findMany({
        where: {
          list: {
            board: {
              projectId
            }
          }
        }
      });

      expect(createdTasks.length).toBe(response.body.totalTasks);

      // Verify tasks are linked to the document
      const documentWithTasks = await prisma.document.findUnique({
        where: { id: document.id },
        include: { tasks: true }
      });

      expect(documentWithTasks!.tasks.length).toBe(response.body.totalTasks);
    });

    it('should handle extraction from specific sections only', async () => {
      const document = await documentService.createDocument(
        {
          title: 'Selective Extraction Test',
          type: 'PRD',
          content: JSON.stringify({
            sections: [
              {
                id: 'section-1',
                title: 'Next Steps',
                body: '- Task from section 1\n- Another task from section 1'
              },
              {
                id: 'section-2',
                title: 'Implementation',
                body: '- Task from section 2\n- Another task from section 2'
              },
              {
                id: 'section-3',
                title: 'Other Content',
                body: 'This section should not generate tasks'
              }
            ]
          }),
          projectId
        },
        userId,
        orgId
      );

      // Extract tasks only from section-1
      const response = await request(app)
        .post(`/api/documents/${document.id}/tasks/extract`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          projectId,
          sectionIds: ['section-1']
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.totalTasks).toBe(2); // Only tasks from section-1
    });
  });

  describe('Document Versioning with Audit Trail', () => {
    it('should create document version with proper audit logging', async () => {
      // Create initial document
      const document = await documentService.createDocument(
        {
          title: 'Versioning Test Document',
          type: 'BRD',
          content: JSON.stringify({
            sections: [{ id: '1', title: 'Initial Content', body: 'Original content' }]
          }),
          status: 'DRAFT'
        },
        userId,
        orgId
      );

      // Create new version
      const versionData = {
        changes: 'Updated content and added new section'
      };

      const response = await request(app)
        .post(`/api/documents/${document.id}/versions`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(versionData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.version).toBe(2);
      expect(response.body.data.changes).toBe(versionData.changes);

      // Verify audit log was created
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          action: 'DOCUMENT_VERSION_CREATED',
          entityId: document.id,
          orgId
        }
      });

      expect(auditLogs.length).toBe(1);
      expect(auditLogs[0].userId).toBe(userId);

      const changes = JSON.parse(auditLogs[0].changes!);
      expect(changes.previousVersion).toBe(1);
      expect(changes.newVersion).toBe(2);
      expect(changes.changes).toBe(versionData.changes);
    });
  });

  describe('Batch Export', () => {
    it('should export multiple documents in batch', async () => {
      // Create multiple test documents
      const documents = await Promise.all([
        documentService.createDocument({
          title: 'Batch Export Doc 1',
          type: 'BRD',
          content: JSON.stringify({ sections: [{ id: '1', title: 'Content 1', body: 'Body 1' }] }),
          status: 'APPROVED'
        }, userId, orgId),
        documentService.createDocument({
          title: 'Batch Export Doc 2',
          type: 'PRD',
          content: JSON.stringify({ sections: [{ id: '1', title: 'Content 2', body: 'Body 2' }] }),
          status: 'APPROVED'
        }, userId, orgId)
      ]);

      const batchRequest = {
        documentIds: documents.map(d => d.id),
        format: 'pdf',
        includeMetadata: true,
        includeBranding: true,
        createArchive: true
      };

      const response = await request(app)
        .post('/api/documents/batch-export')
        .set('Authorization', `Bearer ${authToken}`)
        .send(batchRequest)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.results).toBeDefined();
      expect(response.body.results.length).toBeGreaterThanOrEqual(2); // At least 2 documents + possible archive

      // Verify all documents were processed
      const successfulExports = response.body.results.filter((r: any) => r.success);
      expect(successfulExports.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Error Handling', () => {
    it('should handle document not found errors', async () => {
      const nonExistentId = 'clxxxxxxxxxxxxxxxxxxxxxxxx';

      await request(app)
        .get(`/api/documents/${nonExistentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });

    it('should handle export errors gracefully', async () => {
      const document = await documentService.createDocument({
        title: 'Error Test Document',
        type: 'BRD',
        content: '{}',
        status: 'DRAFT'
      }, userId, orgId);

      // Mock export service to throw error
      const originalExport = exportService.exportDocument;
      exportService.exportDocument = async () => {
        throw new Error('Export failed');
      };

      const response = await request(app)
        .post(`/api/documents/${document.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ format: 'pdf' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();

      // Restore original method
      exportService.exportDocument = originalExport;
    });
  });
});