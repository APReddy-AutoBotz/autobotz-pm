import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DocumentExportService } from '../export-service.js';

describe('Document Export Service Tests', () => {
  let prisma: PrismaClient;
  let exportService: DocumentExportService;
  let orgId: string;
  let userId: string;

  beforeAll(async () => {
    prisma = new PrismaClient();
    exportService = new DocumentExportService(prisma);

    // Create test data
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
    await prisma.document.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.$disconnect();
  });

  it('should export document to PDF format', async () => {
    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Export Document',
        type: 'BRD',
        content: JSON.stringify({
          sections: [
            { id: '1', title: 'Overview', body: 'Test content' }
          ]
        }),
        status: 'DRAFT',
        authorId: userId,
        orgId
      }
    });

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
  });

  it('should handle non-existent document', async () => {
    const result = await exportService.exportDocument(
      'non-existent-id',
      'pdf',
      { includeMetadata: true, includeBranding: false },
      orgId
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('should export to DOCX format', async () => {
    const document = await prisma.document.create({
      data: {
        title: 'DOCX Test Document',
        type: 'PRD',
        content: JSON.stringify({
          sections: [
            { id: '1', title: 'Product Vision', body: 'Vision content' }
          ]
        }),
        status: 'DRAFT',
        authorId: userId,
        orgId
      }
    });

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
});