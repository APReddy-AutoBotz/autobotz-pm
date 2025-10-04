// Stakeholder Management API Routes

import { Router, Request, Response } from 'express';
import { stakeholderManagement } from './stakeholder-management-service.js';
import { notificationService } from './notification-service.js';
import { authenticate } from '../auth/middleware.js';
import { logger } from '../lib/logger.js';

const router = Router();

/**
 * Get stakeholders for organization
 * GET /api/meeting-document-generator/stakeholders
 */
router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).user?.organizationId;
    
    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const stakeholders = await stakeholderManagement.getStakeholdersByOrganization(orgId);

    res.json({ stakeholders });
  } catch (error) {
    logger.error('Error getting stakeholders:', error);
    res.status(500).json({ error: 'Failed to retrieve stakeholders' });
  }
});

/**
 * Search stakeholders
 * GET /api/meeting-document-generator/stakeholders/search
 */
router.get('/search', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).user?.organizationId;
    const { q } = req.query;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    if (!q || typeof q !== 'string') {
      return res.status(400).json({ error: 'Search query required' });
    }

    const stakeholders = await stakeholderManagement.searchStakeholders(orgId, q);

    res.json({ stakeholders });
  } catch (error) {
    logger.error('Error searching stakeholders:', error);
    res.status(500).json({ error: 'Failed to search stakeholders' });
  }
});

/**
 * Get stakeholder by ID
 * GET /api/meeting-document-generator/stakeholders/:id
 */
router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const stakeholder = await stakeholderManagement.getStakeholder(id);

    if (!stakeholder) {
      return res.status(404).json({ error: 'Stakeholder not found' });
    }

    res.json({ stakeholder });
  } catch (error) {
    logger.error('Error getting stakeholder:', error);
    res.status(500).json({ error: 'Failed to retrieve stakeholder' });
  }
});

/**
 * Create or update stakeholder
 * POST /api/meeting-document-generator/stakeholders
 */
router.post('/', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).user?.organizationId;
    const stakeholderData = req.body;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const stakeholder = await stakeholderManagement.upsertStakeholder(stakeholderData, orgId);

    res.status(201).json({ stakeholder });
  } catch (error) {
    logger.error('Error creating/updating stakeholder:', error);
    res.status(500).json({ error: 'Failed to create/update stakeholder' });
  }
});

/**
 * Update stakeholder
 * PATCH /api/meeting-document-generator/stakeholders/:id
 */
router.patch('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const stakeholder = await stakeholderManagement.updateStakeholder(id, updates);

    res.json({ stakeholder });
  } catch (error) {
    logger.error('Error updating stakeholder:', error);
    res.status(500).json({ error: 'Failed to update stakeholder' });
  }
});

/**
 * Assign stakeholder
 * POST /api/meeting-document-generator/stakeholders/:id/assign
 */
router.post('/:id/assign', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;
    const assignmentData = req.body;

    const assignment = await stakeholderManagement.assignStakeholder({
      ...assignmentData,
      stakeholderId: id,
      assignedBy: userId,
      status: 'PENDING'
    });

    // Send notification
    const stakeholder = await stakeholderManagement.getStakeholder(id);
    if (stakeholder && assignmentData.documentId) {
      await notificationService.notifyRACIAssignment(
        stakeholder,
        assignment,
        assignmentData.documentTitle || 'Document',
        (req as any).user?.name || 'System'
      );
    }

    res.status(201).json({ assignment });
  } catch (error) {
    logger.error('Error assigning stakeholder:', error);
    res.status(500).json({ error: 'Failed to assign stakeholder' });
  }
});

/**
 * Get stakeholder assignments
 * GET /api/meeting-document-generator/stakeholders/:id/assignments
 */
router.get('/:id/assignments', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { documentId, status, assignmentType } = req.query;

    const assignments = await stakeholderManagement.getStakeholderAssignments(id, {
      documentId: documentId as string,
      status: status as any,
      assignmentType: assignmentType as any
    });

    res.json({ assignments });
  } catch (error) {
    logger.error('Error getting stakeholder assignments:', error);
    res.status(500).json({ error: 'Failed to retrieve assignments' });
  }
});

/**
 * Update assignment status
 * PATCH /api/meeting-document-generator/stakeholders/assignments/:assignmentId
 */
