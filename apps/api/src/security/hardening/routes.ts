import { Router } from 'express';
import type { Request, Response } from 'express';
import { SecurityHardeningService } from './security-hardening-service';

const router = Router();
const securityService = new SecurityHardeningService();

// Mock middleware for now - in production, import from actual middleware files
const authMiddleware = (req: any, res: any, next: any) => {
  req.user = { id: 'user123', orgId: 'org123', email: 'test@example.com' };
  next();
};

const adminMiddleware = (req: any, res: any, next: any) => {
  next();
};

// Health check endpoint
router.get('/health', async (_req: Request, res: Response) => {
  try {
    const healthCheck = await securityService.performSecurityHealthCheck();
    res.json(healthCheck);
  } catch (error) {
    res.status(500).json({
      error: 'Security health check failed',
      message: error instanceof Error ? error instanceof Error ? error.message : 'Unknown error' : 'Unknown error'
    });
  }
});

// Security metrics (admin only)
router.get('/metrics', authMiddleware, adminMiddleware, async (_req: Request, res: Response) => {
  try {
    const metrics = securityService.getSecurityMetrics();
    res.json(metrics);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve security metrics',
      message: error instanceof Error ? error instanceof Error ? error.message : 'Unknown error' : 'Unknown error'
    });
  }
});

