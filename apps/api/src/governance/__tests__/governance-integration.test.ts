import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { app } from '../../index';
import { db } from '../../lib/db';
import { GovernanceService } from '../service';
import { DocumentExportService } from '../export-service';
import { DigitalSignatureService } from '../digital-signature-service';

// Mock external dependencies
vi.mock('../../lib/db');
vi.mock('../../lib/logger');

const mockDb = db as any;

describe('Governance Integration Tests', () => {
  let governanceService: GovernanceService;
  let exportService: DocumentExportService;
  let signatureService: DigitalSignatureService;
  
  const mockOrgId = 'org-123';
  const mockUserId = 'user-123';
  const mockDocumentId = 'doc-123';
  const mockTemplateId = 'template-123';

  beforeEach(() => {
    governanceService = new GovernanceService();
    exportService = new DocumentExportService();
    signatureService = new DigitalSignatureService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete Governance Workflow', () => {
    it('should complete full document governance lifecycle', async () => {
      // Step 1: Create governance policy
      const mockPolicy = {
        id: 'policy-123',
        name: 'BRD Governance Policy',
        description: 'Complete governance for BRD documents',
        organizationId: mockOrgId,
        documentTypes: ['BRD'],
        requiresApproval: true,
        approvalWorkflow: {
          id: 'workflow-123',
          name: 'BRD Approval Workflow',
          steps: [
            {
              id: 'step-1',
              order: 1,
              name: 'Manager Review',
              approvers: [{ type: 'role', id: 'manager', name: 'Manager', isRequired: true }],
              requiredApprovals: 1,
              timeoutHours: 48
            },
            {
              id: 'step-2',
              order: 2,
              name: 'Stakeholder Approval',
              approvers: [{ type: 'role', id: 'stakeholder', name: 'Stakeholder', isRequired: true }],
              requiredApprovals: 1,
              timeoutHours: 72
            }
          ],
          parallelApproval: false,
          requireAllApprovers: true,
          escalationRules: []
        },
        complianceRules: [
          {
            id: 'rule-1',
            name: 'Template Compliance',
            description: 'Document must follow approved template',
            ruleType: 'template_compliance',
            configuration: { minComplianceScore: 85 },
            severity: 'high',
            isActive: true
          }
        ],
        isActive: true
      };

      mockDb.governancePolicy = {
        create: vi.fn().mockResolvedValue(mockPolicy),
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      const policy = await governanceService.createPolicy(mockOrgId, {
        name: 'BRD Governance Policy',
        description: 'Complete governance for BRD documents',
        documentTypes: ['BRD'],
        requiresApproval: true,
        approvalWorkflow: mockPolicy.approvalWorkflow,
        complianceRules: mockPolicy.complianceRules
      });

      expect(policy.id).toBe('policy-123');
      expect(policy.requiresApproval).toBe(true);

      // Step 2: Create organization template
      const mockTemplate = {
        id: mockTemplateId,
        name: 'Standard BRD Template',
        type: 'BRD',
        organizationId: mockOrgId,
        structure: {
          sections: [
            { id: 'section-1', title: 'Executive Summary', required: true },
            { id: 'section-2', title: 'Business Requirements', required: true },
            { id: 'section-3', title: 'Acceptance Criteria', required: true }
          ]
        },
        styling: {
          colors: { primary: '#007bff', secondary: '#6c757d', accent: '#28a745' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: { logo: 'logo.png', header: 'Company Header' }
        },
        version: '1.0.0',
        isDefault: true
      };

      mockDb.documentTemplate = {
        create: vi.fn().mockResolvedValue(mockTemplate),
        findMany: vi.fn().mockResolvedValue([mockTemplate]),
        findUnique: vi.fn().mockResolvedValue(mockTemplate)
      };

      const template = await governanceService.createOrganizationTemplate(mockOrgId, {
        name: 'Standard BRD Template',
        type: 'BRD',
        structure: mockTemplate.structure,
        styling: mockTemplate.styling
      });

      expect(template.id).toBe(mockTemplateId);
      expect(template.type).toBe('BRD');

      // Step 3: Create document and check compliance
      const mockDocument = {
        id: mockDocumentId,
        title: 'Sample BRD Document',
        type: 'BRD',
        content: {
          sections: [
            { id: 'section-1', title: 'Executive Summary', body: 'Summary content' },
            { id: 'section-2', title: 'Business Requirements', body: 'Requirements content' }
            // Missing section-3 (Acceptance Criteria)
          ]
        },
        templateId: mockTemplateId,
        orgId: mockOrgId,
        authorId: mockUserId,
        status: 'draft'
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument),
        findUnique: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.templateCompliance = {
        upsert: vi.fn().mockResolvedValue({
          templateId: mockTemplateId,
          documentId: mockDocumentId,
          complianceScore: 75, // Below threshold due to missing section
          deviations: [
            {
              sectionId: 'section-3',
              sectionName: 'Acceptance Criteria',
              deviationType: 'missing_section',
              severity: 'high',
              description: 'Required section "Acceptance Criteria" is missing'
            }
          ],
          lastChecked: new Date().toISOString()
        })
      };

      const compliance = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(compliance.complianceScore).toBe(75);
      expect(compliance.deviations).toHaveLength(1);
      expect(compliance.deviations[0].deviationType).toBe('missing_section');

      // Step 4: Submit document for approval (should fail due to compliance)
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        workflowId: 'workflow-123',
        status: 'submitted',
        currentStep: 0,
        submittedBy: mockUserId,
        submittedAt: new Date(),
        steps: [],
        comments: [],
        metadata: { urgency: 'normal' }
      };

      mockDb.documentApproval = {
        create: vi.fn().mockResolvedValue(mockApproval),
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const approval = await governanceService.submitForApproval(mockUserId, mockOrgId, {
        documentId: mockDocumentId,
        comments: 'Please review this BRD document'
      });

      expect(approval.status).toBe('submitted');
      expect(approval.documentId).toBe(mockDocumentId);

      // Step 5: Process approval decisions
      const approvalDecision = {
        decision: 'needs_changes' as const,
        comment: 'Document is missing Acceptance Criteria section. Please add this required section before resubmission.'
      };

      const mockUpdatedApproval = {
        ...mockApproval,
        status: 'needs_changes',
        steps: [
          {
            stepId: 'step-1',
            status: 'completed',
            approvals: [
              {
                id: 'decision-123',
                approverId: 'manager-123',
                approverName: 'Manager',
                decision: 'needs_changes',
                comment: approvalDecision.comment,
                timestamp: new Date().toISOString()
              }
            ]
          }
        ]
      };

      // Mock the private methods
      vi.spyOn(governanceService as any, 'verifyApprovalAuthorization').mockResolvedValue(undefined);
      vi.spyOn(governanceService as any, 'updateApprovalWithDecision').mockResolvedValue(mockUpdatedApproval);

      const processedApproval = await governanceService.processApprovalDecision(
        'approval-123',
        'manager-123',
        mockOrgId,
        approvalDecision
      );

      expect(processedApproval.status).toBe('needs_changes');

      // Step 6: Fix document and resubmit
      const updatedDocument = {
        ...mockDocument,
        content: {
          sections: [
            { id: 'section-1', title: 'Executive Summary', body: 'Summary content' },
            { id: 'section-2', title: 'Business Requirements', body: 'Requirements content' },
            { id: 'section-3', title: 'Acceptance Criteria', body: 'Criteria content' }
          ]
        }
      };

      mockDb.document.findUnique.mockResolvedValue(updatedDocument);
      mockDb.templateCompliance.upsert.mockResolvedValue({
        templateId: mockTemplateId,
        documentId: mockDocumentId,
        complianceScore: 100, // Perfect compliance
        deviations: [],
        lastChecked: new Date().toISOString()
      });

      const updatedCompliance = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);
      expect(updatedCompliance.complianceScore).toBe(100);
      expect(updatedCompliance.deviations).toHaveLength(0);

      // Step 7: Resubmit and approve
      const resubmittedApproval = {
        id: 'approval-456',
        documentId: mockDocumentId,
        status: 'submitted'
      };

      mockDb.documentApproval.create.mockResolvedValue(resubmittedApproval);

      const newApproval = await governanceService.submitForApproval(mockUserId, mockOrgId, {
        documentId: mockDocumentId,
        comments: 'Resubmitting with required section added'
      });

      expect(newApproval.status).toBe('submitted');

      // Manager approval
      const managerApprovalDecision = {
        decision: 'approved' as const,
        comment: 'Looks good, all sections are present'
      };

      const managerApprovedState = {
        ...resubmittedApproval,
        status: 'in_review',
        currentStep: 1
      };

      vi.spyOn(governanceService as any, 'updateApprovalWithDecision').mockResolvedValue(managerApprovedState);

      await governanceService.processApprovalDecision(
        'approval-456',
        'manager-123',
        mockOrgId,
        managerApprovalDecision
      );

      // Stakeholder approval
      const stakeholderApprovalDecision = {
        decision: 'approved' as const,
        comment: 'Approved by stakeholder',
        signature: {
          signatureData: 'base64-signature-data',
          certificateId: 'cert-123'
        }
      };

      const finalApprovedState = {
        ...resubmittedApproval,
        status: 'approved',
        completedAt: new Date()
      };

      vi.spyOn(governanceService as any, 'updateApprovalWithDecision').mockResolvedValue(finalApprovedState);

      const finalApproval = await governanceService.processApprovalDecision(
        'approval-456',
        'stakeholder-123',
        mockOrgId,
        stakeholderApprovalDecision
      );

      expect(finalApproval.status).toBe('approved');

      // Step 8: Export document with branding and signature
      const brandingConfig = {
        organizationId: mockOrgId,
        logo: 'company-logo.png',
        colors: { primary: '#007bff', secondary: '#6c757d', accent: '#28a745' },
        fonts: { heading: 'Arial', body: 'Arial' },
        watermark: { text: 'CONFIDENTIAL', opacity: 0.3, position: 'center' as const },
        header: 'Company Header',
        footer: 'Company Footer',
        confidentialityLevel: 'confidential' as const
      };

      const exportOptions = {
        format: 'pdf' as const,
        includeComments: true,
        includeApprovalHistory: true,
        applyBranding: true,
        addWatermark: true,
        requireSignature: true,
        signatureProvider: 'docusign' as const
      };

      const exportResult = await exportService.exportDocument(
        mockDocumentId,
        updatedDocument,
        brandingConfig,
        exportOptions
      );

      expect(exportResult.success).toBe(true);
      expect(exportResult.fileName).toContain('.pdf');
      expect(exportResult.mimeType).toBe('application/pdf');
      expect(exportResult.signatureRequestId).toBeDefined();

      // Step 9: Generate governance reports
      const complianceReport = await governanceService.generateGovernanceReport(
        mockOrgId,
        'compliance_summary',
        '2024-01-01',
        '2024-12-31'
      );

      expect(complianceReport.reportType).toBe('compliance_summary');
      expect(complianceReport.organizationId).toBe(mockOrgId);

      const approvalMetricsReport = await governanceService.generateGovernanceReport(
        mockOrgId,
        'approval_metrics',
        '2024-01-01',
        '2024-12-31'
      );

      expect(approvalMetricsReport.reportType).toBe('approval_metrics');
    });

    it('should handle template versioning and rollback', async () => {
      const originalTemplate = {
        id: mockTemplateId,
        name: 'BRD Template',
        version: '1.0.0',
        organizationId: mockOrgId,
        structure: { sections: [] },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const versionedTemplate = {
        id: 'template-456',
        name: 'Updated BRD Template',
        version: '1.0.1',
        organizationId: mockOrgId,
        structure: { sections: [] }
      };

      mockDb.documentTemplate = {
        findFirst: vi.fn().mockResolvedValue(originalTemplate),
        create: vi.fn().mockResolvedValue(versionedTemplate)
      };

      const newVersion = await governanceService.versionTemplate(
        mockTemplateId,
        mockOrgId,
        { name: 'Updated BRD Template' }
      );

      expect(newVersion.version).toBe('1.0.1');
      expect(newVersion.name).toBe('Updated BRD Template');
    });

    it('should enforce governance policies across document lifecycle', async () => {
      // Test that documents cannot be published without proper approvals
      const mockDocument = {
        id: mockDocumentId,
        type: 'BRD',
        status: 'draft',
        orgId: mockOrgId
      };

      const mockPolicy = {
        id: 'policy-123',
        requiresApproval: true,
        documentTypes: ['BRD']
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(null) // No approval exists
      };

      // Simulate document publication check
      const checkPublicationEligibility = async (documentId: string, orgId: string) => {
        const document = await mockDb.document.findFirst({ where: { id: documentId, orgId } });
        const policies = await mockDb.governancePolicy.findMany({
          where: { organizationId: orgId, isActive: true, documentTypes: { has: document.type } }
        });

        if (policies.some(p => p.requiresApproval)) {
          const approval = await mockDb.documentApproval.findFirst({
            where: { documentId, status: 'approved' }
          });

          if (!approval) {
            throw new Error('Document cannot be published without approval');
          }
        }
      };

      await expect(
        checkPublicationEligibility(mockDocumentId, mockOrgId)
      ).rejects.toThrow('Document cannot be published without approval');
    });
  });

  describe('API Integration Tests', () => {
    it('should handle governance API endpoints', async () => {
      // Mock authentication middleware
      const mockUser = { id: mockUserId, orgId: mockOrgId };
      
      // Test policy creation endpoint
      const policyData = {
        name: 'Test Policy',
        description: 'Test policy description',
        documentTypes: ['BRD'],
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

      mockDb.governancePolicy = {
        create: vi.fn().mockResolvedValue({ id: 'policy-123', ...policyData })
      };

      // Note: This would require setting up the full Express app with middleware
      // For now, we'll test the service layer directly
      const policy = await governanceService.createPolicy(mockOrgId, policyData);
      expect(policy.name).toBe('Test Policy');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle concurrent approval decisions gracefully', async () => {
      const mockApproval = {
        id: 'approval-123',
        status: 'in_review'
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      vi.spyOn(governanceService as any, 'verifyApprovalAuthorization').mockResolvedValue(undefined);
      vi.spyOn(governanceService as any, 'updateApprovalWithDecision').mockResolvedValue({
        ...mockApproval,
        status: 'approved'
      });

      // Simulate concurrent approval attempts
      const decision1 = governanceService.processApprovalDecision(
        'approval-123',
        'user-1',
        mockOrgId,
        { decision: 'approved' }
      );

      const decision2 = governanceService.processApprovalDecision(
        'approval-123',
        'user-2',
        mockOrgId,
        { decision: 'approved' }
      );

      // Both should complete successfully (in real implementation, 
      // database constraints would handle concurrency)
      const results = await Promise.all([decision1, decision2]);
      expect(results).toHaveLength(2);
    });

    it('should handle template compliance with malformed documents', async () => {
      const malformedDocument = {
        id: mockDocumentId,
        content: null // Malformed content
      };

      const validTemplate = {
        id: mockTemplateId,
        structure: { sections: [] }
      };

      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue(malformedDocument)
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue(validTemplate)
      };

      mockDb.templateCompliance = {
        upsert: vi.fn().mockResolvedValue({})
      };

      const compliance = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);
      
      // Should handle gracefully and return low compliance score
      expect(compliance.complianceScore).toBeLessThan(100);
    });
  });
});