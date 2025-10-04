import { Router } from 'express';
import { requireAuth, requireAdmin, requireOrgAccess } from '../auth/middleware';
import { organizationService } from './service';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  updateOrganizationSettingsSchema,
  getMembersQuerySchema
} from './validation';

const router = Router();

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
 * POST /organizations
 * Create a new organization
 */
router.post('/', requireAuth, async (req, res) => {
  try {
    const validatedData = createOrganizationSchema.parse(req.body);
    const organization = await organizationService.createOrganization(validatedData, req.user?.userId);
    
    res.status(201).json(organization);
  } catch (error) {
    if (error instanceof Error) {
      res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to create organization', req));
    }
  }
});

/**
 * GET /organizations/current/members
 * Get members of the current user's organization
 */
router.get('/current/members', requireAuth, async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    const members = await organizationService.getOrganizationMembers(orgId);
    
    res.json({
      success: true,
      data: members
    });
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json(createErrorResponse('MEMBERS_FETCH_ERROR', error.message, req));
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get organization members', req));
    }
  }
});

/**
 * GET /organizations/:orgId
 * Get organization details
 */
router.get('/:orgId', requireAuth, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    const organization = await organizationService.getOrganization(orgId, req.user!.orgId);
    
    res.json(organization);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Organization not found') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get organization', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get organization', req));
    }
  }
});

/**
 * PUT /organizations/:orgId
 * Update organization
 */
router.put('/:orgId', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    const validatedData = updateOrganizationSchema.parse(req.body);
    const organization = await organizationService.updateOrganization(orgId, validatedData, req.user!.orgId);
    
    res.json(organization);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update organization', req));
    }
  }
});

/**
 * DELETE /organizations/:orgId
 * Delete organization
 */
router.delete('/:orgId', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    await organizationService.deleteOrganization(orgId, req.user!.orgId);
    
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else if (error.message === 'Cannot delete organization with existing projects') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete organization', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to delete organization', req));
    }
  }
});

/**
 * GET /organizations/:orgId/members
 * Get organization members
 */
router.get('/:orgId/members', requireAuth, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    const query = getMembersQuerySchema.parse(req.query);
    const result = await organizationService.getMembers(orgId, query, req.user!.orgId);
    
    res.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to get members', req));
    }
  }
});

/**
 * POST /organizations/:orgId/members
 * Invite a new member
 */
router.post('/:orgId/members', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    const validatedData = inviteMemberSchema.parse(req.body);
    const result = await organizationService.inviteMember(orgId, validatedData, req.user!.orgId);
    
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'User with this email already exists') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to invite member', req));
    }
  }
});

/**
 * PUT /organizations/:orgId/members/:userId
 * Update member role
 */
router.put('/:orgId/members/:userId', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId, userId } = req.params;
    
    // Prevent users from changing their own role
    if (userId === req.user!.userId) {
      res.status(403).json(createErrorResponse('FORBIDDEN', 'Cannot change your own role', req));
      return;
    }
    
    const validatedData = updateMemberRoleSchema.parse(req.body);
    const user = await organizationService.updateMemberRole(orgId, userId, validatedData, req.user!.orgId);
    
    res.json(user);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'User not found in this organization') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update member role', req));
    }
  }
});

/**
 * DELETE /organizations/:orgId/members/:userId
 * Remove member from organization
 */
router.delete('/:orgId/members/:userId', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId, userId } = req.params;
    
    // Prevent users from removing themselves
    if (userId === req.user!.userId) {
      res.status(403).json(createErrorResponse('FORBIDDEN', 'Cannot remove yourself from the organization', req));
      return;
    }
    
    await organizationService.removeMember(orgId, userId, req.user!.orgId);
    
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'User not found in this organization') {
        res.status(404).json(createErrorResponse('NOT_FOUND', error.message, req));
      } else if (error.message === 'Cannot remove the last admin from the organization') {
        res.status(409).json(createErrorResponse('CONFLICT', error.message, req));
      } else if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to remove member', req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to remove member', req));
    }
  }
});

/**
 * PUT /organizations/:orgId/settings
 * Update organization settings
 */
router.put('/:orgId/settings', requireAuth, requireAdmin, requireOrgAccess, async (req, res) => {
  try {
    const { orgId } = req.params;
    const validatedData = updateOrganizationSettingsSchema.parse(req.body);
    const organization = await organizationService.updateSettings(orgId, validatedData, req.user!.orgId);
    
    res.json(organization);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Access denied to this organization') {
        res.status(403).json(createErrorResponse('FORBIDDEN', error.message, req));
      } else {
        res.status(400).json(createErrorResponse('VALIDATION_ERROR', error.message, req));
      }
    } else {
      res.status(500).json(createErrorResponse('INTERNAL_ERROR', 'Failed to update settings', req));
    }
  }
});

export default router;
