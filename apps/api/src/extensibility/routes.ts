// REST API Routes for Extensibility Framework
import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { CustomFieldsService } from './custom-fields-service';
import { OAuthService } from './oauth-service';
import { IntegrationsService } from './integrations-service';
import { MigrationService } from './migration-service';
import { authMiddleware } from '../auth/middleware';
import { z } from 'zod';

const router = Router();

// Initialize services
const prisma = new PrismaClient();
const customFieldsService = new CustomFieldsService(prisma);
const oauthService = new OAuthService(prisma);
const integrationsService = new IntegrationsService(prisma);
const migrationService = new MigrationService(prisma);

// Apply auth middleware to all routes
router.use(authMiddleware);

// Custom Fields Routes
router.get('/custom-fields', async (req, res) => {
  try {
    const { entityType } = req.query;
    const fields = await customFieldsService.getCustomFields(
      req.user.organizationId,
      entityType as any
    );
    res.json({ data: fields });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/custom-fields', async (req, res) => {
  try {
    const field = await customFieldsService.createCustomField({
      ...req.body,
      organizationId: req.user.organizationId
    });
    res.status(201).json({ data: field });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/custom-fields/:id', async (req, res) => {
  try {
    const field = await customFieldsService.updateCustomField(
      req.params.id,
      req.user.organizationId,
      req.body
    );
    res.json({ data: field });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/custom-fields/:id', async (req, res) => {
  try {
    await customFieldsService.deleteCustomField(
      req.params.id,
      req.user.organizationId
    );
    res.status(204).send();
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Custom Field Values Routes
router.post('/custom-field-values', async (req, res) => {
  try {
    const value = await customFieldsService.setCustomFieldValue({
      ...req.body,
      organizationId: req.user.organizationId
    });
    res.status(201).json({ data: value });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/custom-field-values/:entityType/:entityId', async (req, res) => {
  try {
    const values = await customFieldsService.getCustomFieldValues(
      req.params.entityId,
      req.params.entityType as any,
      req.user.organizationId
    );
    res.json({ data: values });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// OAuth Applications Routes
router.get('/oauth/applications', async (req, res) => {
  try {
    const applications = await oauthService.getApplications(req.user.organizationId);
    res.json({ data: applications });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/oauth/applications', async (req, res) => {
  try {
    const application = await oauthService.createApplication({
      ...req.body,
      organizationId: req.user.organizationId
    });
    res.status(201).json({ data: application });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/oauth/applications/:id', async (req, res) => {
  try {
    const application = await oauthService.updateApplication(
      req.params.id,
      req.user.organizationId,
      req.body
    );
    res.json({ data: application });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/oauth/applications/:id/regenerate-secret', async (req, res) => {
  try {
    const result = await oauthService.regenerateClientSecret(
      req.params.id,
      req.user.organizationId
    );
    res.json({ data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/oauth/applications/:id', async (req, res) => {
  try {
    await oauthService.deleteApplication(req.params.id, req.user.organizationId);
    res.status(204).send();
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// OAuth Token Management
router.get('/oauth/applications/:id/tokens', async (req, res) => {
  try {
    const tokens = await oauthService.getActiveTokens(req.params.id);
    res.json({ data: tokens });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Integrations Routes
router.get('/integrations', async (req, res) => {
  try {
    const { type, provider } = req.query;
    const integrations = await integrationsService.getIntegrations(
      req.user.organizationId,
      type as any,
      provider as any
    );
    res.json({ data: integrations });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/integrations', async (req, res) => {
  try {
    const integration = await integrationsService.createIntegration({
      ...req.body,
      organizationId: req.user.organizationId
    });
    res.status(201).json({ data: integration });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/integrations/:id', async (req, res) => {
  try {
    const integration = await integrationsService.updateIntegration(
      req.params.id,
      req.user.organizationId,
      req.body
    );
    res.json({ data: integration });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/integrations/:id', async (req, res) => {
  try {
    await integrationsService.deleteIntegration(
      req.params.id,
      req.user.organizationId
    );
    res.status(204).send();
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/integrations/:id/test', async (req, res) => {
  try {
    const result = await integrationsService.testConnection(
      req.params.id,
      req.user.organizationId
    );
    res.json({ data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/integrations/:id/sync', async (req, res) => {
  try {
    const result = await integrationsService.syncIntegration(
      req.params.id,
      req.user.organizationId
    );
    res.json({ data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Migration Routes
router.get('/migrations', async (req, res) => {
  try {
    const jobs = await migrationService.getMigrationJobs(req.user.organizationId);
    res.json({ data: jobs });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/migrations/:id', async (req, res) => {
  try {
    const job = await migrationService.getMigrationJob(
      req.params.id,
      req.user.organizationId
    );
    if (!job) {
      return res.status(404).json({ error: 'Migration job not found' });
    }
    res.json({ data: job });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/migrations', async (req, res) => {
  try {
    const job = await migrationService.createMigrationJob({
      ...req.body,
      organizationId: req.user.organizationId
    });
    res.status(201).json({ data: job });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/migrations/:id/start', async (req, res) => {
  try {
    await migrationService.startMigration(req.params.id, req.user.organizationId);
    res.json({ message: 'Migration started' });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/migrations/:id/cancel', async (req, res) => {
  try {
    await migrationService.cancelMigration(req.params.id, req.user.organizationId);
    res.json({ message: 'Migration cancelled' });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/migrations/analyze', async (req, res) => {
  try {
    const { sourceProvider, sourceConfiguration } = req.body;
    const analysis = await migrationService.analyzeSourceData(
      sourceProvider,
      sourceConfiguration
    );
    res.json({ data: analysis });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;