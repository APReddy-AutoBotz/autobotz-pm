import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { validateRequest } from '../middleware/validation';
import { WebhookService } from './webhook-service';
import { IntegrationService } from './integration-service';
import {
  createWebhookSchema,
  updateWebhookSchema,
  webhookQuerySchema,
  retryDeliverySchema,
  slackIntegrationSchema,
  teamsIntegrationSchema,
  emailIntegrationSchema,
  apiIntegrationSchema,
} from './validation';

const router = Router();
const prisma = new PrismaClient();
const webhookService = new WebhookService(prisma);
const integrationService = new IntegrationService(prisma);

/**
 * @swagger
 * /api/webhooks:
 *   post:
 *     summary: Create a new webhook
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *               - events
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [document.created, document.updated, document.deleted, document.published, document.generated, task.created, task.updated, task.completed, task.assigned, project.created, project.updated, board.created, comment.created, webhook.test]
 *               secret:
 *                 type: string
 *               active:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Webhook created successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/',
  requireAuth,
  requireOrgAccess,
  validateRequest(createWebhookSchema),
  async (req, res, next) => {
    try {
      const webhook = await webhookService.createWebhook(
        req.body,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks:
 *   get:
 *     summary: List webhooks
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of webhooks
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const webhooks = await webhookService.listWebhooks(req.user!.orgId);

      res.json({
        success: true,
        data: webhooks,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/{id}:
 *   get:
 *     summary: Get webhook by ID
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Webhook details
 *       404:
 *         description: Webhook not found
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:id',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const webhook = await webhookService.getWebhook(
        req.params.id,
        req.user!.orgId
      );

      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
      }

      res.json({
        success: true,
        data: webhook,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/{id}:
 *   put:
 *     summary: Update webhook
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *               secret:
 *                 type: string
 *               active:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Webhook updated successfully
 *       404:
 *         description: Webhook not found
 *       401:
 *         description: Unauthorized
 */
router.put(
  '/:id',
  requireAuth,
  requireOrgAccess,
  validateRequest(updateWebhookSchema),
  async (req, res, next) => {
    try {
      const result = await webhookService.updateWebhook(
        req.params.id,
        req.body,
        req.user!.orgId
      );

      if (result.count === 0) {
        return res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
      }

      res.json({
        success: true,
        message: 'Webhook updated successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/{id}:
 *   delete:
 *     summary: Delete webhook
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Webhook deleted successfully
 *       404:
 *         description: Webhook not found
 *       401:
 *         description: Unauthorized
 */
router.delete(
  '/:id',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const result = await webhookService.deleteWebhook(
        req.params.id,
        req.user!.orgId
      );

      if (!result.success) {
        return res.status(404).json({
          success: false,
          error: 'Webhook not found',
        });
      }

      res.json({
        success: true,
        message: 'Webhook deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/{id}/test:
 *   post:
 *     summary: Test webhook endpoint
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Test webhook sent
 *       404:
 *         description: Webhook not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/test',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const delivery = await webhookService.testWebhook(
        req.params.id,
        req.user!.orgId
      );

      res.json({
        success: true,
        data: delivery,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/{id}/deliveries:
 *   get:
 *     summary: Get webhook deliveries
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: eventType
 *         schema:
 *           type: string
 *       - in: query
 *         name: success
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Webhook deliveries
 *       404:
 *         description: Webhook not found
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:id/deliveries',
  requireAuth,
  requireOrgAccess,
  validateRequest(webhookQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const deliveries = await webhookService.getWebhookDeliveries(
        req.params.id,
        req.user!.orgId,
        req.query as any
      );

      res.json({
        success: true,
        ...deliveries,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/deliveries/{deliveryId}/retry:
 *   post:
 *     summary: Retry failed webhook delivery
 *     tags: [Webhooks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: deliveryId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery retried
 *       404:
 *         description: Delivery not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/deliveries/:deliveryId/retry',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const delivery = await webhookService.retryDelivery(
        req.params.deliveryId,
        req.user!.orgId
      );

      res.json({
        success: true,
        data: delivery,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Integration routes

/**
 * @swagger
 * /api/webhooks/integrations/slack:
 *   post:
 *     summary: Create Slack integration
 *     tags: [Integrations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - webhookUrl
 *               - channel
 *               - events
 *             properties:
 *               webhookUrl:
 *                 type: string
 *                 format: uri
 *               channel:
 *                 type: string
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *               username:
 *                 type: string
 *                 default: AutoBotZ PM
 *               iconEmoji:
 *                 type: string
 *                 default: :robot_face:
 *               active:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Slack integration created
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/integrations/slack',
  requireAuth,
  requireOrgAccess,
  validateRequest(slackIntegrationSchema),
  async (req, res, next) => {
    try {
      const integration = await integrationService.createSlackIntegration(
        req.body,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: integration,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/integrations/teams:
 *   post:
 *     summary: Create Teams integration
 *     tags: [Integrations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - webhookUrl
 *               - events
 *             properties:
 *               webhookUrl:
 *                 type: string
 *                 format: uri
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *               title:
 *                 type: string
 *                 default: AutoBotZ PM Notification
 *               active:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Teams integration created
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/integrations/teams',
  requireAuth,
  requireOrgAccess,
  validateRequest(teamsIntegrationSchema),
  async (req, res, next) => {
    try {
      const integration = await integrationService.createTeamsIntegration(
        req.body,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: integration,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/integrations/email:
 *   post:
 *     summary: Create email integration
 *     tags: [Integrations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - recipients
 *               - events
 *             properties:
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *               subject:
 *                 type: string
 *                 default: AutoBotZ PM Notification
 *               template:
 *                 type: string
 *                 enum: [basic, detailed, summary]
 *                 default: basic
 *               active:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Email integration created
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/integrations/email',
  requireAuth,
  requireOrgAccess,
  validateRequest(emailIntegrationSchema),
  async (req, res, next) => {
    try {
      const integration = await integrationService.createEmailIntegration(
        req.body,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: integration,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/integrations/api:
 *   post:
 *     summary: Create third-party API integration
 *     tags: [Integrations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - baseUrl
 *               - apiKey
 *               - events
 *             properties:
 *               name:
 *                 type: string
 *               baseUrl:
 *                 type: string
 *                 format: uri
 *               apiKey:
 *                 type: string
 *               headers:
 *                 type: object
 *               events:
 *                 type: array
 *                 items:
 *                   type: string
 *               endpoints:
 *                 type: object
 *                 properties:
 *                   create:
 *                     type: string
 *                   update:
 *                     type: string
 *                   delete:
 *                     type: string
 *               active:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: API integration created
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/integrations/api',
  requireAuth,
  requireOrgAccess,
  validateRequest(apiIntegrationSchema),
  async (req, res, next) => {
    try {
      const integration = await integrationService.createApiIntegration(
        req.body,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: integration,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/webhooks/integrations:
 *   get:
 *     summary: List integrations
 *     tags: [Integrations]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of integrations
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/integrations',
  requireAuth,
  requireOrgAccess,
  async (req, res, next) => {
    try {
      const integrations = await integrationService.listIntegrations(req.user!.orgId);

      res.json({
        success: true,
        data: integrations,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
