import { Router } from 'express';
import { AutomationService } from './service.js';
import { WebhookService } from './webhook-service.js';
import { SchedulerService } from './scheduler-service.js';
import { SLAMonitor } from './sla-monitor.js';
import { validateAutomationRule, validateWebhookPayload } from './validation.js';
import { authMiddleware } from '../auth/middleware.js';
import { logger } from '../lib/logger.js';

const router = Router();
const automationService = new AutomationService();
const webhookService = new WebhookService();
const schedulerService = new SchedulerService();
const slaMonitor = new SLAMonitor();

// Apply authentication middleware to all routes
router.use(authMiddleware);

/**
 * GET /api/automation/rules
 * Get all automation rules for organization
 */
router.get('/rules', async (req, res) => {
  try {
    const { orgId } = req.user;
    const rules = await automationService.getRulesForOrganization(orgId);
    
    res.json({
      success: true,
      data: rules
    });
  } catch (error) {
    logger.error('Error fetching automation rules', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch automation rules'
    });
  }
});

/**
 * POST /api/automation/rules
 * Create new automation rule
 */
router.post('/rules', validateAutomationRule, async (req, res) => {
  try {
    const { orgId, id: userId } = req.user;
    const ruleData = {
      ...req.body,
      organizationId: orgId
    };

    const rule = await automationService.createRule(ruleData);
    
    res.status(201).json({
      success: true,
      data: rule
    });
  } catch (error) {
    logger.error('Error creating automation rule', { error: error.message });
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/automation/rules/:ruleId
 * Get specific automation rule
 */
router.get('/rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const rule = await automationService.getRuleById(ruleId);
    
    if (!rule) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    // Check organization access
    if (rule.organizationId !== req.user.orgId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    res.json({
      success: true,
      data: rule
    });
  } catch (error) {
    logger.error('Error fetching automation rule', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch automation rule'
    });
  }
});

/**
 * PUT /api/automation/rules/:ruleId
 * Update automation rule
 */
router.put('/rules/:ruleId', validateAutomationRule, async (req, res) => {
  try {
    const { ruleId } = req.params;
    const { orgId } = req.user;
    
    // Verify rule exists and belongs to organization
    const existingRule = await automationService.getRuleById(ruleId);
    if (!existingRule || existingRule.organizationId !== orgId) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    const updatedRule = await automationService.updateRule(ruleId, req.body);
    
    res.json({
      success: true,
      data: updatedRule
    });
  } catch (error) {
    logger.error('Error updating automation rule', { error: error.message });
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * DELETE /api/automation/rules/:ruleId
 * Delete automation rule
 */
router.delete('/rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const { orgId } = req.user;
    
    // Verify rule exists and belongs to organization
    const existingRule = await automationService.getRuleById(ruleId);
    if (!existingRule || existingRule.organizationId !== orgId) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    await automationService.deleteRule(ruleId);
    
    res.json({
      success: true,
      message: 'Rule deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting automation rule', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete automation rule'
    });
  }
});

/**
 * POST /api/automation/rules/:ruleId/toggle
 * Enable/disable automation rule
 */
router.post('/rules/:ruleId/toggle', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const { enabled } = req.body;
    const { orgId } = req.user;
    
    // Verify rule exists and belongs to organization
    const existingRule = await automationService.getRuleById(ruleId);
    if (!existingRule || existingRule.organizationId !== orgId) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    await automationService.toggleRule(ruleId, enabled);
    
    res.json({
      success: true,
      message: `Rule ${enabled ? 'enabled' : 'disabled'} successfully`
    });
  } catch (error) {
    logger.error('Error toggling automation rule', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to toggle automation rule'
    });
  }
});

/**
 * GET /api/automation/rules/:ruleId/executions
 * Get execution history for rule
 */
router.get('/rules/:ruleId/executions', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const { limit = 50 } = req.query;
    const { orgId } = req.user;
    
    // Verify rule exists and belongs to organization
    const existingRule = await automationService.getRuleById(ruleId);
    if (!existingRule || existingRule.organizationId !== orgId) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    const executions = await automationService.getExecutionHistory(ruleId, Number(limit));
    
    res.json({
      success: true,
      data: executions
    });
  } catch (error) {
    logger.error('Error fetching execution history', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch execution history'
    });
  }
});

/**
 * GET /api/automation/rules/:ruleId/statistics
 * Get rule statistics
 */
