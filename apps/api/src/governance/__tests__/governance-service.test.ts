import { describe, it, expect, beforeEach, vi, Mock } from 'vitest';
import { GovernanceService } from '../service';
import { db } from '../../lib/db';
import { logger } from '../../lib/logger';

// Mock dependencies
vi.mock('../../lib/db');
vi.mock('../../lib/logger');

const mockDb = db as any;
const mockLogger = logger as any;

describe('GovernanceService', () => {
  let governanceService: GovernanceService;
  const mockOrgId = 'org-123';
  const mockUserId = 'user-123';

  beforeEach(() => {
    governanceService = new GovernanceService();
    vi.clearAllMocks();
    
    // Setup default mocks
    mockLogger.info = vi.fn();
    mockLogger.error = vi.fn();
  });

  describe('Policy Management', () => {
    it('should create a governance policy', async () => {
      const mockPolicy = {
        id: 'policy-123',
        name: 'BRD Approval Policy',
        description: 'Requires approval for all BRD documents',
        organizationId: mockOrgId,
        documentTypes: ['BRD'],
        requiresApproval: true,
        approvalWorkflow: {
          id: 'workflow-123',
          name: 'Standard Approval',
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

      mockDb.governancePolicy = {
        create: vi.fn().mockResolvedValue(mockPolicy)
      };

      const request = {
        name: 'BRD Approval Policy',
        description: 'Requires approval for all BRD documents',
        documentTypes: ['BRD'] as any,
        requiresApproval: true,
        approvalWorkflow: {
          name: 'Standard Approval',
          steps: [],
          parallelApproval: false,
          requireAllApprovers: true,
          escalationRules: []
        },
        complianceRules: []
      };

      const result = await governanceService.createPolicy(mockOrgId, request);

      expect(mockDb.governancePolicy.create).toHaveBeenCalledWith({
        data: {
          ...request,
          organizationId: mockOrgId,
          isActive: true
        }
      });
      expect(result).toEqual(mockPolicy);
      expect(mockLogger.info).toHaveBeenCalledWith('Governance policy created', {
        policyId: mockPolicy.id,
        orgId: mockOrgId
      });
    });

    it('should fetch governance policies for organization', async () => {
      const mockPolicies = [
        {
          id: 'policy-1',
          name: 'Policy 1',
          organizationId: mockOrgId
        },
        {
          id: 'policy-2',
          name: 'Policy 2',
          organizationId: mockOrgId
        }
      ];

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue(mockPolicies)
      };

      const result = await governanceService.getPolicies(mockOrgId);

      expect(mockDb.governancePolicy.findMany).toHaveBeenCalledWith({
        where: { organizationId: mockOrgId },
        orderBy: { createdAt: 'desc' }
      });
      expect(result).toEqual(mockPolicies);
    });

    it('should update a governance policy', async () => {
      const mockUpdatedPolicy = {
        id: 'policy-123',
        name: 'Updated Policy',
        organizationId: mockOrgId
      };

      mockDb.governancePolicy = {
        update: vi.fn().mockResolvedValue(mockUpdatedPolicy)
      };

      const updates = { name: 'Updated Policy' };
      const result = await governanceService.updatePolicy('policy-123', mockOrgId, updates);

      expect(mockDb.governancePolicy.update).toHaveBeenCalledWith({
        where: { id: 'policy-123', organizationId: mockOrgId },
        data: updates
      });
      expect(result).toEqual(mockUpdatedPolicy);
    });
  });

  describe('Template Management', () => {
    it('should create organization template', async () => {
      const mockTemplate = {
        id: 'template-123',
        name: 'BRD Template',
        type: 'BRD',
        organizationId: mockOrgId,
        version: '1.0.0',
        isDefault: false
      };

      mockDb.documentTemplate = {
        create: vi.fn().mockResolvedValue(mockTemplate)
      };

      const templateData = {
        name: 'BRD Template',
        type: 'BRD',
        structure: { sections: [] }
      };

      const result = await governanceService.createOrganizationTemplate(mockOrgId, templateData);

      expect(mockDb.documentTemplate.create).toHaveBeenCalledWith({
        data: {
          ...templateData,
          organizationId: mockOrgId,
          version: '1.0.0',
          isDefault: false
        }
      });
      expect(result).toEqual(mockTemplate);
    });

    it('should fetch organization templates', async () => {
      const mockTemplates = [
        { id: 'template-1', name: 'Template 1', type: 'BRD' },
        { id: 'template-2', name: 'Template 2', type: 'PRD' }
      ];

      mockDb.documentTemplate = {
        findMany: vi.fn().mockResolvedValue(mockTemplates)
      };

      const result = await governanceService.getOrganizationTemplates(mockOrgId);

      expect(mockDb.documentTemplate.findMany).toHaveBeenCalledWith({
        where: { organizationId: mockOrgId },
        orderBy: [
          { isDefault: 'desc' },
          { createdAt: 'desc' }
        ]
      });
      expect(result).toEqual(mockTemplates);
    });

    it('should version a template', async () => {
      const currentTemplate = {
        id: 'template-123',
        name: 'Original Template',
        version: '1.0.0',
        organizationId: mockOrgId,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const newTemplate = {
        id: 'template-456',
        name: 'Updated Template',
        version: '1.0.1',
        organizationId: mockOrgId
      };

      mockDb.documentTemplate = {
        findFirst: vi.fn().mockResolvedValue(currentTemplate),
        create: vi.fn().mockResolvedValue(newTemplate)
      };

      const changes = { name: 'Updated Template' };
      const result = await governanceService.versionTemplate('template-123', mockOrgId, changes);

      expect(mockDb.documentTemplate.findFirst).toHaveBeenCalledWith({
        where: { id: 'template-123', organizationId: mockOrgId }
      });
      expect(mockDb.documentTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Updated Template',
          version: '1.0.1',
          id: undefined
        })
      });
      expect(result).toEqual(newTemplate);
    });
  });

  describe('Approval Workflows', () => {
    it('should submit document for approval', async () => {
      const mockDocument = {
        id: 'doc-123',
        type: 'BRD',
        orgId: mockOrgId
      };

      const mockPolicy = {
        id: 'policy-123',
        requiresApproval: true,
        approvalWorkflow: {
          id: 'workflow-123',
          name: 'Standard Approval'
        }
      };

      const mockApproval = {
        id: 'approval-123',
        documentId: 'doc-123',
        status: 'submitted',
        submittedBy: mockUserId
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      mockDb.documentApproval = {
        create: vi.fn().mockResolvedValue(mockApproval)
      };

      const request = {
        documentId: 'doc-123',
        comments: 'Please review this document'
      };

      const result = await governanceService.submitForApproval(mockUserId, mockOrgId, request);

      expect(mockDb.document.findFirst).toHaveBeenCalledWith({
        where: { id: 'doc-123', orgId: mockOrgId }
      });
      expect(mockDb.documentApproval.create).toHaveBeenCalled();
      expect(result).toEqual(mockApproval);
    });

    it('should throw error when document not found', async () => {
      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(null)
      };

      const request = {
        documentId: 'nonexistent-doc'
      };

      await expect(
        governanceService.submitForApproval(mockUserId, mockOrgId, request)
      ).rejects.toThrow('Document not found');
    });

    it('should throw error when no approval workflow required', async () => {
      const mockDocument = {
        id: 'doc-123',
        type: 'BRD',
        orgId: mockOrgId
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([])
      };

      const request = {
        documentId: 'doc-123'
      };

      await expect(
        governanceService.submitForApproval(mockUserId, mockOrgId, request)
      ).rejects.toThrow('No approval workflow required for this document type');
    });
  });

  describe('Template Compliance', () => {
    it('should check template compliance', async () => {
      const mockDocument = {
        id: 'doc-123',
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction' }
          ]
        }
      };

      const mockTemplate = {
        id: 'template-123',
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Requirements', required: true }
          ]
        }
      };

      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue(mockTemplate)
      };

      mockDb.templateCompliance = {
        upsert: vi.fn().mockResolvedValue({})
      };

      const result = await governanceService.checkTemplateCompliance('doc-123', 'template-123');

      expect(result.complianceScore).toBeLessThan(100); // Should have deviations
      expect(result.deviations).toHaveLength(1); // Missing required section
      expect(result.deviations[0].deviationType).toBe('missing_section');
    });

    it('should return perfect compliance score for compliant document', async () => {
      const mockDocument = {
        id: 'doc-123',
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction' },
            { id: 'section-2', title: 'Requirements' }
          ]
        }
      };

      const mockTemplate = {
        id: 'template-123',
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Requirements', required: true }
          ]
        }
      };

      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue(mockTemplate)
      };

      mockDb.templateCompliance = {
        upsert: vi.fn().mockResolvedValue({})
      };

      const result = await governanceService.checkTemplateCompliance('doc-123', 'template-123');

      expect(result.complianceScore).toBe(100);
      expect(result.deviations).toHaveLength(0);
    });
  });

  describe('Governance Reports', () => {
    it('should generate compliance summary report', async () => {
      const result = await governanceService.generateGovernanceReport(
        mockOrgId,
        'compliance_summary',
        '2024-01-01',
        '2024-12-31'
      );

      expect(result.reportType).toBe('compliance_summary');
      expect(result.organizationId).toBe(mockOrgId);
      expect(result.period).toEqual({
        startDate: '2024-01-01',
        endDate: '2024-12-31'
      });
      expect(result.data).toHaveProperty('totalDocuments');
      expect(result.data).toHaveProperty('compliantDocuments');
    });

    it('should generate approval metrics report', async () => {
      const result = await governanceService.generateGovernanceReport(
        mockOrgId,
        'approval_metrics',
        '2024-01-01',
        '2024-12-31'
      );

      expect(result.reportType).toBe('approval_metrics');
      expect(result.data).toHaveProperty('totalApprovals');
      expect(result.data).toHaveProperty('averageApprovalTime');
    });

    it('should throw error for invalid report type', async () => {
      await expect(
        governanceService.generateGovernanceReport(
          mockOrgId,
          'invalid_report_type',
          '2024-01-01',
          '2024-12-31'
        )
      ).rejects.toThrow('Invalid report type');
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      mockDb.governancePolicy = {
        create: vi.fn().mockRejectedValue(new Error('Database error'))
      };

      const request = {
        name: 'Test Policy',
        description: 'Test',
        documentTypes: ['BRD'] as any,
        requiresApproval: true,
        approvalWorkflow: {
          name: 'Test Workflow',
          steps: [],
          parallelApproval: false,
          requireAllApprovers: true,
          escalationRules: []
        },
        complianceRules: []
      };

      await expect(
        governanceService.createPolicy(mockOrgId, request)
      ).rejects.toThrow('Failed to create governance policy');

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to create governance policy',
        expect.objectContaining({ orgId: mockOrgId })
      );
    });
  });
});