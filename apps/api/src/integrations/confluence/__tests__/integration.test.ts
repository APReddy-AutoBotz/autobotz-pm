/**
 * Confluence Integration Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ConfluenceIntegrationService } from '../service';
import { ConfluenceClient } from '../client';
import { ConfluenceConverter } from '../converter';
import type { ConfluenceConfig } from '../types';

// Mock Prisma
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    document: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  })),
}));

// Mock fetch
global.fetch = vi.fn();

describe('Confluence Integration', () => {
  let prisma: PrismaClient;
  let config: ConfluenceConfig;

  beforeEach(() => {
    prisma = new PrismaClient();
    config = {
      baseUrl: 'https://test.atlassian.net',
      username: 'test@example.com',
      apiToken: 'test-token',
    };
    vi.clearAllMocks();
  });

  describe('ConfluenceClient', () => {
    it('should create client with basic auth', () => {
      const client = new ConfluenceClient(config);
      expect(client).toBeDefined();
    });

    it('should create client with OAuth', () => {
      const oauthConfig = {
        baseUrl: 'https://test.atlassian.net',
        accessToken: 'oauth-token',
      };
      const client = new ConfluenceClient(oauthConfig);
      expect(client).toBeDefined();
    });

    it('should throw error without credentials', () => {
      expect(() => {
        new ConfluenceClient({ baseUrl: 'https://test.atlassian.net' });
      }).toThrow('Confluence authentication credentials required');
    });

    it('should get space by key', async () => {
      const mockSpace = {
        id: 'space-123',
        key: 'DOCS',
        name: 'Documentation',
        type: 'global',
        status: 'current',
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [mockSpace] }),
      });

      const client = new ConfluenceClient(config);
      const space = await client.getSpace('DOCS');

      expect(space).toEqual(mockSpace);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/wiki/api/v2/spaces?keys=DOCS'),
        expect.any(Object)
      );
    });

    it('should create page', async () => {
      const mockPage = {
        id: 'page-123',
        type: 'page',
        status: 'current',
        title: 'Test Page',
        version: { number: 1 },
        body: {
          storage: {
            value: '<p>Test content</p>',
            representation: 'storage',
          },
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockPage,
      });

      const client = new ConfluenceClient(config);
      const page = await client.createPage({
        spaceId: 'space-123',
        title: 'Test Page',
        body: {
          storage: {
            value: '<p>Test content</p>',
            representation: 'storage',
          },
        },
      });

      expect(page).toEqual(mockPage);
    });

    it('should update page', async () => {
      const mockPage = {
        id: 'page-123',
        type: 'page',
        status: 'current',
        title: 'Updated Page',
        version: { number: 2 },
        body: {
          storage: {
            value: '<p>Updated content</p>',
            representation: 'storage',
          },
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockPage,
      });

      const client = new ConfluenceClient(config);
      const page = await client.updatePage({
        id: 'page-123',
        title: 'Updated Page',
        body: {
          storage: {
            value: '<p>Updated content</p>',
            representation: 'storage',
          },
        },
        version: { number: 2 },
      });

      expect(page.version.number).toBe(2);
    });
  });

  describe('ConfluenceConverter', () => {
    let converter: ConfluenceConverter;

    beforeEach(() => {
      converter = new ConfluenceConverter();
    });

    it('should convert document to Confluence format', () => {
      const document = {
        id: 'doc-123',
        title: 'Test Document',
        type: 'BRD',
        content: {
          sections: [
            {
              id: 'section-1',
              title: 'Introduction',
              content: 'This is the introduction.',
              order: 0,
            },
          ],
        },
        metadata: {
          author: 'John Doe',
          version: '1.0',
        },
      };

      const confluenceHtml = converter.convertToConfluenceFormat(document);

      expect(confluenceHtml).toContain('<h2>Introduction</h2>');
      expect(confluenceHtml).toContain('This is the introduction.');
      expect(confluenceHtml).toContain('Document Type');
      expect(confluenceHtml).toContain('BRD');
    });

    it('should convert markdown to Confluence storage format', () => {
      const document = {
        id: 'doc-123',
        title: 'Test',
        type: 'PRD',
        content: {
          sections: [
            {
              id: 'section-1',
              title: 'Features',
              content: '**Bold text** and *italic text*\n\n- Item 1\n- Item 2',
              order: 0,
            },
          ],
        },
      };

      const confluenceHtml = converter.convertToConfluenceFormat(document);

      expect(confluenceHtml).toContain('<strong>Bold text</strong>');
      expect(confluenceHtml).toContain('<em>italic text</em>');
      expect(confluenceHtml).toContain('<li>Item 1</li>');
    });

    it('should create info panel with metadata', () => {
      const document = {
        id: 'doc-123',
        title: 'Test',
        type: 'PDD',
        content: { sections: [] },
        metadata: {
          author: 'Jane Smith',
          version: '2.0',
          created: new Date('2024-01-01'),
        },
      };

      const confluenceHtml = converter.convertToConfluenceFormat(document);

      expect(confluenceHtml).toContain('ac:structured-macro ac:name="info"');
      expect(confluenceHtml).toContain('Jane Smith');
      expect(confluenceHtml).toContain('2.0');
    });

    it('should create source linkback', () => {
      const document = {
        id: 'doc-123',
        title: 'Test',
        type: 'SDD',
        content: { sections: [] },
      };

      const confluenceHtml = converter.convertToConfluenceFormat(document);

      expect(confluenceHtml).toContain('View source document');
      expect(confluenceHtml).toContain('/documents/doc-123');
    });

    it('should get page hierarchy for document types', () => {
      const brdHierarchy = converter.getPageHierarchy('BRD');
      expect(brdHierarchy.parentTitle).toBe('Business Requirements');
      expect(brdHierarchy.spaceKey).toBe('DOCS');

      const prdHierarchy = converter.getPageHierarchy('PRD');
      expect(prdHierarchy.parentTitle).toBe('Product Requirements');

      const unknownHierarchy = converter.getPageHierarchy('UNKNOWN');
      expect(unknownHierarchy.spaceKey).toBe('DOCS');
      expect(unknownHierarchy.parentTitle).toBeUndefined();
    });
  });

  describe('ConfluenceIntegrationService', () => {
    it('should export document to Confluence', async () => {
      const mockDocument = {
        id: 'doc-123',
        title: 'Test Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [] }),
        orgId: 'org-123',
        author: { name: 'John Doe' },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockSpace = {
        id: 'space-123',
        key: 'DOCS',
        name: 'Documentation',
        type: 'global',
        status: 'current',
      };

      const mockPage = {
        id: 'page-123',
        type: 'page',
        status: 'current',
        title: 'Test Document',
        version: { number: 1 },
        body: {
          storage: {
            value: '<p>Test</p>',
            representation: 'storage',
          },
        },
        _links: {
          webui: '/wiki/spaces/DOCS/pages/page-123',
        },
      };

      (prisma.document.findFirst as any).mockResolvedValue(mockDocument);
      (prisma.document.update as any).mockResolvedValue({});

      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ results: [mockSpace] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ results: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockPage,
        });

      const service = new ConfluenceIntegrationService(prisma, config);
      const result = await service.exportToConfluence(
        'doc-123',
        { spaceKey: 'DOCS' },
        'org-123'
      );

      expect(result.success).toBe(true);
      expect(result.pageId).toBe('page-123');
      expect(result.pageUrl).toContain('page-123');
    });

    it('should handle export errors gracefully', async () => {
      (prisma.document.findFirst as any).mockResolvedValue(null);

      const service = new ConfluenceIntegrationService(prisma, config);
      const result = await service.exportToConfluence(
        'doc-123',
        { spaceKey: 'DOCS' },
        'org-123'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should import page from Confluence', async () => {
      const mockPage = {
        id: 'page-123',
        type: 'page',
        status: 'current',
        title: 'Imported Page',
        version: { number: 1 },
        body: {
          storage: {
            value: '<h2>Section 1</h2><p>Content</p>',
            representation: 'storage',
          },
        },
      };

      const mockDocument = {
        id: 'doc-456',
        title: 'Imported Page',
        type: 'IMPORTED',
        content: '{}',
        orgId: 'org-123',
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockPage,
      });

      (prisma.document.create as any).mockResolvedValue(mockDocument);
      (prisma.document.update as any).mockResolvedValue({});

      const service = new ConfluenceIntegrationService(prisma, config);
      const result = await service.importFromConfluence(
        'page-123',
        'project-123',
        'org-123'
      );

      expect(result.success).toBe(true);
      expect(result.documentId).toBe('doc-456');
    });

    it('should detect sync conflicts', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const mockDocument = {
        id: 'doc-123',
        title: 'Test',
        type: 'BRD',
        content: '{}',
        orgId: 'org-123',
        updatedAt: now,
        version: 2,
        metadata: {
          confluenceSync: {
            documentId: 'doc-123',
            confluencePageId: 'page-123',
            lastSyncedAt: yesterday,
            syncDirection: 'bidirectional',
            status: 'synced',
          },
        },
      };

      const mockPage = {
        id: 'page-123',
        type: 'page',
        status: 'current',
        title: 'Test',
        version: { number: 3 },
        body: {
          storage: {
            value: '<p>Updated</p>',
            representation: 'storage',
          },
        },
      };

      (prisma.document.findFirst as any).mockResolvedValue(mockDocument);
      (prisma.document.findUnique as any).mockResolvedValue(mockDocument);
      (prisma.document.update as any).mockResolvedValue({});

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockPage,
      });

      const service = new ConfluenceIntegrationService(prisma, config);
      const result = await service.syncDocument('doc-123', 'org-123');

      expect(result.success).toBe(false);
      expect(result.conflicts).toBeDefined();
      expect(result.conflicts?.length).toBeGreaterThan(0);
    });
  });
});
