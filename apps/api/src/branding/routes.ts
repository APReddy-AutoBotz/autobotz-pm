import { Router } from 'express';
import { requireAuth, requireOrgAccess } from '../auth/middleware';
import { brandingService } from './service';
import {
  CreateBrandingSchema,
  UpdateBrandingSchema,
  ValidateColorsSchema,
  GenerateCSSSchema,
  ApplyBrandingSchema,
  ExportBrandingSchema,
  ColorPalettes,
  FontCombinations,
} from './validation';

const router = Router();

// Apply authentication and organization access to all routes
router.use(requireAuth);
router.use(requireOrgAccess);

// GET /branding - Get organization branding
router.get('/', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    const branding = await brandingService.getBranding(orgId);

    if (!branding) {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }

    res.json(branding);
  } catch (error) {
    console.error('Error fetching branding:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_BRANDING_ERROR',
        message: 'Failed to fetch branding',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /branding - Create or update organization branding
router.post('/', async (req, res) => {
  try {
    const data = CreateBrandingSchema.parse(req.body);
    const orgId = req.user!.orgId;

    // Validate colors
    const colorValidation = brandingService.validateColors(data.colors);
    if (!colorValidation.isValid) {
      return res.status(400).json({
        error: {
          code: 'INVALID_COLORS',
          message: 'Color validation failed',
          details: colorValidation.errors,
        },
      });
    }

    const branding = await brandingService.setBranding(orgId, data);

    res.status(201).json(branding);
  } catch (error) {
    console.error('Error creating branding:', error);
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
        code: 'CREATE_BRANDING_ERROR',
        message: 'Failed to create branding',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// PUT /branding - Update organization branding
router.put('/', async (req, res) => {
  try {
    const data = UpdateBrandingSchema.parse(req.body);
    const orgId = req.user!.orgId;

    // Validate colors if provided
    if (data.colors) {
      const currentBranding = await brandingService.getBranding(orgId);
      if (!currentBranding) {
        return res.status(404).json({
          error: {
            code: 'BRANDING_NOT_FOUND',
            message: 'Organization branding not found',
          },
        });
      }

      const mergedColors = { ...currentBranding.colors, ...data.colors };
      const colorValidation = brandingService.validateColors(mergedColors);
      if (!colorValidation.isValid) {
        return res.status(400).json({
          error: {
            code: 'INVALID_COLORS',
            message: 'Color validation failed',
            details: colorValidation.errors,
          },
        });
      }
    }

    const branding = await brandingService.updateBranding(orgId, data);

    res.json(branding);
  } catch (error) {
    console.error('Error updating branding:', error);
    if (error instanceof Error && error.message === 'Branding not found') {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }
    res.status(500).json({
      error: {
        code: 'UPDATE_BRANDING_ERROR',
        message: 'Failed to update branding',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /branding/validate-colors - Validate color palette
router.post('/validate-colors', async (req, res) => {
  try {
    const { colors } = ValidateColorsSchema.parse(req.body);

    const validation = brandingService.validateColors(colors);

    res.json(validation);
  } catch (error) {
    console.error('Error validating colors:', error);
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid color validation request',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/css - Generate CSS variables from branding
router.get('/css', async (req, res) => {
  try {
    const { format = 'css' } = GenerateCSSSchema.parse(req.query);
    const orgId = req.user!.orgId;

    const branding = await brandingService.getBranding(orgId);
    if (!branding) {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }

    const css = brandingService.generateCSSVariables(branding);

    res.setHeader('Content-Type', 'text/css');
    res.send(css);
  } catch (error) {
    console.error('Error generating CSS:', error);
    res.status(500).json({
      error: {
        code: 'GENERATE_CSS_ERROR',
        message: 'Failed to generate CSS',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// POST /branding/apply-to-template - Apply branding to template styling
router.post('/apply-to-template', async (req, res) => {
  try {
    const { templateStyling, includeLogo = true, includeCompanyInfo = true } = 
      ApplyBrandingSchema.parse(req.body);
    const orgId = req.user!.orgId;

    const brandedStyling = await brandingService.applyBrandingToTemplate(
      orgId,
      templateStyling
    );

    res.json({
      styling: brandedStyling,
      applied: true,
    });
  } catch (error) {
    console.error('Error applying branding to template:', error);
    res.status(500).json({
      error: {
        code: 'APPLY_BRANDING_ERROR',
        message: 'Failed to apply branding to template',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/header - Generate document header HTML
router.get('/header', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    const branding = await brandingService.getBranding(orgId);

    if (!branding) {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }

    const header = brandingService.generateDocumentHeader(branding);

    res.json({
      html: header,
      css: brandingService.generateCSSVariables(branding),
    });
  } catch (error) {
    console.error('Error generating header:', error);
    res.status(500).json({
      error: {
        code: 'GENERATE_HEADER_ERROR',
        message: 'Failed to generate document header',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/footer - Generate document footer HTML
router.get('/footer', async (req, res) => {
  try {
    const orgId = req.user!.orgId;
    const branding = await brandingService.getBranding(orgId);

    if (!branding) {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }

    const footer = brandingService.generateDocumentFooter(branding);

    res.json({
      html: footer,
      css: brandingService.generateCSSVariables(branding),
    });
  } catch (error) {
    console.error('Error generating footer:', error);
    res.status(500).json({
      error: {
        code: 'GENERATE_FOOTER_ERROR',
        message: 'Failed to generate document footer',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/palettes - Get predefined color palettes
router.get('/palettes', async (req, res) => {
  try {
    res.json({
      palettes: ColorPalettes,
    });
  } catch (error) {
    console.error('Error fetching palettes:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_PALETTES_ERROR',
        message: 'Failed to fetch color palettes',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/fonts - Get predefined font combinations
router.get('/fonts', async (req, res) => {
  try {
    res.json({
      fonts: FontCombinations,
    });
  } catch (error) {
    console.error('Error fetching fonts:', error);
    res.status(500).json({
      error: {
        code: 'FETCH_FONTS_ERROR',
        message: 'Failed to fetch font combinations',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

// GET /branding/export - Export branding configuration
router.get('/export', async (req, res) => {
  try {
    const { format = 'json', includeDefaults = false } = 
      ExportBrandingSchema.parse(req.query);
    const orgId = req.user!.orgId;

    const branding = await brandingService.getBranding(orgId);
    if (!branding) {
      return res.status(404).json({
        error: {
          code: 'BRANDING_NOT_FOUND',
          message: 'Organization branding not found',
        },
      });
    }

    let exportData: any;
    let contentType: string;
    let filename: string;

    switch (format) {
      case 'css':
        exportData = brandingService.generateCSSVariables(branding);
        contentType = 'text/css';
        filename = `branding-${orgId}.css`;
        break;
      case 'scss':
        // Convert CSS variables to SCSS variables
        exportData = brandingService.generateCSSVariables(branding)
          .replace(/:root\s*{/, '')
          .replace(/}$/, '')
          .replace(/--brand-/g, '$brand-')
          .replace(/;/g, ';');
        contentType = 'text/scss';
        filename = `branding-${orgId}.scss`;
        break;
      case 'json':
      default:
        exportData = includeDefaults ? branding : {
          colors: branding.colors,
          typography: branding.typography,
          companyInfo: branding.companyInfo,
          logo: branding.logo,
        };
        contentType = 'application/json';
        filename = `branding-${orgId}.json`;
        break;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    if (format === 'json') {
      res.json(exportData);
    } else {
      res.send(exportData);
    }
  } catch (error) {
    console.error('Error exporting branding:', error);
    res.status(500).json({
      error: {
        code: 'EXPORT_BRANDING_ERROR',
        message: 'Failed to export branding',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

export default router;