router.get('/rules/:ruleId/statistics', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const { orgId } = req.user;
    
    // Verify rule exists and belongs to organization
    const existingRule = await automationService.getRuleById(ruleId);
    if (!existingRule || existingRule.organizationId !== orgId) {
      return res.status(404).json({
        success: false,
        error: 'Rule not found'
      });
    }

    const statistics = await automationService.getRuleStatistics(ruleId);
    
    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    logger.error('Error fetching rule statistics', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch rule statistics'
    });
  }
});

/**
 * POST /api/automation/rules/test
 * Test automation rule without saving
 */
router.post('/rules/test', validateAutomationRule, async (req, res) => {
  try {
    const { orgId } = req.user;
    const { rule, testData } = req.body;
    
    const ruleData = {
      ...rule,
      organizationId: orgId
    };

    const result = await automationService.testRule(ruleData, testData);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error testing automation rule', { error: error.message });
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/automation/trigger
 * Manually trigger automation rules for an event
 */
router.post('/trigger', async (req, res) => {
  try {
    const { event, data } = req.body;
    const { orgId, id: userId } = req.user;
    
    if (!event) {
      return res.status(400).json({
        success: false,
        error: 'Event is required'
      });
    }

    await automationService.triggerEvent(event, data, orgId, userId);
    
    res.json({
      success: true,
      message: 'Event triggered successfully'
    });
  } catch (error) {
    logger.error('Error triggering automation event', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to trigger automation event'
    });
  }
});

/**
 * GET /api/automation/events
 * Get available events for rule creation
 */
router.get('/events', async (req, res) => {
  try {
    const events = automationService.getAvailableEvents();
    
    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    logger.error('Error fetching available events', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch available events'
    });
  }
});

/**
 * GET /api/automation/actions
 * Get available action types
 */
router.get('/actions', async (req, res) => {
  try {
    const actions = automationService.getAvailableActions();
    
    res.json({
      success: true,
      data: actions
    });
  } catch (error) {
    logger.error('Error fetching available actions', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch available actions'
    });
  }
});

/**
 * POST /api/automation/webhooks/incoming
 * Handle incoming webhooks
 */
router.post('/webhooks/incoming', validateWebhookPayload, async (req, res) => {
  try {
    const signature = req.headers['x-webhook-signature'] as string;
    const idempotencyKey = req.headers['x-idempotency-key'] as string;
    const secret = req.headers['x-webhook-secret'] as string || 'default-secret';
    
    if (!signature) {
      return res.status(400).json({
        success: false,
        error: 'Webhook signature required'
      });
    }

    const result = await webhookService.handleIncomingWebhook(
      JSON.stringify(req.body),
      signature,
      secret,
      idempotencyKey
    );
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    logger.error('Error handling incoming webhook', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to process webhook'
    });
  }
});

/**
 * POST /api/automation/webhooks/test
 * Test webhook endpoint
 */
router.post('/webhooks/test', async (req, res) => {
  try {
    const { url, secret } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'Webhook URL is required'
      });
    }

    const result = await webhookService.testWebhook(url, secret || 'test-secret');
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error testing webhook', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to test webhook'
    });
  }
});

/**
 * GET /api/automation/schedule/jobs
 * Get scheduled jobs for organization
 */
router.get('/schedule/jobs', async (req, res) => {
  try {
    const { orgId } = req.user;
    const jobs = await schedulerService.getScheduledJobs(orgId);
    
    res.json({
      success: true,
      data: jobs
    });
  } catch (error) {
    logger.error('Error fetching scheduled jobs', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch scheduled jobs'
    });
  }
});

/**
 * GET /api/automation/schedule/cron-examples
 * Get cron expression examples
 */
router.get('/schedule/cron-examples', async (req, res) => {
  try {
    const examples = schedulerService.getCronExamples();
    
    res.json({
      success: true,
      data: examples
    });
  } catch (error) {
    logger.error('Error fetching cron examples', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch cron examples'
    });
  }
});

/**
 * POST /api/automation/schedule/validate-cron
 * Validate cron expression
 */
router.post('/schedule/validate-cron', async (req, res) => {
  try {
    const { expression } = req.body;
    
    if (!expression) {
      return res.status(400).json({
        success: false,
        error: 'Cron expression is required'
      });
    }

    const result = schedulerService.validateCronExpression(expression);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error validating cron expression', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to validate cron expression'
    });
  }
});

/**
 * GET /api/automation/sla/statistics
 * Get SLA statistics for organization
 */
router.get('/sla/statistics', async (req, res) => {
  try {
    const { orgId } = req.user;
    const statistics = await slaMonitor.getSLAStatistics(orgId);
    
    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    logger.error('Error fetching SLA statistics', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch SLA statistics'
    });
  }
});

export default router;