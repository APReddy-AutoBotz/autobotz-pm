/**
 * Confluence Integration Routes
 * API endpoints for Confluence operations
 */

import { Router, type Request, type Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { ConfluenceIntegrationService } from './service';
import type { ConfluenceConfig, ConfluenceExportOptions } from './types';
import { authenticate } from '../../auth/middleware';

const router = Router();
const prisma = new PrismaClient();

/**
 * Get Confluence configuration for organization
 */
function getConfluenceConfig(req: Request): ConfluenceConfig {
  // In production, this would fetch from organization settings
  // For now, use environment variables
  return {
    baseUrl: process.env.CONFLUENCE_BASE_URL || 'https://your-domain.atlassian.net',
    username: process.env.CONFLUENCE_USERNAME,
    apiToken: process.env.CONFLUENCE_API_TOKEN,
    accessToken: process.env.CONFLUENCE_ACCESS_TOKEN,
  };
}

/**
 * Export document to Confluence
 * POST /api/integrations/confluence/export
 */
router.post('/export', authenticate, async (req: Request, res: Response) => {
  try {
    const { documentId, spaceKey, parentPageId, includeAttachments, createBacklinks, organizationByType } = req.body;
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    if (!documentId || !spaceKey) {
      return res.status(400).json({ error: 'documentId and spaceKey are required' });
    }

    const config = getConfluenceConfig(req);
    const service = new ConfluenceIntegrationService(prisma, config);

    const options: ConfluenceExportOptions = {
      spaceKey,
      parentPageId,
      includeAttachments: includeAttachments !== false,
      createBacklinks: createBacklinks !== false,
      organizationByType: organizationByType !== false,
    };

    const result = await service.exportToConfluence(documentId, options, orgId);

    if (result.success) {
      res.json({
        success: true,
        pageId: result.pageId,
        pageUrl: result.pageUrl,
        attachments: result.attachments,
        backlinks: result.backlinks,
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('Confluence export error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Export failed',
    });
  }
});

/**
 * Import page from Confluence
 * POST /api/integrations/confluence/import
 */
router.post('/import', authenticate, async (req: Request, res: Response) => {
  try {
    const { pageId, projectId } = req.body;
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    if (!pageId || !projectId) {
      return res.status(400).json({ error: 'pageId and projectId are required' });
    }

    const config = getConfluenceConfig(req);
    const service = new ConfluenceIntegrationService(prisma, config);

    const result = await service.importFromConfluence(pageId, projectId, orgId);

    if (result.success) {
      res.json({
        success: true,
        documentId: result.documentId,
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('Confluence import error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Import failed',
    });
  }
});

/**
 * Sync document with Confluence
 * POST /api/integrations/confluence/sync/:documentId
 */
router.post('/sync/:documentId', authenticate, async (req: Request, res: Response) => {
  try {
    const { documentId } = req.params;
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const config = getConfluenceConfig(req);
    const service = new ConfluenceIntegrationService(prisma, config);

    const result = await service.syncDocument(documentId, orgId);

    if (result.success) {
      res.json({
        success: true,
        message: 'Document synced successfully',
      });
    } else if (result.conflicts) {
      res.status(409).json({
        success: false,
        conflicts: result.conflicts,
        message: 'Sync conflicts detected',
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('Confluence sync error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Sync failed',
    });
  }
});

/**
 * Unlink document from Confluence
 * DELETE /api/integrations/confluence/link/:documentId
 */
router.delete('/link/:documentId', authenticate, async (req: Request, res: Response) => {
  try {
    const { documentId } = req.params;
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const config = getConfluenceConfig(req);
    const service = new ConfluenceIntegrationService(prisma, config);

    await service.unlinkDocument(documentId);

    res.json({
      success: true,
      message: 'Document unlinked from Confluence',
    });
  } catch (error) {
    console.error('Confluence unlink error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unlink failed',
    });
  }
});

/**
 * Get all synced documents
 * GET /api/integrations/confluence/synced
 */
router.get('/synced', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = req.user?.orgId;

    if (!orgId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const config = getConfluenceConfig(req);
    const service = new ConfluenceIntegrationService(prisma, config);

    const syncedDocuments = await service.getSyncedDocuments(orgId);

    res.json({
      success: true,
      documents: syncedDocuments,
    });
  } catch (error) {
    console.error('Get synced documents error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to get synced documents',
    });
  }
});

/**
 * Test Confluence connection
 * GET /api/integrations/confluence/test
 */
router.get('/test', authenticate, async (req: Request, res: Response) => {
  try {
    const config = getConfluenceConfig(req);
    const { ConfluenceClient } = await import('./client');
    const client = new ConfluenceClient(config);

    // Try to get a space to test connection
    const spaceKey = req.query.spaceKey as string || 'DOCS';
    const space = await client.getSpace(spaceKey);

    res.json({
      success: true,
      message: 'Confluence connection successful',
      space: {
        id: space.id,
        key: space.key,
        name: space.name,
      },
    });
  } catch (error) {
    console.error('Confluence connection test error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Connection test failed',
    });
  }
});

export default router;
