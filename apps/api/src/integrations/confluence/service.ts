/**
 * Confluence Integration Service
 * High-level service for Confluence operations
 */

import { PrismaClient } from '@prisma/client';
import { ConfluenceClient } from './client';
import { ConfluenceConverter } from './converter';
import type {
  ConfluenceConfig,
  ConfluenceExportOptions,
  ConfluenceExportResult,
  ConfluenceSyncStatus,
} from './types';
import { DocumentExportService } from '../../documents/export-service';

export class ConfluenceIntegrationService {
  private client: ConfluenceClient;
  private converter: ConfluenceConverter;
  private exportService: DocumentExportService;

  constructor(
    private prisma: PrismaClient,
    config: ConfluenceConfig
  ) {
    this.client = new ConfluenceClient(config);
    this.converter = new ConfluenceConverter();
    this.exportService = new DocumentExportService(prisma);
  }

  /**
   * Export document to Confluence
   */
  async exportToConfluence(
    documentId: string,
    options: ConfluenceExportOptions,
    orgId: string
  ): Promise<ConfluenceExportResult> {
    try {
      // Get document from database
      const document = await this.prisma.document.findFirst({
        where: { id: documentId, orgId },
        include: {
          author: { select: { name: true } },
        },
      });

      if (!document) {
        throw new Error('Document not found or access denied');
      }

      // Get space
      const space = await this.client.getSpace(options.spaceKey);

      // Determine parent page if organization by type is enabled
      let parentPageId: string | undefined = options.parentPageId;
      if (options.organizationByType) {
        const hierarchy = this.converter.getPageHierarchy(document.type);
        if (hierarchy.parentTitle) {
          const parentPage = await this.client.getPageByTitle(
            space.id,
            hierarchy.parentTitle
          );
          if (parentPage) {
            parentPageId = parentPage.id;
          }
        }
      }

      // Convert document to Confluence format
      const confluenceContent = this.converter.convertToConfluenceFormat({
        id: document.id,
        title: document.title,
        type: document.type,
        content: document.content,
        metadata: {
          author: document.author?.name,
          created: document.createdAt,
          updated: document.updatedAt,
          version: document.version?.toString(),
        },
      });

      // Check if page already exists
      const existingPage = await this.client.getPageByTitle(space.id, document.title);

      let page;
      if (existingPage) {
        // Update existing page
        page = await this.client.updatePage({
          id: existingPage.id,
          title: document.title,
          body: {
            storage: {
              value: confluenceContent,
              representation: 'storage',
            },
          },
          version: {
            number: existingPage.version.number + 1,
            message: `Updated from AutoBotZ PM (Document ID: ${documentId})`,
          },
        });
      } else {
        // Create new page
        page = await this.client.createPage({
          spaceId: space.id,
          title: document.title,
          parentId: parentPageId,
          body: {
            storage: {
              value: confluenceContent,
              representation: 'storage',
            },
          },
          status: 'current',
        });
      }

      // Handle attachments if requested
      const attachments = [];
      if (options.includeAttachments) {
        // Export as PDF
        const pdfResult = await this.exportService.exportDocument(
          documentId,
          'pdf',
          { includeBranding: true, includeMetadata: true },
          orgId
        );

        if (pdfResult.success && pdfResult.filePath) {
          const fs = await import('fs');
          const pdfContent = fs.readFileSync(pdfResult.filePath);
          const pdfAttachment = await this.client.uploadAttachment(
            page.id,
            `${document.title}.pdf`,
            pdfContent,
            'application/pdf'
          );
          attachments.push(pdfAttachment);
        }

        // Export as DOCX
        const docxResult = await this.exportService.exportDocument(
          documentId,
          'docx',
          { includeBranding: true, includeMetadata: true },
          orgId
        );

        if (docxResult.success && docxResult.filePath) {
          const fs = await import('fs');
          const docxContent = fs.readFileSync(docxResult.filePath);
          const docxAttachment = await this.client.uploadAttachment(
            page.id,
            `${document.title}.docx`,
            docxContent,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          );
          attachments.push(docxAttachment);
        }
      }

      // Create backlinks if requested
      const backlinks = [];
      if (options.createBacklinks) {
        const sourceUrl = `${process.env.APP_BASE_URL || 'http://localhost:3000'}/documents/${documentId}`;
        backlinks.push(sourceUrl);
      }

      // Store sync status
      await this.storeSyncStatus({
        documentId,
        confluencePageId: page.id,
        lastSyncedAt: new Date(),
        syncDirection: 'to_confluence',
        status: 'synced',
      });

      const pageUrl = page._links?.webui 
        ? `${this.client['baseUrl']}${page._links.webui}`
        : `${this.client['baseUrl']}/wiki/spaces/${options.spaceKey}/pages/${page.id}`;

      return {
        success: true,
        pageId: page.id,
        pageUrl,
        attachments,
        backlinks,
      };
    } catch (error) {
      console.error('Confluence export error:', error);
      return {
        success: false,
        pageId: '',
        pageUrl: '',
        attachments: [],
        backlinks: [],
        error: error instanceof Error ? error.message : 'Export failed',
      };
    }
  }

