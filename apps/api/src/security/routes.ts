import { Router } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authMiddleware } from '../auth/middleware';
import { apiKeyManager } from './api-key-manager';
import { privacyControlsService } from './privacy-controls';
import { aiAuditLogger } from './ai-audit-logger';
import { aiDataRetentionService } from './ai-data-retention';
import { dataAnonymizationService } from './data-anonymization';
import { logger } from '../middleware/logging';

const router = Router();

// Middleware to check admin permissions
const requireAdmin = (req: any, res: any, next: any) => {
  if (!req.user || !['owner', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin permissions required' });
  }
  next();
};

// API Key Management Routes
router.post('/api-keys',
  authMiddleware,
  requireAdmin,
  [
    body('provider').isIn(['openai', 'azure', 'anthropic']),
    body('keyName').isLength({ min: 1, max: 255 }),
    body('apiKey').isLength({ min: 1 }),
    body('baseUrl').optional().isURL(),
    body('model').optional().isLength({ min: 1, max: 100 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { provider, keyName, apiKey, baseUrl, model, restrictions } = req.body;
      
      const keyId = await apiKeyManager.storeAPIKey(
        req.user.organizationId,
        provider,
        keyName,
        apiKey,
        { baseUrl, model, restrictions },
        req.user.id
      );

      res.status(201).json({ 
        success: true, 
        keyId,
        message: 'API key stored successfully'
      });
    } catch (error) {
      logger.error('Failed to store API key', { error: error.message });
      res.status(500).json({ error: 'Failed to store API key' });
    }
  }
);

router.get('/api-keys',
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const keys = await apiKeyManager.listAPIKeys(req.user.organizationId, req.user.id);
      res.json({ keys });
    } catch (error) {
      logger.error('Failed to list API keys', { error: error.message });
      res.status(500).json({ error: 'Failed to list API keys' });
    }
  }
);

router.post('/api-keys/:keyId/rotate',
  authMiddleware,
  requireAdmin,
  [
    param('keyId').isUUID(),
    body('newApiKey').isLength({ min: 1 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      await apiKeyManager.rotateAPIKey(req.params.keyId, req.body.newApiKey, req.user.id);
      res.json({ success: true, message: 'API key rotated successfully' });
    } catch (error) {
      logger.error('Failed to rotate API key', { error: error.message });
      res.status(500).json({ error: 'Failed to rotate API key' });
    }
  }
);

router.delete('/api-keys/:keyId',
  authMiddleware,
  requireAdmin,
  [param('keyId').isUUID()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      await apiKeyManager.revokeAPIKey(req.params.keyId, req.user.id);
      res.json({ success: true, message: 'API key revoked successfully' });
    } catch (error) {
      logger.error('Failed to revoke API key', { error: error.message });
      res.status(500).json({ error: 'Failed to revoke API key' });
    }
  }
);

// Privacy Controls Routes
router.post('/consent',
  authMiddleware,
  [
    body('consentType').isIn(['ai_processing', 'data_analytics', 'marketing', 'third_party_sharing']),
    body('granted').isBoolean(),
    body('version').optional().isLength({ min: 1, max: 50 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { consentType, granted, version } = req.body;
      const metadata = {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        consentMethod: 'explicit' as const,
        legalBasis: 'consent' as const
      };

      const consentId = await privacyControlsService.recordConsent(
        req.user.id,
        req.user.organizationId,
        consentType,
        granted,
        metadata,
        version
      );

      res.status(201).json({ 
        success: true, 
        consentId,
        message: 'Consent recorded successfully'
      });
    } catch (error) {
      logger.error('Failed to record consent', { error: error.message });
      res.status(500).json({ error: 'Failed to record consent' });
    }
  }
);

router.get('/consent/:consentType',
  authMiddleware,
  [param('consentType').isIn(['ai_processing', 'data_analytics', 'marketing', 'third_party_sharing'])],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const result = await privacyControlsService.checkConsent(
        req.user.id,
        req.user.organizationId,
        req.params.consentType as any
      );

      res.json(result);
    } catch (error) {
      logger.error('Failed to check consent', { error: error.message });
      res.status(500).json({ error: 'Failed to check consent' });
    }
  }
);

router.get('/privacy-settings',
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const settings = await privacyControlsService.getPrivacySettings(req.user.organizationId);
      res.json({ settings });
    } catch (error) {
      logger.error('Failed to get privacy settings', { error: error.message });
      res.status(500).json({ error: 'Failed to get privacy settings' });
    }
  }
);

router.put('/privacy-settings',
  authMiddleware,
  requireAdmin,
  [
    body('dataRetentionPolicy').optional().isObject(),
    body('aiProcessingSettings').optional().isObject(),
    body('dataExportSettings').optional().isObject(),
    body('complianceSettings').optional().isObject()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      await privacyControlsService.updatePrivacySettings(
        req.user.organizationId,
        req.body,
        req.user.id
      );

      res.json({ success: true, message: 'Privacy settings updated successfully' });
    } catch (error) {
      logger.error('Failed to update privacy settings', { error: error.message });
      res.status(500).json({ error: 'Failed to update privacy settings' });
    }
  }
);

