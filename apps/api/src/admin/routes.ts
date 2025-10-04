import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireAdmin } from '../auth/middleware.js';
import { ApiTokenService } from './service.js';
import { 
  createApiTokenSchema, 
  updateApiTokenSchema, 
  listApiTokensSchema, 
  apiTokenParamsSchema,
  API_PERMISSIONS 
} from './validation.js';
import { validateRequest } from '../middleware/validation.js';

export function createAdminRoutes(prisma: PrismaClient) {
  const router = Router();
  const tokenService = new ApiTokenService(prisma);

  /**
   * Create standardized error response
   */
  function createErrorResponse(code: string, message: string, req: any) {
    return {
      error: {
        code,
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    };
  }

  /**
   * GET /admin/tokens - List API tokens
   */
  router.get('/tokens', 
    requireAuth,
    requireAdmin,
    validateRequest({ query: listApiTokensSchema }),
    async (req, res) => {
      try {
        const { page, limit, search } = req.query as any;
        const orgId = req.user!.orgId;

        const result = await tokenService.listTokens(orgId, { page, limit, search });

        res.json({
          success: true,
          data: result,
        });
      } catch (error) {
        console.error('List API tokens error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to list API tokens',
          req
        ));
      }
    }
  );

  /**
   * POST /admin/tokens - Create new API token
   */
  router.post('/tokens',
    requireAuth,
    requireAdmin,
    validateRequest({ body: createApiTokenSchema }),
    async (req, res) => {
      try {
        const orgId = req.user!.orgId;
        const tokenData = req.body;

        // Validate permissions
        const invalidPermissions = tokenData.permissions.filter(
          (perm: string) => !API_PERMISSIONS.includes(perm as any)
        );

        if (invalidPermissions.length > 0) {
          return res.status(400).json(createErrorResponse(
            'INVALID_PERMISSIONS',
            `Invalid permissions: ${invalidPermissions.join(', ')}`,
            req
          ));
        }

        const token = await tokenService.createToken(orgId, tokenData);

        res.status(201).json({
          success: true,
          data: token,
          message: 'API token created successfully. Save the token value as it will not be shown again.',
        });
      } catch (error) {
        console.error('Create API token error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to create API token',
          req
        ));
      }
    }
  );

  /**
   * GET /admin/tokens/:tokenId - Get specific API token
   */
  router.get('/tokens/:tokenId',
    requireAuth,
    requireAdmin,
    validateRequest({ params: apiTokenParamsSchema }),
    async (req, res) => {
      try {
        const { tokenId } = req.params;
        const orgId = req.user!.orgId;

        const token = await tokenService.getToken(orgId, tokenId);

        if (!token) {
          return res.status(404).json(createErrorResponse(
            'TOKEN_NOT_FOUND',
            'API token not found',
            req
          ));
        }

        res.json({
          success: true,
          data: token,
        });
      } catch (error) {
        console.error('Get API token error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to get API token',
          req
        ));
      }
    }
  );

  /**
   * PUT /admin/tokens/:tokenId - Update API token
   */
  router.put('/tokens/:tokenId',
    requireAuth,
    requireAdmin,
    validateRequest({ 
      params: apiTokenParamsSchema,
      body: updateApiTokenSchema 
    }),
    async (req, res) => {
      try {
        const { tokenId } = req.params;
        const orgId = req.user!.orgId;
        const updateData = req.body;

        // Validate permissions if provided
        if (updateData.permissions) {
          const invalidPermissions = updateData.permissions.filter(
            (perm: string) => !API_PERMISSIONS.includes(perm as any)
          );

          if (invalidPermissions.length > 0) {
            return res.status(400).json(createErrorResponse(
              'INVALID_PERMISSIONS',
              `Invalid permissions: ${invalidPermissions.join(', ')}`,
              req
            ));
          }
        }

        const token = await tokenService.updateToken(orgId, tokenId, updateData);

        if (!token) {
          return res.status(404).json(createErrorResponse(
            'TOKEN_NOT_FOUND',
            'API token not found',
            req
          ));
        }

        res.json({
          success: true,
          data: token,
          message: 'API token updated successfully',
        });
      } catch (error) {
        console.error('Update API token error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to update API token',
          req
        ));
      }
    }
  );

  /**
   * DELETE /admin/tokens/:tokenId - Delete API token
   */
  router.delete('/tokens/:tokenId',
    requireAuth,
    requireAdmin,
    validateRequest({ params: apiTokenParamsSchema }),
    async (req, res) => {
      try {
        const { tokenId } = req.params;
        const orgId = req.user!.orgId;

        const deleted = await tokenService.deleteToken(orgId, tokenId);

        if (!deleted) {
          return res.status(404).json(createErrorResponse(
            'TOKEN_NOT_FOUND',
            'API token not found',
            req
          ));
        }

        res.json({
          success: true,
          message: 'API token deleted successfully',
        });
      } catch (error) {
        console.error('Delete API token error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to delete API token',
          req
        ));
      }
    }
  );

  /**
   * GET /admin/tokens/:tokenId/usage - Get token usage statistics
   */
  router.get('/tokens/:tokenId/usage',
    requireAuth,
    requireAdmin,
    validateRequest({ params: apiTokenParamsSchema }),
    async (req, res) => {
      try {
        const { tokenId } = req.params;
        const orgId = req.user!.orgId;

        const usage = await tokenService.getTokenUsage(orgId, tokenId);

        if (!usage) {
          return res.status(404).json(createErrorResponse(
            'TOKEN_NOT_FOUND',
            'API token not found',
            req
          ));
        }

        res.json({
          success: true,
          data: usage,
        });
      } catch (error) {
        console.error('Get token usage error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to get token usage',
          req
        ));
      }
    }
  );

  /**
   * GET /admin/permissions - List available API permissions
   */
  router.get('/permissions',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        res.json({
          success: true,
          data: {
            permissions: API_PERMISSIONS,
            descriptions: {
              'read:tasks': 'Read access to tasks',
              'write:tasks': 'Create, update, and delete tasks',
              'read:projects': 'Read access to projects and boards',
              'write:projects': 'Create, update, and delete projects and boards',
              'read:organizations': 'Read organization information',
              'write:organizations': 'Update organization settings',
              'read:comments': 'Read task comments',
              'write:comments': 'Create, update, and delete comments',
              'read:files': 'Download file attachments',
              'write:files': 'Upload and delete file attachments',
              'read:reports': 'Access reporting endpoints',
              'admin:tokens': 'Manage API tokens (admin only)',
            },
          },
        });
      } catch (error) {
        console.error('Get permissions error:', error);
        res.status(500).json(createErrorResponse(
          'INTERNAL_ERROR',
          'Failed to get permissions',
          req
        ));
      }
    }
  );

  return router;
}

export default createAdminRoutes;