  /**
   * Import page from Confluence
   */
  async importFromConfluence(
    pageId: string,
    projectId: string,
    orgId: string
  ): Promise<{ success: boolean; documentId?: string; error?: string }> {
    try {
      // Get page from Confluence
      const page = await this.client.getPage(pageId);

      // Convert from Confluence format
      const content = this.converter.convertFromConfluenceFormat(
        page.body.storage.value
      );

      // Create document in database
      const document = await this.prisma.document.create({
        data: {
          title: page.title,
          type: 'IMPORTED',
          content: JSON.stringify(content),
          status: 'DRAFT',
          version: page.version.number,
          orgId,
          projectId,
          authorId: orgId, // Use org as author for imported docs
        },
      });

      // Store sync status
      await this.storeSyncStatus({
        documentId: document.id,
        confluencePageId: pageId,
        lastSyncedAt: new Date(),
        syncDirection: 'from_confluence',
        status: 'synced',
      });

      return {
        success: true,
        documentId: document.id,
      };
    } catch (error) {
      console.error('Confluence import error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Import failed',
      };
    }
  }

  /**
   * Sync document with Confluence (bidirectional)
   */
  async syncDocument(
    documentId: string,
    orgId: string
  ): Promise<{ success: boolean; conflicts?: any[]; error?: string }> {
    try {
      // Get sync status
      const syncStatus = await this.getSyncStatus(documentId);
      if (!syncStatus) {
        throw new Error('Document not linked to Confluence');
      }

      // Get local document
      const document = await this.prisma.document.findFirst({
        where: { id: documentId, orgId },
      });

      if (!document) {
        throw new Error('Document not found');
      }

      // Get Confluence page
      const page = await this.client.getPage(syncStatus.confluencePageId);

      // Check for conflicts
      const conflicts = [];
      if (
        document.updatedAt > syncStatus.lastSyncedAt &&
        new Date(page.version.number) > syncStatus.lastSyncedAt
      ) {
        conflicts.push({
          type: 'concurrent_modification',
          documentVersion: document.version,
          confluenceVersion: page.version.number,
          message: 'Both document and Confluence page were modified since last sync',
        });
      }

      if (conflicts.length > 0) {
        // Update sync status with conflict
        await this.storeSyncStatus({
          ...syncStatus,
          status: 'conflict',
          conflictDetails: {
            documentVersion: document.version || 1,
            confluenceVersion: page.version.number,
            conflictType: 'content',
          },
        });

        return {
          success: false,
          conflicts,
        };
      }

      // Determine sync direction based on timestamps
      if (document.updatedAt > syncStatus.lastSyncedAt) {
        // Push to Confluence
        const confluenceContent = this.converter.convertToConfluenceFormat({
          id: document.id,
          title: document.title,
          type: document.type,
          content: document.content,
        });

        await this.client.updatePage({
          id: page.id,
          title: document.title,
          body: {
            storage: {
              value: confluenceContent,
              representation: 'storage',
            },
          },
          version: {
            number: page.version.number + 1,
            message: 'Synced from AutoBotZ PM',
          },
        });
      } else {
        // Pull from Confluence
        const content = this.converter.convertFromConfluenceFormat(
          page.body.storage.value
        );

        await this.prisma.document.update({
          where: { id: documentId },
          data: {
            content: JSON.stringify(content),
            version: { increment: 1 },
          },
        });
      }

      // Update sync status
      await this.storeSyncStatus({
        ...syncStatus,
        lastSyncedAt: new Date(),
        status: 'synced',
      });

      return { success: true };
    } catch (error) {
      console.error('Confluence sync error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      };
    }
  }

  /**
   * Store sync status in database
   * Note: In production, this should use a dedicated sync_status table
   * For now, we store it in the watermark field as a temporary solution
   */
  private async storeSyncStatus(status: ConfluenceSyncStatus): Promise<void> {
    const syncData = `CONFLUENCE_SYNC:${JSON.stringify(status)}`;
    await this.prisma.document.update({
      where: { id: status.documentId },
      data: {
        watermark: syncData,
      },
    });
  }

  /**
   * Get sync status for document
   */
  private async getSyncStatus(documentId: string): Promise<ConfluenceSyncStatus | null> {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: { watermark: true },
    });

    if (!document?.watermark || !document.watermark.startsWith('CONFLUENCE_SYNC:')) {
      return null;
    }

    try {
      const jsonStr = document.watermark.replace('CONFLUENCE_SYNC:', '');
      return JSON.parse(jsonStr);
    } catch {
      return null;
    }
  }

  /**
   * Unlink document from Confluence
   */
  async unlinkDocument(documentId: string): Promise<void> {
    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        watermark: null,
      },
    });
  }

  /**
   * Get all synced documents
   */
  async getSyncedDocuments(orgId: string): Promise<ConfluenceSyncStatus[]> {
    const documents = await this.prisma.document.findMany({
      where: { 
        orgId,
        watermark: {
          startsWith: 'CONFLUENCE_SYNC:',
        },
      },
      select: { id: true, watermark: true },
    });

    return documents
      .map(doc => {
        if (!doc.watermark) return null;
        try {
          const jsonStr = doc.watermark.replace('CONFLUENCE_SYNC:', '');
          return JSON.parse(jsonStr);
        } catch {
          return null;
        }
      })
      .filter((status): status is ConfluenceSyncStatus => status !== null);
  }
}
