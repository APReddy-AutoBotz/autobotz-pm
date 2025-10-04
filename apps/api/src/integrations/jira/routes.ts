/**
 * Jira Integration Routes
 * API endpoints for Jira integration functionality
 */

import { Router } from 'express';
import { JiraIntegrationService } from './service';
import type { JiraConfig, JiraExportOptions } from './types';

const router = Router();

/**
 * POST /api/integrations/jira/export
 * Export document to Jira
 */
router.post('/export', async (req, res) => {
  try {
    const {
      config,
      document,
      requirements,
      acceptanceCriteria,
      options,
    }: {
      config: JiraConfig;
      document: any;
      requirements: any[];
      acceptanceCriteria: Record<string, any[]>;
      options: JiraExportOptions;
    } = req.body;

    // Validate required fields
    if (!config || !document || !requirements || !options) {
      return res.status(400).json({
        error: 'Missing required fields: config, document, requirements, options',
      });
    }

    if (!config.baseUrl || (!config.apiToken && !config.accessToken)) {
      return res.status(400).json({
        error: 'Invalid Jira configuration: baseUrl and authentication required',
      });
    }

    if (!options.projectKey) {
      return res.status(400).json({
        error: 'Project key is required in export options',
      });
    }

    // Convert acceptanceCriteria object to Map
    const criteriaMap = new Map(Object.entries(acceptanceCriteria));

    // Create service and export
    const service = new JiraIntegrationService(config);
    const result = await service.exportDocument(
      document,
      requirements,
      criteriaMap,
      options
    );

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Export failed',
      });
    }

    res.json(result);
  } catch (error) {
    console.error('Jira export error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/bulk-export
 * Bulk export requirements to Jira with progress tracking
 */
router.post('/bulk-export', async (req, res) => {
  try {
    const {
      config,
      requirements,
      acceptanceCriteria,
      options,
    }: {
      config: JiraConfig;
      requirements: any[];
      acceptanceCriteria: Record<string, any[]>;
      options: JiraExportOptions;
    } = req.body;

    if (!config || !requirements || !options) {
      return res.status(400).json({
        error: 'Missing required fields',
      });
    }

    const criteriaMap = new Map(Object.entries(acceptanceCriteria));
    const service = new JiraIntegrationService(config);

    const issueLinks = await service.bulkExportRequirements(
      requirements,
      criteriaMap,
      options
    );

    res.json({
      success: true,
      issueLinks,
      totalCreated: issueLinks.length,
    });
  } catch (error) {
    console.error('Jira bulk export error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/sync
 * Sync status from Jira back to document
 */
router.post('/sync', async (req, res) => {
  try {
    const {
      config,
      documentId,
      issueKeys,
    }: {
      config: JiraConfig;
      documentId: string;
      issueKeys: string[];
    } = req.body;

    if (!config || !documentId || !issueKeys) {
      return res.status(400).json({
        error: 'Missing required fields: config, documentId, issueKeys',
      });
    }

    const service = new JiraIntegrationService(config);
    const syncStatus = await service.syncFromJira(documentId, issueKeys);

    res.json(syncStatus);
  } catch (error) {
    console.error('Jira sync error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/find-linked
 * Find issues linked to a document
 */
router.post('/find-linked', async (req, res) => {
  try {
    const {
      config,
      documentId,
      projectKey,
    }: {
      config: JiraConfig;
      documentId: string;
      projectKey: string;
    } = req.body;

    if (!config || !documentId || !projectKey) {
      return res.status(400).json({
        error: 'Missing required fields: config, documentId, projectKey',
      });
    }

    const service = new JiraIntegrationService(config);
    const issueKeys = await service.findLinkedIssues(documentId, projectKey);

    res.json({
      documentId,
      issueKeys,
      count: issueKeys.length,
    });
  } catch (error) {
    console.error('Jira find linked error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/update-issue
 * Update Jira issue with new requirement data
 */
router.post('/update-issue', async (req, res) => {
  try {
    const {
      config,
      issueKey,
      requirement,
      acceptanceCriteria,
      documentUrl,
    }: {
      config: JiraConfig;
      issueKey: string;
      requirement: any;
      acceptanceCriteria: any[];
      documentUrl?: string;
    } = req.body;

    if (!config || !issueKey || !requirement) {
      return res.status(400).json({
        error: 'Missing required fields: config, issueKey, requirement',
      });
    }

    const service = new JiraIntegrationService(config);
    await service.updateIssueFromRequirement(
      issueKey,
      requirement,
      acceptanceCriteria || [],
      documentUrl
    );

    res.json({
      success: true,
      issueKey,
      message: 'Issue updated successfully',
    });
  } catch (error) {
    console.error('Jira update issue error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/add-traceability
 * Add traceability comment to issue
 */
router.post('/add-traceability', async (req, res) => {
  try {
    const {
      config,
      issueKey,
      requirementId,
      sources,
    }: {
      config: JiraConfig;
      issueKey: string;
      requirementId: string;
      sources: string[];
    } = req.body;

    if (!config || !issueKey || !requirementId || !sources) {
      return res.status(400).json({
        error: 'Missing required fields: config, issueKey, requirementId, sources',
      });
    }

    const service = new JiraIntegrationService(config);
    await service.addTraceabilityComment(issueKey, requirementId, sources);

    res.json({
      success: true,
      issueKey,
      message: 'Traceability comment added successfully',
    });
  } catch (error) {
    console.error('Jira add traceability error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/get-mappings
 * Get requirement to issue type mappings
 */
router.post('/get-mappings', async (req, res) => {
  try {
    const {
      config,
      requirements,
      options,
    }: {
      config: JiraConfig;
      requirements: any[];
      options: JiraExportOptions;
    } = req.body;

    if (!config || !requirements || !options) {
      return res.status(400).json({
        error: 'Missing required fields: config, requirements, options',
      });
    }

    const service = new JiraIntegrationService(config);
    const mappings = await service.getRequirementMappings(requirements, options);

    res.json({
      mappings,
      count: mappings.length,
    });
  } catch (error) {
    console.error('Jira get mappings error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
});

/**
 * POST /api/integrations/jira/test-connection
 * Test Jira connection and credentials
 */
router.post('/test-connection', async (req, res) => {
  try {
    const { config }: { config: JiraConfig } = req.body;

    if (!config || !config.baseUrl) {
      return res.status(400).json({
        error: 'Invalid configuration',
      });
    }

    const service = new JiraIntegrationService(config);
    // Try to get a project to test connection
    const testProjectKey = req.body.testProjectKey || 'TEST';
    
    try {
      await service['client'].getProject(testProjectKey);
      res.json({
        success: true,
        message: 'Connection successful',
      });
    } catch (error) {
      // If project not found, connection is still valid
      if (error instanceof Error && error.message.includes('404')) {
        res.json({
          success: true,
          message: 'Connection successful (test project not found, but credentials are valid)',
        });
      } else {
        throw error;
      }
    }
  } catch (error) {
    console.error('Jira test connection error:', error);
    res.status(401).json({
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    });
  }
});

export default router;