router.post('/export-user-data',
  authMiddleware,
  [
    body('userId').optional().isUUID()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const targetUserId = req.body.userId || req.user.id;
      
      const exportData = await privacyControlsService.exportUserData(
        targetUserId,
        req.user.organizationId,
        req.user.id
      );

      res.json({ 
        success: true, 
        data: exportData,
        exportedAt: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to export user data', { error: error.message });
      res.status(500).json({ error: 'Failed to export user data' });
    }
  }
);

router.delete('/user-data/:userId',
  authMiddleware,
  requireAdmin,
  [
    param('userId').isUUID(),
    body('retainAuditLogs').optional().isBoolean()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      await privacyControlsService.deleteUserData(
        req.params.userId,
        req.user.organizationId,
        req.user.id,
        req.body.retainAuditLogs !== false
      );

      res.json({ success: true, message: 'User data deleted successfully' });
    } catch (error) {
      logger.error('Failed to delete user data', { error: error.message });
      res.status(500).json({ error: 'Failed to delete user data' });
    }
  }
);

// AI Audit and Usage Routes
router.get('/ai-usage',
  authMiddleware,
  requireAdmin,
  [
    query('dateFrom').optional().isISO8601(),
    query('dateTo').optional().isISO8601(),
    query('eventType').optional().isIn(['document_generation', 'flow_generation', 'task_extraction', 'ai_completion', 'prompt_validation']),
    query('provider').optional().isLength({ min: 1 }),
    query('userId').optional().isUUID(),
    query('limit').optional().isInt({ min: 1, max: 1000 }),
    query('offset').optional().isInt({ min: 0 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const query = {
        organizationId: req.user.organizationId,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
        eventType: req.query.eventType as string,
        provider: req.query.provider as string,
        userId: req.query.userId as string,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0
      };

      const usage = await aiAuditLogger.queryAIUsage(query);
      res.json({ usage });
    } catch (error) {
      logger.error('Failed to query AI usage', { error: error.message });
      res.status(500).json({ error: 'Failed to query AI usage' });
    }
  }
);

router.get('/ai-usage/stats',
  authMiddleware,
  requireAdmin,
  [
    query('dateFrom').isISO8601(),
    query('dateTo').isISO8601()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const stats = await aiAuditLogger.getUsageStats(
        req.user.organizationId,
        new Date(req.query.dateFrom as string),
        new Date(req.query.dateTo as string)
      );

      res.json({ stats });
    } catch (error) {
      logger.error('Failed to get AI usage stats', { error: error.message });
      res.status(500).json({ error: 'Failed to get AI usage stats' });
    }
  }
);

router.get('/ai-usage/anomalies',
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const anomalies = await aiAuditLogger.detectAnomalousUsage(req.user.organizationId);
      res.json({ anomalies });
    } catch (error) {
      logger.error('Failed to detect anomalous usage', { error: error.message });
      res.status(500).json({ error: 'Failed to detect anomalous usage' });
    }
  }
);

router.get('/ai-usage/export',
  authMiddleware,
  requireAdmin,
  [
    query('dateFrom').isISO8601(),
    query('dateTo').isISO8601(),
    query('format').optional().isIn(['csv', 'json'])
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const format = (req.query.format as string) || 'csv';
      const exportData = await aiAuditLogger.exportAuditLog(
        req.user.organizationId,
        new Date(req.query.dateFrom as string),
        new Date(req.query.dateTo as string),
        format as any
      );

      const contentType = format === 'json' ? 'application/json' : 'text/csv';
      const filename = `ai-usage-${req.query.dateFrom}-${req.query.dateTo}.${format}`;

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(exportData);
    } catch (error) {
      logger.error('Failed to export AI usage', { error: error.message });
      res.status(500).json({ error: 'Failed to export AI usage' });
    }
  }
);

// Data Retention and Compliance Routes
router.get('/data-retention/policies/:provider',
  authMiddleware,
  requireAdmin,
  [param('provider').isIn(['openai', 'azure', 'anthropic'])],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const policy = await aiDataRetentionService.getRetentionPolicy(req.params.provider);
      res.json({ policy });
    } catch (error) {
      logger.error('Failed to get retention policy', { error: error.message });
      res.status(500).json({ error: 'Failed to get retention policy' });
    }
  }
);

router.get('/data-retention/compliance',
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const compliance = await aiDataRetentionService.auditDataRetentionCompliance(req.user.organizationId);
      res.json({ compliance });
    } catch (error) {
      logger.error('Failed to audit compliance', { error: error.message });
      res.status(500).json({ error: 'Failed to audit compliance' });
    }
  }
);

// PII Detection and Anonymization Routes
router.post('/pii/detect',
  authMiddleware,
  [
    body('text').isLength({ min: 1, max: 50000 }),
    body('anonymize').optional().isBoolean()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const result = await dataAnonymizationService.anonymizeForAI(
        req.body.text,
        req.user.organizationId,
        { userId: req.user.id }
      );

      // Don't return anonymized text unless explicitly requested
      const response = {
        detectedPII: result.detectedPII,
        riskScore: result.riskScore,
        ...(req.body.anonymize && { anonymizedText: result.anonymizedText })
      };

      res.json(response);
    } catch (error) {
      logger.error('Failed to detect PII', { error: error.message });
      res.status(500).json({ error: 'Failed to detect PII' });
    }
  }
);

router.post('/pii/validate-prompt',
  authMiddleware,
  [
    body('prompt').isLength({ min: 1, max: 50000 }),
    body('maxRiskScore').optional().isInt({ min: 0, max: 100 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const result = await dataAnonymizationService.validateAIPrompt(
        req.body.prompt,
        req.user.organizationId,
        req.body.maxRiskScore || 20
      );

      res.json(result);
    } catch (error) {
      logger.error('Failed to validate prompt', { error: error.message });
      res.status(500).json({ error: 'Failed to validate prompt' });
    }
  }
);

export default router;