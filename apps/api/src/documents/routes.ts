import { Router } from 'express';
import { db } from '../lib/db.js';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { demoMiddleware } from '../middleware/demo';
import { validateRequest } from '../middleware/validation';
import { DocumentService } from './service';
import { createDocumentSecurityMiddleware } from './security-middleware';
import { createDocumentSecurityRoutes } from './security-routes';
import { createGovernanceRoutes } from './governance-routes';
import collaborativeRoutes from './collaborative-routes';
import {
  createDocumentSchema,
  updateDocumentSchema,
  generateFromTranscriptSchema,
  documentQuerySchema,
  documentExportSchema,
  createVersionSchema,
  bulkDocumentSchema,
  linkDocumentTasksSchema,
  extractTasksSchema,
  getSectionTasksSchema,
  professionalExportSchema,
  batchExportSchema,
} from './validation';

const router = Router();

// Apply demo middleware to all routes
router.use(demoMiddleware('documents'));

const prisma = db;
const documentService = new DocumentService(prisma);
const securityMiddleware = createDocumentSecurityMiddleware(prisma);

// Mount security routes
router.use('/', createDocumentSecurityRoutes(prisma));

// Mount governance routes
router.use('/', createGovernanceRoutes(prisma));

// Mount collaborative workflow routes
router.use('/', collaborativeRoutes);

