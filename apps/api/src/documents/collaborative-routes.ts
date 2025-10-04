import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { validateRequest } from '../middleware/validation.js';
import { CollaborativeWorkflowService } from './collaborative-workflow.js';
import { db } from '../lib/db.js';

const router = Router();
const collaborativeService = new CollaborativeWorkflowService(db);

// Validation schemas
const startSessionSchema = z.object({
  body: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

const updateDocumentCollaborativelySchema = z.object({
  body: z.object({
    title: z.string().optional(),
    content: z.string().optional(),
    status: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED']).optional()
  }),
  params: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

const createApprovalWorkflowSchema = z.object({
  body: z.object({
    approvers: z.array(z.string()).min(1, 'At least one approver is required'),
    requiredApprovals: z.number().min(1, 'At least one approval is required'),
    deadline: z.string().datetime().optional()
  }),
  params: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

const submitApprovalSchema = z.object({
  body: z.object({
    approved: z.boolean(),
    comments: z.string().optional()
  }),
  params: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

const linkTaskSchema = z.object({
  body: z.object({
    taskId: z.string().min(1, 'Task ID is required')
  }),
  params: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

const updateTaskSchema = z.object({
  body: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    assigneeId: z.string().optional(),
    dueDate: z.string().datetime().optional()
  }),
  params: z.object({
    taskId: z.string().min(1, 'Task ID is required')
  })
});

const createProjectPlanSchema = z.object({
  body: z.object({
    projectId: z.string().min(1, 'Project ID is required'),
    generateTasks: z.boolean().default(true),
    assignDefaultOwners: z.boolean().default(false),
    setDueDates: z.boolean().default(false),
    createMilestones: z.boolean().default(true)
  }),
  params: z.object({
    documentId: z.string().min(1, 'Document ID is required')
  })
});

/**
 * @swagger
 * /api/documents/{documentId}/collaborate/start:
 *   post:
 *     summary: Start collaborative session for document
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Collaborative session started
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document not found
 */
router.post(
  '/:documentId/collaborate/start',
  requireAuth,
  requireOrgAccess,
  validateRequest(startSessionSchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const session = await collaborativeService.startCollaborativeSession(
        documentId,
        userId,
        orgId
      );

      res.json({
        success: true,
        data: session
      });
    } catch (error) {
      console.error('Error starting collaborative session:', error);
      res.status(500).json({
        error: {
          code: 'COLLABORATION_ERROR',
          message: error instanceof Error ? error.message : 'Failed to start collaborative session'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/collaborate/end:
 *   post:
 *     summary: End collaborative session for document
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Collaborative session ended
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:documentId/collaborate/end',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      await collaborativeService.endCollaborativeSession(
        documentId,
        userId,
        orgId
      );

      res.json({
        success: true,
        message: 'Collaborative session ended'
      });
    } catch (error) {
      console.error('Error ending collaborative session:', error);
      res.status(500).json({
        error: {
          code: 'COLLABORATION_ERROR',
          message: error instanceof Error ? error.message : 'Failed to end collaborative session'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/collaborate/update:
 *   put:
 *     summary: Update document with collaboration tracking
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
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
 *               title:
 *                 type: string
 *               content:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [DRAFT, REVIEW, APPROVED, PUBLISHED, ARCHIVED]
 *     responses:
 *       200:
 *         description: Document updated successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document not found
 */
router.put(
  '/:documentId/collaborate/update',
  requireAuth,
  requireOrgAccess,
  validateRequest(updateDocumentCollaborativelySchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const updateData = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const updatedDocument = await collaborativeService.updateDocumentCollaboratively(
        documentId,
        updateData,
        userId,
        orgId
      );

      res.json({
        success: true,
        data: updatedDocument
      });
    } catch (error) {
      console.error('Error updating document collaboratively:', error);
      res.status(500).json({
        error: {
          code: 'UPDATE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to update document'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/approval/create:
 *   post:
 *     summary: Create approval workflow for document
 *     tags: [Document Approval]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - approvers
 *               - requiredApprovals
 *             properties:
 *               approvers:
 *                 type: array
 *                 items:
 *                   type: string
 *               requiredApprovals:
 *                 type: number
 *                 minimum: 1
 *               deadline:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Approval workflow created
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document not found
 */
router.post(
  '/:documentId/approval/create',
  requireAuth,
  requireOrgAccess,
  validateRequest(createApprovalWorkflowSchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const { approvers, requiredApprovals, deadline } = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const workflow = await collaborativeService.createApprovalWorkflow(
        documentId,
        approvers,
        requiredApprovals,
        deadline ? new Date(deadline) : undefined,
        orgId,
        userId
      );

      res.json({
        success: true,
        data: workflow
      });
    } catch (error) {
      console.error('Error creating approval workflow:', error);
      res.status(500).json({
        error: {
          code: 'APPROVAL_ERROR',
          message: error instanceof Error ? error.message : 'Failed to create approval workflow'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/approval/submit:
 *   post:
 *     summary: Submit approval for document
 *     tags: [Document Approval]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - approved
 *             properties:
 *               approved:
 *                 type: boolean
 *               comments:
 *                 type: string
 *     responses:
 *       200:
 *         description: Approval submitted
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document or workflow not found
 */
router.post(
  '/:documentId/approval/submit',
  requireAuth,
  requireOrgAccess,
  validateRequest(submitApprovalSchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const { approved, comments } = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const workflow = await collaborativeService.submitApproval(
        documentId,
        userId,
        approved,
        comments,
        orgId
      );

      res.json({
        success: true,
        data: workflow
      });
    } catch (error) {
      console.error('Error submitting approval:', error);
      res.status(500).json({
        error: {
          code: 'APPROVAL_ERROR',
          message: error instanceof Error ? error.message : 'Failed to submit approval'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/tasks/link:
 *   post:
 *     summary: Link task to document with collaboration tracking
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - taskId
 *             properties:
 *               taskId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Task linked successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document or task not found
 */
router.post(
  '/:documentId/tasks/link',
  requireAuth,
  requireOrgAccess,
  validateRequest(linkTaskSchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const { taskId } = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      await collaborativeService.linkTaskToDocumentCollaboratively(
        taskId,
        documentId,
        userId,
        orgId
      );

      res.json({
        success: true,
        message: 'Task linked to document successfully'
      });
    } catch (error) {
      console.error('Error linking task to document:', error);
      res.status(500).json({
        error: {
          code: 'LINK_ERROR',
          message: error instanceof Error ? error.message : 'Failed to link task to document'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/tasks/{taskId}/update-with-sync:
 *   put:
 *     summary: Update task with document synchronization
 *     tags: [Task Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taskId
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
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [TODO, IN_PROGRESS, DONE, BLOCKED]
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, URGENT]
 *               assigneeId:
 *                 type: string
 *               dueDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Task updated successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Task not found
 */
router.put(
  '/tasks/:taskId/update-with-sync',
  requireAuth,
  requireOrgAccess,
  validateRequest(updateTaskSchema),
  async (req, res) => {
    try {
      const { taskId } = req.params;
      const updateData = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const updatedTask = await collaborativeService.updateTaskWithDocumentSync(
        taskId,
        updateData,
        userId,
        orgId
      );

      res.json({
        success: true,
        data: updatedTask
      });
    } catch (error) {
      console.error('Error updating task with document sync:', error);
      res.status(500).json({
        error: {
          code: 'UPDATE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to update task'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/project-plan:
 *   post:
 *     summary: Create project plan from document with automatic task generation
 *     tags: [Document Planning]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - projectId
 *             properties:
 *               projectId:
 *                 type: string
 *               generateTasks:
 *                 type: boolean
 *                 default: true
 *               assignDefaultOwners:
 *                 type: boolean
 *                 default: false
 *               setDueDates:
 *                 type: boolean
 *                 default: false
 *               createMilestones:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       200:
 *         description: Project plan created successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document or project not found
 */
router.post(
  '/:documentId/project-plan',
  requireAuth,
  requireOrgAccess,
  validateRequest(createProjectPlanSchema),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const planConfig = req.body;
      const userId = req.user!.id;
      const orgId = req.user!.orgId;

      const result = await collaborativeService.createProjectPlanFromDocument(
        documentId,
        planConfig.projectId,
        planConfig,
        userId,
        orgId
      );

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Error creating project plan:', error);
      res.status(500).json({
        error: {
          code: 'PLANNING_ERROR',
          message: error instanceof Error ? error.message : 'Failed to create project plan'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/collaborate/session:
 *   get:
 *     summary: Get collaborative session for document
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Collaborative session details
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Session not found
 */
router.get(
  '/:documentId/collaborate/session',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const orgId = req.user!.orgId;

      const session = collaborativeService.getCollaborativeSession(documentId, orgId);

      if (!session) {
        return res.status(404).json({
          error: {
            code: 'SESSION_NOT_FOUND',
            message: 'No active collaborative session found'
          }
        });
      }

      res.json({
        success: true,
        data: session
      });
    } catch (error) {
      console.error('Error getting collaborative session:', error);
      res.status(500).json({
        error: {
          code: 'SESSION_ERROR',
          message: error instanceof Error ? error.message : 'Failed to get collaborative session'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/approval/status:
 *   get:
 *     summary: Get approval workflow status for document
 *     tags: [Document Approval]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Approval workflow status
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow not found
 */
router.get(
  '/:documentId/approval/status',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const { documentId } = req.params;

      const workflow = collaborativeService.getApprovalWorkflow(documentId);

      if (!workflow) {
        return res.status(404).json({
          error: {
            code: 'WORKFLOW_NOT_FOUND',
            message: 'No approval workflow found for this document'
          }
        });
      }

      res.json({
        success: true,
        data: workflow
      });
    } catch (error) {
      console.error('Error getting approval workflow:', error);
      res.status(500).json({
        error: {
          code: 'WORKFLOW_ERROR',
          message: error instanceof Error ? error.message : 'Failed to get approval workflow'
        }
      });
    }
  }
);

/**
 * @swagger
 * /api/documents/{documentId}/changes:
 *   get:
 *     summary: Get document change history
 *     tags: [Document Collaboration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document change history
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:documentId/changes',
  requireAuth,
  requireOrgAccess,
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const orgId = req.user!.orgId;

      const changes = collaborativeService.getDocumentChangeHistory(documentId, orgId);

      res.json({
        success: true,
        data: changes
      });
    } catch (error) {
      console.error('Error getting document changes:', error);
      res.status(500).json({
        error: {
          code: 'CHANGES_ERROR',
          message: error instanceof Error ? error.message : 'Failed to get document changes'
        }
      });
    }
  }
);

export default router;
