import { Router } from 'express';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { createAuditMiddleware } from '../middleware/index';
import { templateService } from './service';
import {
  CreateTemplateSchema,
  UpdateTemplateSchema,
  CloneTemplateSchema,
  GetTemplatesQuerySchema,
  ValidateTemplateSchema,
} from './validation';

const router = Router();

// Apply authentication and organization access to all routes
router.use(requireAuth);
router.use(requireOrgAccess);

// GET /templates - Get all templates for organization
router.get('/', async (req, res) => {
  try {
    const query = GetTemplatesQuerySchema.parse(req.query);
    const orgId = req.user!.orgId;

    const templates = await templateService.getTemplates(orgId, {
      type: query.type,
      isDefault: query.isDefault,
      createdBy: query.createdBy,
    });

    res.json({
      templates,
      pagination: {
        page: query.page || 1,
        limit: query.limit || 20,
        total: templates.length,
        pages: Math.ceil(templates.length / (query.limit || 20)),
      },
    });
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_TEMPLATES_ERROR',
        message: 'Failed to fetch templates',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /templates/:id - Get specific template
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;

    const template = await templateService.getTemplate(id, orgId);

    if (!template) {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }

    res.json(template);
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_TEMPLATE_ERROR',
        message: 'Failed to fetch template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates - Create new template
router.post('/', async (req, res) => {
  try {
    const data = CreateTemplateSchema.parse(req.body);
    const orgId = req.user!.orgId;
    const createdBy = req.user!.userId;

    // Validate template structure
    const validation = templateService.validateTemplateStructure(data.structure, data.type);
    if (!validation.isValid) {
      return res.status(400).json({
        error: {
          code: 'INVALID_TEMPLATE_STRUCTURE',
          message: 'Template structure validation failed',
          details: validation.errors,
        },
      });
    }

    const template = await templateService.createTemplate(data, orgId, createdBy);

    res.status(201).json(template);
  } catch (error) {
    console.error('Error creating template:', error);
    if (error instanceof Error && error.message.includes('validation')) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: error.message,
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'CREATE_TEMPLATE_ERROR',
        message: 'Failed to create template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// PUT /templates/:id - Update template
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = UpdateTemplateSchema.parse(req.body);
    const orgId = req.user!.orgId;
    const updatedBy = req.user!.userId;

    // Validate template structure if provided
    if (data.structure) {
      const currentTemplate = await templateService.getTemplate(id, orgId);
      if (!currentTemplate) {
        return res.status(404).json({
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: 'Template not found',
          },
        });
      }

      const validation = templateService.validateTemplateStructure(data.structure, currentTemplate.type);
      if (!validation.isValid) {
        return res.status(400).json({
          error: {
            code: 'INVALID_TEMPLATE_STRUCTURE',
            message: 'Template structure validation failed',
            details: validation.errors,
          },
        });
      }
    }

    const template = await templateService.updateTemplate(id, data, orgId, updatedBy);

    res.json(template);
  } catch (error) {
    console.error('Error updating template:', error);
    if (error instanceof Error && error.message === 'Template not found') {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'UPDATE_TEMPLATE_ERROR',
        message: 'Failed to update template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// DELETE /templates/:id - Delete template
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;

    await templateService.deleteTemplate(id, orgId);

    res.status(204).send();
  } catch (error) {
    console.error('Error deleting template:', error);
    if (error instanceof Error) {
      if (error.message === 'Template not found') {
        return res.status(404).json({
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: 'Template not found',
          },
        });
      }
      if (error.message.includes('Cannot delete template')) {
        return res.status(409).json({
          error: {
            code: 'TEMPLATE_IN_USE',
            message: error.message,
          },
        });
      }
    }
    res.status(500).json({
      error: {
        code: 'DELETE_TEMPLATE_ERROR',
        message: 'Failed to delete template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/:id/clone - Clone template
router.post('/:id/clone', async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = CloneTemplateSchema.parse(req.body);
    const orgId = req.user!.orgId;
    const createdBy = req.user!.userId;

    const clonedTemplate = await templateService.cloneTemplate(id, name, orgId, createdBy);

    res.status(201).json(clonedTemplate);
  } catch (error) {
    console.error('Error cloning template:', error);
    if (error instanceof Error && error.message === 'Template not found') {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'CLONE_TEMPLATE_ERROR',
        message: 'Failed to clone template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/validate - Validate template structure
router.post('/validate', async (req, res) => {
  try {
    const { structure, type } = ValidateTemplateSchema.parse(req.body);

    const validation = templateService.validateTemplateStructure(structure, type);

    res.json(validation);
  } catch (error) {
    console.error('Error validating template:', error);
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid validation request',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /templates/:id/inheritance - Get template inheritance chain
router.get('/:id/inheritance', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;

    const inheritance = await templateService.getTemplateInheritance(id, orgId);

    res.json({ inheritance });
  } catch (error) {
    console.error('Error fetching template inheritance:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_INHERITANCE_ERROR',
        message: 'Failed to fetch template inheritance',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/:id/apply-branding - Apply organization branding to template
router.post('/:id/apply-branding', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;
    const updatedBy = req.user!.userId;

    const template = await templateService.applyBrandingToTemplate(id, orgId, updatedBy);

    res.json(template);
  } catch (error) {
    console.error('Error applying branding to template:', error);
    if (error instanceof Error && error.message === 'Template not found') {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'APPLY_BRANDING_ERROR',
        message: 'Failed to apply branding to template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/refresh-branding - Refresh all templates with current branding
router.post('/refresh-branding', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    const updatedBy = req.user!.userId;

    const templates = await templateService.refreshAllTemplatesWithBranding(orgId, updatedBy);

    res.json({
      message: 'Templates refreshed with current branding',
      updatedCount: templates.length,
      templates,
    });
  } catch (error) {
    console.error('Error refreshing templates with branding:', error);
    res.status(500).json({
      error: {
        code: 'REFRESH_BRANDING_ERROR',
        message: 'Failed to refresh templates with branding',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /templates/:id/versions - Get template version history
router.get('/:id/versions', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;

    const versions = await templateService.getTemplateVersions(id, orgId);

    res.json({ versions });
  } catch (error) {
    console.error('Error fetching template versions:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_VERSIONS_ERROR',
        message: 'Failed to fetch template versions',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/:id/rollback - Rollback template to previous version
router.post('/:id/rollback', async (req, res) => {
  try {
    const { id } = req.params;
    const { versionId } = req.body;
    const orgId = req.user!.orgId;
    const rolledBackBy = req.user!.userId;

    if (!versionId) {
      return res.status(400).json({
        error: {
          code: 'MISSING_VERSION_ID',
          message: 'Version ID is required for rollback',
        },
      });
    }

    const template = await templateService.rollbackTemplate(id, versionId, orgId, rolledBackBy);

    res.json({
      message: 'Template rolled back successfully',
      template,
    });
  } catch (error) {
    console.error('Error rolling back template:', error);
    if (error instanceof Error) {
      if (error.message === 'Template not found' || error.message === 'Version not found') {
        return res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: error.message,
          },
        });
      }
    }
    res.status(500).json({
      error: {
        code: 'ROLLBACK_ERROR',
        message: 'Failed to rollback template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /templates/:id/analytics - Get template usage analytics
router.get('/:id/analytics', async (req, res) => {
  try {
    const { id } = req.params;
    const orgId = req.user!.orgId;

    const analytics = await templateService.getTemplateUsageAnalytics(id, orgId);

    res.json(analytics);
  } catch (error) {
    console.error('Error fetching template analytics:', error);
    if (error instanceof Error && error.message === 'Template not found') {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'FETCH_ANALYTICS_ERROR',
        message: 'Failed to fetch template analytics',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /templates/:id/export - Export template with branding
router.get('/:id/export', async (req, res) => {
  try {
    const { id } = req.params;
    const { format = 'json' } = req.query;
    const orgId = req.user!.orgId;

    if (format !== 'json' && format !== 'yaml') {
      return res.status(400).json({
        error: {
          code: 'INVALID_FORMAT',
          message: 'Format must be json or yaml',
        },
      });
    }

    const exportData = await templateService.exportTemplateWithBranding(
      id,
      orgId,
      format as 'json' | 'yaml'
    );

    const template = await templateService.getTemplate(id, orgId);
    const filename = `${template?.name.replace(/[^a-zA-Z0-9]/g, '_')}_template.${format}`;

    res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/yaml');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(exportData);
  } catch (error) {
    console.error('Error exporting template:', error);
    if (error instanceof Error && error.message === 'Template not found') {
      return res.status(404).json({
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'EXPORT_ERROR',
        message: 'Failed to export template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /templates/import - Import template with branding
router.post('/import', async (req, res) => {
  try {
    const { exportData, applyBranding = true, overrideName } = req.body;
    const orgId = req.user!.orgId;
    const importedBy = req.user!.userId;

    if (!exportData) {
      return res.status(400).json({
        error: {
          code: 'MISSING_EXPORT_DATA',
          message: 'Export data is required',
        },
      });
    }

    const template = await templateService.importTemplateWithBranding(
      exportData,
      orgId,
      importedBy,
      {
        applyBranding,
        overrideName,
      }
    );

    res.status(201).json({
      message: 'Template imported successfully',
      template,
    });
  } catch (error) {
    console.error('Error importing template:', error);
    if (error instanceof Error && error.message.includes('Invalid template')) {
      return res.status(400).json({
        error: {
          code: 'INVALID_TEMPLATE_DATA',
          message: error.message,
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'IMPORT_ERROR',
        message: 'Failed to import template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

export default router;