/**
 * @swagger
 * /api/documents:
 *   post:
 *     summary: Create a new document
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - type
 *             properties:
 *               title:
 *                 type: string
 *                 description: Document title
 *               type:
 *                 type: string
 *                 enum: [PDD, BRD, PRD, SRS, FRD, TRD]
 *                 description: Document type
 *               content:
 *                 type: string
 *                 description: Document content as JSON string
 *               status:
 *                 type: string
 *                 enum: [DRAFT, REVIEW, APPROVED, PUBLISHED, ARCHIVED]
 *                 default: DRAFT
 *               templateId:
 *                 type: string
 *                 description: Template ID to use
 *               projectId:
 *                 type: string
 *                 description: Project ID to associate with
 *     responses:
 *       201:
 *         description: Document created successfully
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/',
  requireAuth,
  requireOrgAccess,
  validateRequest(createDocumentSchema),
  async (req, res, next) => {
    try {
      const document = await documentService.createDocument(
        req.body,
        req.user!.id,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: document,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/generate-from-transcript:
 *   post:
 *     summary: Generate document from meeting transcript
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - transcriptId
 *               - documentType
 *               - title
 *             properties:
 *               transcriptId:
 *                 type: string
 *                 description: ID of the meeting transcript
 *               documentType:
 *                 type: string
 *                 enum: [PDD, BRD, PRD, SRS, FRD, TRD]
 *               title:
 *                 type: string
 *                 description: Document title
 *               templateId:
 *                 type: string
 *                 description: Template ID to use
 *               projectId:
 *                 type: string
 *                 description: Project ID to associate with
 *               generateTasks:
 *                 type: boolean
 *                 default: false
 *                 description: Whether to generate tasks from document
 *     responses:
 *       201:
 *         description: Document generated successfully
 *       400:
 *         description: Invalid request data
 *       404:
 *         description: Transcript not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/generate-from-transcript',
  requireAuth,
  requireOrgAccess,
  validateRequest(generateFromTranscriptSchema),
  async (req, res, next) => {
    try {
      const document = await documentService.generateFromTranscript(
        req.body,
        req.user!.id,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: document,
        message: 'Document generated from transcript successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents:
 *   get:
 *     summary: List documents
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in title or content
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [PDD, BRD, PRD, SRS, FRD, TRD]
 *         description: Filter by document type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [DRAFT, REVIEW, APPROVED, PUBLISHED, ARCHIVED]
 *         description: Filter by document status
 *       - in: query
 *         name: projectId
 *         schema:
 *           type: string
 *         description: Filter by project
 *       - in: query
 *         name: authorId
 *         schema:
 *           type: string
 *         description: Filter by author
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, title, type, status]
 *           default: updatedAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: List of documents
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/',
  requireAuth,
  requireOrgAccess,
  validateRequest(documentQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await documentService.listDocuments(
        req.query as any,
        req.user!.orgId
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}:
 *   get:
 *     summary: Get document by ID
 *     tags: [Documents]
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
 *         description: Document details
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id', 
  requireAuth, 
  requireOrgAccess, 
  securityMiddleware.checkDocumentAccess('READ'),
  securityMiddleware.logDocumentAccess(),
  securityMiddleware.addSecurityHeaders(),
  async (req, res, next) => {
  try {
    const document = await documentService.getDocument(
      req.params.id,
      req.user!.orgId
    );

    res.json({
      success: true,
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/documents/{id}:
 *   put:
 *     summary: Update document
 *     tags: [Documents]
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
 *               title:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [PDD, BRD, PRD, SRS, FRD, TRD]
 *               content:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [DRAFT, REVIEW, APPROVED, PUBLISHED, ARCHIVED]
 *               templateId:
 *                 type: string
 *               projectId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Document updated successfully
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.put(
  '/:id',
  requireAuth,
  requireOrgAccess,
  securityMiddleware.checkDocumentAccess('WRITE'),
  securityMiddleware.checkApprovalRequirement(),
  securityMiddleware.validateCompliance(),
  securityMiddleware.logDocumentAccess(),
  validateRequest(updateDocumentSchema),
  async (req, res, next) => {
    try {
      const document = await documentService.updateDocument(
        req.params.id,
        req.body,
        req.user!.id,
        req.user!.orgId
      );

      res.json({
        success: true,
        data: document,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}:
 *   delete:
 *     summary: Delete document
 *     tags: [Documents]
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
 *         description: Document deleted successfully
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.delete('/:id', 
  requireAuth, 
  requireOrgAccess, 
  securityMiddleware.checkDocumentAccess('DELETE'),
  securityMiddleware.logDocumentAccess(),
  async (req, res, next) => {
  try {
    await documentService.deleteDocument(req.params.id, req.user!.orgId);

    res.json({
      success: true,
      message: 'Document deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/documents/{id}/versions:
 *   post:
 *     summary: Create new document version
 *     tags: [Documents]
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
 *             required:
 *               - changes
 *             properties:
 *               changes:
 *                 type: string
 *                 description: Description of changes in this version
 *     responses:
 *       201:
 *         description: Version created successfully
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/versions',
  requireAuth,
  requireOrgAccess,
  validateRequest(createVersionSchema),
  async (req, res, next) => {
    try {
      const version = await documentService.createVersion(
        req.params.id,
        req.body,
        req.user!.id,
        req.user!.orgId
      );

      res.status(201).json({
        success: true,
        data: version,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/export:
 *   post:
 *     summary: Export document
 *     tags: [Documents]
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
 *             required:
 *               - format
 *             properties:
 *               format:
 *                 type: string
 *                 enum: [pdf, docx, markdown, html]
 *               includeMetadata:
 *                 type: boolean
 *                 default: true
 *               includeVersionHistory:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: Document export data
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/export',
  requireAuth,
  requireOrgAccess,
  validateRequest(documentExportSchema),
  async (req, res, next) => {
    try {
      const exportData = await documentService.exportDocument(
        req.params.id,
        req.body,
        req.user!.orgId
      );

      res.json({
        success: true,
        data: exportData,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/tasks:
 *   get:
 *     summary: Get tasks linked to a document
 *     tags: [Documents]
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
 *         description: List of linked tasks
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id/tasks', requireAuth, requireOrgAccess, async (req, res, next) => {
  try {
    const tasks = await documentService.getDocumentTasks(
      req.params.id,
      req.user!.orgId
    );

    res.json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/documents/{id}/tasks/link:
 *   post:
 *     summary: Link document to tasks
 *     tags: [Documents]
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
 *             required:
 *               - taskIds
 *             properties:
 *               taskIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of task IDs to link
 *     responses:
 *       200:
 *         description: Tasks linked successfully
 *       404:
 *         description: Document or tasks not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/tasks/link',
  requireAuth,
  requireOrgAccess,
  validateRequest(linkDocumentTasksSchema),
  async (req, res, next) => {
    try {
      const result = await documentService.linkDocumentToTasks(
        req.params.id,
        req.body.taskIds,
        req.user!.orgId
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/tasks/unlink:
 *   post:
 *     summary: Unlink document from tasks
 *     tags: [Documents]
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
 *             required:
 *               - taskIds
 *             properties:
 *               taskIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of task IDs to unlink
 *     responses:
 *       200:
 *         description: Tasks unlinked successfully
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/tasks/unlink',
  requireAuth,
  requireOrgAccess,
  validateRequest(linkDocumentTasksSchema),
  async (req, res, next) => {
    try {
      const result = await documentService.unlinkDocumentFromTasks(
        req.params.id,
        req.body.taskIds,
        req.user!.orgId
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/tasks/extract:
 *   post:
 *     summary: Extract and create tasks from document sections
 *     tags: [Documents]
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
 *             required:
 *               - projectId
 *             properties:
 *               projectId:
 *                 type: string
 *                 description: Project ID where tasks will be created
 *               sectionIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Specific section IDs to extract tasks from (optional)
 *     responses:
 *       201:
 *         description: Tasks created successfully
 *       404:
 *         description: Document or project not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/tasks/extract',
  requireAuth,
  requireOrgAccess,
  validateRequest(extractTasksSchema),
  async (req, res, next) => {
    try {
      const result = await documentService.extractAndCreateTasks(
        req.params.id,
        req.body.projectId,
        req.body.sectionIds,
        req.user!.orgId,
        req.user!.id
      );

      res.status(201).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/sections/taskable:
 *   get:
 *     summary: Get document sections that can be converted to tasks
 *     tags: [Documents]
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
 *         description: Taskable sections with potential tasks
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id/sections/taskable', requireAuth, requireOrgAccess, async (req, res, next) => {
  try {
    const result = await documentService.getTaskableDocumentSections(
      req.params.id,
      req.user!.orgId
    );

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/documents/{id}/progress/sync:
 *   post:
 *     summary: Sync task progress with document
 *     tags: [Documents]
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
 *         description: Progress synced successfully
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.post('/:id/progress/sync', requireAuth, requireOrgAccess, async (req, res, next) => {
  try {
    const result = await documentService.syncTaskProgress(
      req.params.id,
      req.user!.orgId
    );

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/documents/bulk:
 *   post:
 *     summary: Bulk operations on documents
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - documentIds
 *               - operation
 *             properties:
 *               documentIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of document IDs
 *               operation:
 *                 type: string
 *                 enum: [delete, archive, publish, export]
 *               exportFormat:
 *                 type: string
 *                 enum: [pdf, docx, markdown, html]
 *                 description: Required when operation is export
 *     responses:
 *       200:
 *         description: Bulk operation completed
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/bulk',
  requireAuth,
  requireOrgAccess,
  validateRequest(bulkDocumentSchema),
  async (req, res, next) => {
    try {
      const result = await documentService.bulkOperation(
        req.body,
        req.user!.id,
        req.user!.orgId
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/{id}/export:
 *   post:
 *     summary: Export document in professional format with lightweight libraries
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - format
 *             properties:
 *               format:
 *                 type: string
 *                 enum: [pdf, docx, pptx]
 *               includeMetadata:
 *                 type: boolean
 *                 default: true
 *               includeBranding:
 *                 type: boolean
 *                 default: true
 *               includeVersionHistory:
 *                 type: boolean
 *                 default: false
 *               templateId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Document exported successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 result:
 *                   type: object
 *                   properties:
 *                     documentId:
 *                       type: string
 *                     filePath:
 *                       type: string
 *                     fileSize:
 *                       type: number
 *                     exportedAt:
 *                       type: string
 *       404:
 *         description: Document not found
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:id/export',
  requireAuth,
  requireOrgAccess,
  validateRequest(professionalExportSchema),
  async (req, res, next) => {
    try {
      const { DocumentExportService } = await import('./export-service.js');
      const exportService = new DocumentExportService(prisma);
      
      const result = await exportService.exportDocument(
        req.params.id,
        req.body.format,
        req.body,
        req.user!.orgId
      );

      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error || 'Export failed',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        });
      }

      res.json({
        success: true,
        result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Document export error:', error);
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/documents/batch-export:
 *   post:
 *     summary: Export multiple documents in batch
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - documentIds
 *               - format
 *             properties:
 *               documentIds:
 *                 type: array
 *                 items:
 *                   type: string
 *               format:
 *                 type: string
 *                 enum: [pdf, docx, pptx]
 *               includeMetadata:
 *                 type: boolean
 *                 default: true
 *               includeBranding:
 *                 type: boolean
 *                 default: true
 *               createArchive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       200:
 *         description: Documents exported successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 results:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       documentId:
 *                         type: string
 *                       filePath:
 *                         type: string
 *                       fileSize:
 *                         type: number
 *                       exportedAt:
 *                         type: string
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/batch-export',
  requireAuth,
  requireOrgAccess,
  validateRequest(batchExportSchema),
  async (req, res, next) => {
    try {
      const { DocumentExportService } = await import('./export-service');
      const exportService = new DocumentExportService(prisma);
      
      const results = await exportService.batchExport(
        req.body.documentIds,
        req.body.format,
        req.body,
        req.user!.orgId
      );

      res.json({
        success: true,
        results,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