router.patch('/assignments/:assignmentId', authenticate, async (req: Request, res: Response) => {
  try {
    const { assignmentId } = req.params;
    const { status } = req.body;
    const userId = (req as any).user?.id;

    const assignment = await stakeholderManagement.updateAssignmentStatus(
      assignmentId,
      status,
      userId
    );

    res.json({ assignment });
  } catch (error) {
    logger.error('Error updating assignment status:', error);
    res.status(500).json({ error: 'Failed to update assignment status' });
  }
});

/**
 * Validate stakeholder
 * POST /api/meeting-document-generator/stakeholders/:id/validate
 */
router.post('/:id/validate', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;
    const { validationType, status, notes } = req.body;

    const validation = await stakeholderManagement.validateStakeholder({
      stakeholderId: id,
      validationType,
      status,
      validatedBy: userId,
      notes
    });

    res.json({ validation });
  } catch (error) {
    logger.error('Error validating stakeholder:', error);
    res.status(500).json({ error: 'Failed to validate stakeholder' });
  }
});

/**
 * Get stakeholders requiring validation
 * GET /api/meeting-document-generator/stakeholders/validation/pending
 */
router.get('/validation/pending', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).user?.organizationId;
    const { threshold } = req.query;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const confidenceThreshold = threshold ? parseFloat(threshold as string) : 0.7;
    const stakeholders = await stakeholderManagement.getStakeholdersRequiringValidation(
      orgId,
      confidenceThreshold
    );

    res.json({ stakeholders });
  } catch (error) {
    logger.error('Error getting stakeholders requiring validation:', error);
    res.status(500).json({ error: 'Failed to retrieve stakeholders requiring validation' });
  }
});

/**
 * Get RACI matrix for document
 * GET /api/meeting-document-generator/stakeholders/raci/:documentId
 */
router.get('/raci/:documentId', authenticate, async (req: Request, res: Response) => {
  try {
    const { documentId } = req.params;

    const raciMatrix = await stakeholderManagement.getRACIMatrix(documentId);

    res.json({ raciMatrix });
  } catch (error) {
    logger.error('Error getting RACI matrix:', error);
    res.status(500).json({ error: 'Failed to retrieve RACI matrix' });
  }
});

/**
 * Get stakeholder statistics
 * GET /api/meeting-document-generator/stakeholders/statistics
 */
router.get('/statistics', authenticate, async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).user?.organizationId;

    if (!orgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    const statistics = await stakeholderManagement.getStakeholderStatistics(orgId);

    res.json({ statistics });
  } catch (error) {
    logger.error('Error getting stakeholder statistics:', error);
    res.status(500).json({ error: 'Failed to retrieve stakeholder statistics' });
  }
});

/**
 * Get notifications for current user
 * GET /api/meeting-document-generator/notifications
 */
router.get('/notifications', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { unreadOnly, type, limit } = req.query;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const notifications = await notificationService.getNotifications(userId, {
      unreadOnly: unreadOnly === 'true',
      type: type as any,
      limit: limit ? parseInt(limit as string) : undefined
    });

    res.json({ notifications });
  } catch (error) {
    logger.error('Error getting notifications:', error);
    res.status(500).json({ error: 'Failed to retrieve notifications' });
  }
});

/**
 * Mark notification as read
 * PATCH /api/meeting-document-generator/notifications/:id/read
 */
router.patch('/notifications/:id/read', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const success = await notificationService.markAsRead(id, userId);

    if (!success) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ success: true });
  } catch (error) {
    logger.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

/**
 * Mark all notifications as read
 * POST /api/meeting-document-generator/notifications/read-all
 */
router.post('/notifications/read-all', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const count = await notificationService.markAllAsRead(userId);

    res.json({ success: true, count });
  } catch (error) {
    logger.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

/**
 * Get unread notification count
 * GET /api/meeting-document-generator/notifications/unread/count
 */
router.get('/notifications/unread/count', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const count = await notificationService.getUnreadCount(userId);

    res.json({ count });
  } catch (error) {
    logger.error('Error getting unread count:', error);
    res.status(500).json({ error: 'Failed to retrieve unread count' });
  }
});

/**
 * Delete notification
 * DELETE /api/meeting-document-generator/notifications/:id
 */
router.delete('/notifications/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const success = await notificationService.deleteNotification(id, userId);

    if (!success) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

export default router;
