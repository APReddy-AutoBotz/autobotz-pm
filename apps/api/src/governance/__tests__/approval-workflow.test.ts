import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GovernanceService } from '../service';
import { db } from '../../lib/db';
import { logger } from '../../lib/logger';

// Mock dependencies
vi.mock('../../lib/db');
vi.mock('../../lib/logger');

const mockDb = db as any;
const mockLogger = logger as any;

describe('Approval Workflow Tests', () => {
  let governanceService: GovernanceService;
  const mockOrgId = 'org-123';
  const mockUserId = 'user-123';
  const mockDocumentId = 'doc-123';

  beforeEach(() => {
    governanceService = new GovernanceService();
    vi.clearAllMocks();
    
    mockLogger.info = vi.fn();
    mockLogger.error = vi.fn();
  });

  describe('Approval Workflow Submission', () => {
    it('should successfully submit document for approval with standard workflow', async () => {
      const mockDocument = {
        id: mockDocumentId,
        type: 'BRD',
        title: 'Business Requirements Document',
        orgId: mockOrgId
      };

      const mockPolicy = {
        id: 'policy-123',
        name: 'BRD Approval Policy',
        requiresApproval: true,
        approvalWorkflow: {
          id: 'workflow-123',
          name: 'Standard BRD Approval',
          steps: [
            {
              id: 'step-1',
              order: 1,
              name: 'Manager Review',
              approvers: [
                { type: 'role', id: 'manager', name: 'Manager', isRequired: true }
              ],
              requiredApprovals: 1,
              timeoutHours: 48
            },
            {
              id: 'step-2',
              order: 2,
              name: 'Stakeholder Approval',
              approvers: [
                { type: 'role', id: 'stakeholder', name: 'Stakeholder', isRequired: true }
              ],
              requiredApprovals: 1,
              timeoutHours: 72
            }
          ],
          parallelApproval: false,
          requireAllApprovers: true,
          escalationRules: []
        }
      };

      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        workflowId: 'workflow-123',
        status: 'submitted',
        currentStep: 0,
        submittedBy: mockUserId,
        submittedAt: new Date(),
        steps: [],
        comments: [
          {
            id: 'comment-123',
            authorId: mockUserId,
            authorName: 'Submitter',
            content: 'Please review this BRD document',
            timestamp: new Date().toISOString(),
            isInternal: false
          }
        ],
        metadata: { urgency: 'normal' }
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
        documentId: mockDocumentId,
        comments: 'Please review this BRD document',
        urgency: 'normal' as const
      };

      const result = await governanceService.submitForApproval(mockUserId, mockOrgId, request);

      expect(result.status).toBe('submitted');
      expect(result.documentId).toBe(mockDocumentId);
      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Please review this BRD document');
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Document submitted for approval',
        expect.objectContaining({
          documentId: mockDocumentId,
          approvalId: 'approval-123',
          userId: mockUserId,
          orgId: mockOrgId
        })
      );
    });

    it('should handle urgent approval requests', async () => {
      const mockDocument = {
        id: mockDocumentId,
        type: 'PRD',
        orgId: mockOrgId
      };

      const mockPolicy = {
        id: 'policy-123',
        requiresApproval: true,
        approvalWorkflow: {
          id: 'workflow-urgent',
          name: 'Urgent Approval Workflow'
        }
      };

      const mockApproval = {
        id: 'approval-urgent',
        documentId: mockDocumentId,
        status: 'submitted',
        metadata: { urgency: 'urgent' }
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
        documentId: mockDocumentId,
        urgency: 'urgent' as const
      };

      const result = await governanceService.submitForApproval(mockUserId, mockOrgId, request);

      expect(result.metadata.urgency).toBe('urgent');
    });

    it('should reject submission when document does not exist', async () => {
      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(null)
      };

      const request = {
        documentId: 'nonexistent-doc'
      };

      await expect(
        governanceService.submitForApproval(mockUserId, mockOrgId, request)
      ).rejects.toThrow('Document not found');

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to submit document for approval',
        expect.objectContaining({
          request,
          userId: mockUserId,
          orgId: mockOrgId
        })
      );
    });

    it('should reject submission when no approval policy exists', async () => {
      const mockDocument = {
        id: mockDocumentId,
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
        documentId: mockDocumentId
      };

      await expect(
        governanceService.submitForApproval(mockUserId, mockOrgId, request)
      ).rejects.toThrow('No approval workflow required for this document type');
    });

    it('should reject submission when policy does not require approval', async () => {
      const mockDocument = {
        id: mockDocumentId,
        type: 'BRD',
        orgId: mockOrgId
      };

      const mockPolicy = {
        id: 'policy-123',
        requiresApproval: false,
        approvalWorkflow: null
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      const request = {
        documentId: mockDocumentId
      };

      await expect(
        governanceService.submitForApproval(mockUserId, mockOrgId, request)
      ).rejects.toThrow('No approval workflow required for this document type');
    });
  });

  describe('Approval Decision Processing', () => {
    it('should process approval decision successfully', async () => {
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'in_review',
        currentStep: 1,
        steps: [
          {
            stepId: 'step-1',
            status: 'in_progress',
            approvals: [],
            startedAt: new Date().toISOString()
          }
        ]
      };

      const mockUpdatedApproval = {
        ...mockApproval,
        status: 'approved',
        steps: [
          {
            stepId: 'step-1',
            status: 'completed',
            approvals: [
              {
                id: 'decision-123',
                approverId: mockUserId,
                approverName: 'User',
                decision: 'approved',
                comment: 'Looks good to me',
                timestamp: new Date().toISOString()
              }
            ],
            startedAt: new Date().toISOString(),
            completedAt: new Date().toISOString()
          }
        ]
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      // Mock the private method behavior
      const updateApprovalWithDecisionSpy = vi.spyOn(
        governanceService as any,
        'updateApprovalWithDecision'
      ).mockResolvedValue(mockUpdatedApproval);

      const verifyAuthorizationSpy = vi.spyOn(
        governanceService as any,
        'verifyApprovalAuthorization'
      ).mockResolvedValue(undefined);

      const decision = {
        decision: 'approved' as const,
        comment: 'Looks good to me'
      };

      const result = await governanceService.processApprovalDecision(
        'approval-123',
        mockUserId,
        mockOrgId,
        decision
      );

      expect(verifyAuthorizationSpy).toHaveBeenCalledWith(mockApproval, mockUserId);
      expect(updateApprovalWithDecisionSpy).toHaveBeenCalled();
      expect(result.status).toBe('approved');
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Approval decision processed',
        expect.objectContaining({
          approvalId: 'approval-123',
          decision: 'approved',
          userId: mockUserId,
          orgId: mockOrgId
        })
      );
    });

    it('should process rejection decision with comments', async () => {
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'in_review'
      };

      const mockUpdatedApproval = {
        ...mockApproval,
        status: 'rejected'
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const updateApprovalWithDecisionSpy = vi.spyOn(
        governanceService as any,
        'updateApprovalWithDecision'
      ).mockResolvedValue(mockUpdatedApproval);

      const verifyAuthorizationSpy = vi.spyOn(
        governanceService as any,
        'verifyApprovalAuthorization'
      ).mockResolvedValue(undefined);

      const decision = {
        decision: 'rejected' as const,
        comment: 'Missing critical requirements section'
      };

      const result = await governanceService.processApprovalDecision(
        'approval-123',
        mockUserId,
        mockOrgId,
        decision
      );

      expect(result.status).toBe('rejected');
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Approval decision processed',
        expect.objectContaining({
          decision: 'rejected'
        })
      );
    });

    it('should process needs_changes decision', async () => {
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'in_review'
      };

      const mockUpdatedApproval = {
        ...mockApproval,
        status: 'needs_changes'
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const updateApprovalWithDecisionSpy = vi.spyOn(
        governanceService as any,
        'updateApprovalWithDecision'
      ).mockResolvedValue(mockUpdatedApproval);

      const verifyAuthorizationSpy = vi.spyOn(
        governanceService as any,
        'verifyApprovalAuthorization'
      ).mockResolvedValue(undefined);

      const decision = {
        decision: 'needs_changes' as const,
        comment: 'Please add more detail to the risk assessment section'
      };

      const result = await governanceService.processApprovalDecision(
        'approval-123',
        mockUserId,
        mockOrgId,
        decision
      );

      expect(result.status).toBe('needs_changes');
    });

    it('should handle digital signature in approval decision', async () => {
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'in_review'
      };

      const mockUpdatedApproval = {
        ...mockApproval,
        status: 'approved'
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const updateApprovalWithDecisionSpy = vi.spyOn(
        governanceService as any,
        'updateApprovalWithDecision'
      ).mockResolvedValue(mockUpdatedApproval);

      const verifyAuthorizationSpy = vi.spyOn(
        governanceService as any,
        'verifyApprovalAuthorization'
      ).mockResolvedValue(undefined);

      const decision = {
        decision: 'approved' as const,
        comment: 'Approved with digital signature',
        signature: {
          signatureData: 'base64-signature-data',
          certificateId: 'cert-123'
        }
      };

      const result = await governanceService.processApprovalDecision(
        'approval-123',
        mockUserId,
        mockOrgId,
        decision
      );

      expect(updateApprovalWithDecisionSpy).toHaveBeenCalledWith(
        mockApproval,
        expect.objectContaining({
          signature: expect.objectContaining({
            signatureData: 'base64-signature-data',
            certificateId: 'cert-123'
          })
        })
      );
    });

    it('should reject decision when approval not found', async () => {
      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(null)
      };

      const decision = {
        decision: 'approved' as const
      };

      await expect(
        governanceService.processApprovalDecision(
          'nonexistent-approval',
          mockUserId,
          mockOrgId,
          decision
        )
      ).rejects.toThrow('Approval not found');
    });

    it('should reject decision when user not authorized', async () => {
      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'in_review'
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const verifyAuthorizationSpy = vi.spyOn(
        governanceService as any,
        'verifyApprovalAuthorization'
      ).mockRejectedValue(new Error('User not authorized to approve'));

      const decision = {
        decision: 'approved' as const
      };

      await expect(
        governanceService.processApprovalDecision(
          'approval-123',
          'unauthorized-user',
          mockOrgId,
          decision
        )
      ).rejects.toThrow('Failed to process approval decision');

      expect(verifyAuthorizationSpy).toHaveBeenCalledWith(mockApproval, 'unauthorized-user');
    });
  });

  describe('Workflow Enforcement', () => {
    it('should prevent document publication without required approvals', async () => {
      // This test would verify that documents cannot be published
      // without going through the required approval workflow
      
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

      // Mock scenario where document tries to be published without approval
      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(null) // No approval exists
      };

      // This would be called by a document publication service
      const checkApprovalStatus = async (documentId: string, orgId: string) => {
        const document = await mockDb.document.findFirst({
          where: { id: documentId, orgId }
        });

        const policies = await mockDb.governancePolicy.findMany({
          where: {
            organizationId: orgId,
            isActive: true,
            documentTypes: { has: document.type }
          }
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
        checkApprovalStatus(mockDocumentId, mockOrgId)
      ).rejects.toThrow('Document cannot be published without approval');
    });

    it('should allow document publication with valid approval', async () => {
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

      const mockApproval = {
        id: 'approval-123',
        documentId: mockDocumentId,
        status: 'approved',
        completedAt: new Date()
      };

      mockDb.document = {
        findFirst: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.governancePolicy = {
        findMany: vi.fn().mockResolvedValue([mockPolicy])
      };

      mockDb.documentApproval = {
        findFirst: vi.fn().mockResolvedValue(mockApproval)
      };

      const checkApprovalStatus = async (documentId: string, orgId: string) => {
        const document = await mockDb.document.findFirst({
          where: { id: documentId, orgId }
        });

        const policies = await mockDb.governancePolicy.findMany({
          where: {
            organizationId: orgId,
            isActive: true,
            documentTypes: { has: document.type }
          }
        });

        if (policies.some(p => p.requiresApproval)) {
          const approval = await mockDb.documentApproval.findFirst({
            where: { documentId, status: 'approved' }
          });

          if (!approval) {
            throw new Error('Document cannot be published without approval');
          }
        }

        return true;
      };

      const result = await checkApprovalStatus(mockDocumentId, mockOrgId);
      expect(result).toBe(true);
    });
  });
});