// BYOK configuration (admin only)
router.post('/byok/configure', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
  try {
    const { organizationId, keyId } = req.body;
    
    if (!organizationId || !keyId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'organizationId and keyId are required'
      });
    }

    await securityService.configureBYOK(organizationId, keyId);
    
    res.json({
      message: 'BYOK configuration successful',
      organizationId,
      keyId
    });
  } catch (error) {
    res.status(500).json({
      error: 'BYOK configuration failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Encrypt document
router.post('/encrypt/document', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { content, documentId } = req.body;
    const organizationId = req.user?.orgId || 'org123' || 'org123';

    if (!content || !organizationId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'content and organizationId are required'
      });
    }

    const encryptedDoc = await securityService.encryptDocument(organizationId, content, documentId);
    
    res.json({
      message: 'Document encrypted successfully',
      documentId: encryptedDoc.id,
      keyVersion: encryptedDoc.keyVersion
    });
  } catch (error) {
    res.status(500).json({
      error: 'Document encryption failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Decrypt document
router.post('/decrypt/document', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { encryptedDocument } = req.body;

    if (!encryptedDocument) {
      return res.status(400).json({
        error: 'Missing encrypted document',
        message: 'encryptedDocument is required'
      });
    }

    const decryptedContent = await securityService.decryptDocument(encryptedDocument);
    
    res.json({
      message: 'Document decrypted successfully',
      content: decryptedContent
    });
  } catch (error) {
    res.status(500).json({
      error: 'Document decryption failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Rotate encryption keys (admin only)
router.post('/encryption/rotate-keys', authMiddleware, adminMiddleware, async (req: Request, res: Response) => {
  try {
    const { organizationId } = req.body;

    if (!organizationId) {
      return res.status(400).json({
        error: 'Missing organizationId',
        message: 'organizationId is required'
      });
    }

    const result = await securityService.rotateEncryptionKeys(organizationId);
    
    res.json({
      message: 'Key rotation completed',
      ...result
    });
  } catch (error) {
    res.status(500).json({
      error: 'Key rotation failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Process AI prompt with DLP
router.post('/dlp/process-prompt', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { text, modelName } = req.body;
    const organizationId = req.user?.orgId || 'org123' || 'org123';

    if (!text || !organizationId) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'text and organizationId are required'
      });
    }

    const result = await securityService.processAIPrompt(text, organizationId, modelName);
    
    if (result.blocked) {
      return res.status(403).json({
        error: 'Request blocked by DLP',
        reason: result.reason,
        riskScore: result.riskScore
      });
    }

    res.json({
      message: 'Prompt processed successfully',
      maskedText: result.maskedText,
      detectedPII: result.detectedPII,
      riskScore: result.riskScore
    });
  } catch (error) {
    res.status(500).json({
      error: 'DLP processing failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Validate model compliance
router.post('/dlp/validate-model', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { modelName } = req.body;

    if (!modelName) {
      return res.status(400).json({
        error: 'Missing modelName',
        message: 'modelName is required'
      });
    }

    const validation = await securityService.validateModelCompliance(modelName);
    
    res.json(validation);
  } catch (error) {
    res.status(500).json({
      error: 'Model validation failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get DLP metrics
router.get('/dlp/metrics', authMiddleware, async (req: Request, res: Response) => {
  try {
    const organizationId = req.user?.orgId || 'org123' || 'org123';

    if (!organizationId) {
      return res.status(400).json({
        error: 'Missing organizationId',
        message: 'User must belong to an organization'
      });
    }

    const metrics = securityService.getDLPMetrics(organizationId);
    res.json(metrics);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve DLP metrics',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Run security audit (admin only)
router.post('/audit/run', authMiddleware, adminMiddleware, async (_req: Request, res: Response) => {
  try {
    const auditResult = await securityService.runSecurityAudit();
    
    res.json({
      message: 'Security audit completed',
      ...auditResult
    });
  } catch (error) {
    res.status(500).json({
      error: 'Security audit failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Run dependency audit (admin only)
router.post('/audit/dependencies', authMiddleware, adminMiddleware, async (_req: Request, res: Response) => {
  try {
    const auditResult = await securityService.runDependencyAudit();
    
    res.json({
      message: 'Dependency audit completed',
      ...auditResult
    });
  } catch (error) {
    res.status(500).json({
      error: 'Dependency audit failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Generate SBOM (admin only)
router.get('/audit/sbom', authMiddleware, adminMiddleware, async (_req: Request, res: Response) => {
  try {
    const sbom = await securityService.generateSBOM();
    
    res.json({
      message: 'SBOM generated successfully',
      sbom
    });
  } catch (error) {
    res.status(500).json({
      error: 'SBOM generation failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Create security incident
router.post('/incidents', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { title, description, severity, category, source } = req.body;

    if (!title || !description || !severity || !category) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'title, description, severity, and category are required'
      });
    }

    const incident = await securityService.createSecurityIncident(
      title,
      description,
      severity,
      category,
      source || 'user-report'
    );
    
    res.status(201).json({
      message: 'Security incident created',
      incident
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to create security incident',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Update security incident
router.put('/incidents/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const incident = await securityService.updateIncident(id, updates);
    
    if (!incident) {
      return res.status(404).json({
        error: 'Incident not found',
        message: `Incident ${id} does not exist`
      });
    }

    res.json({
      message: 'Incident updated successfully',
      incident
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to update incident',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Contain security incident
router.post('/incidents/:id/contain', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { actions } = req.body;
    const actor = req.user?.email || 'unknown' || 'unknown' || 'unknown';

    if (!actions || !Array.isArray(actions)) {
      return res.status(400).json({
        error: 'Missing containment actions',
        message: 'actions array is required'
      });
    }

    const success = await securityService.containIncident(id, actions, actor);
    
    if (!success) {
      return res.status(404).json({
        error: 'Incident not found',
        message: `Incident ${id} does not exist`
      });
    }

    res.json({
      message: 'Incident contained successfully',
      incidentId: id,
      actions
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to contain incident',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Collect forensic evidence
router.post('/incidents/:id/evidence', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { type, data } = req.body;

    if (!type || !data) {
      return res.status(400).json({
        error: 'Missing evidence data',
        message: 'type and data are required'
      });
    }

    await securityService.collectForensicEvidence(id, type, data);
    
    res.json({
      message: 'Forensic evidence collected',
      incidentId: id,
      evidenceType: type
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to collect evidence',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Generate incident report
router.get('/incidents/:id/report', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const report = await securityService.generateIncidentReport(id);
    
    res.json({
      message: 'Incident report generated',
      report
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to generate incident report',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// CSP violation report endpoint
router.post('/csp-report', (req: Request, res: Response) => {
  console.warn('CSP Violation Report:', {
    userAgent: req.get('User-Agent'),
    violation: req.body,
    timestamp: new Date().toISOString(),
    ip: req.ip
  });
  
  res.status(204).send();
});

// Perform maintenance (admin only)
router.post('/maintenance', authMiddleware, adminMiddleware, async (_req: Request, res: Response) => {
  try {
    await securityService.performMaintenance();
    
    res.json({
      message: 'Security maintenance completed successfully'
    });
  } catch (error) {
    res.status(500).json({
      error: 'Security maintenance failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;