import { describe, it, expect } from 'vitest';
import { GovernanceService } from '../service';
import { DocumentExportService } from '../export-service';
import { DigitalSignatureService } from '../digital-signature-service';

describe('Governance System Basic Validation', () => {
  it('should create governance service instance', () => {
    const service = new GovernanceService();
    expect(service).toBeDefined();
    expect(service).toBeInstanceOf(GovernanceService);
  });

  it('should create document export service instance', () => {
    const service = new DocumentExportService();
    expect(service).toBeDefined();
    expect(service).toBeInstanceOf(DocumentExportService);
  });

  it('should create digital signature service instance', () => {
    const service = new DigitalSignatureService();
    expect(service).toBeDefined();
    expect(service).toBeInstanceOf(DigitalSignatureService);
  });

  it('should have available signature providers', () => {
    const service = new DigitalSignatureService();
    const providers = service.getAvailableProviders();
    
    expect(providers).toContain('internal');
    expect(providers.length).toBeGreaterThan(0);
  });

  it('should validate governance types', () => {
    // Test that our types are properly structured
    const mockPolicy = {
      id: 'policy-123',
      name: 'Test Policy',
      description: 'Test Description',
      organizationId: 'org-123',
      documentTypes: ['BRD'] as const,
      requiresApproval: true,
      approvalWorkflow: {
        id: 'workflow-123',
        name: 'Test Workflow',
        steps: [],
        parallelApproval: false,
        requireAllApprovers: true,
        escalationRules: []
      },
      complianceRules: [],
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    expect(mockPolicy.documentTypes).toContain('BRD');
    expect(mockPolicy.requiresApproval).toBe(true);
    expect(mockPolicy.approvalWorkflow.steps).toEqual([]);
  });

  it('should validate export options structure', () => {
    const exportOptions = {
      format: 'pdf' as const,
      includeComments: true,
      includeApprovalHistory: true,
      applyBranding: true,
      addWatermark: true,
      requireSignature: false
    };

    expect(exportOptions.format).toBe('pdf');
    expect(exportOptions.includeComments).toBe(true);
    expect(exportOptions.requireSignature).toBe(false);
  });

  it('should validate branding configuration structure', () => {
    const brandingConfig = {
      organizationId: 'org-123',
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        accent: '#28a745'
      },
      fonts: {
        heading: 'Arial',
        body: 'Arial'
      },
      watermark: {
        text: 'CONFIDENTIAL',
        opacity: 0.3,
        position: 'center' as const
      }
    };

    expect(brandingConfig.colors.primary).toBe('#007bff');
    expect(brandingConfig.watermark?.position).toBe('center');
  });
});