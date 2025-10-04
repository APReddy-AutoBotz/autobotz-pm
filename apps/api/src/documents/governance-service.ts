import { PrismaClient } from '@prisma/client';

export interface GovernancePolicy {
  id: string;
  name: string;
  description: string;
  rules: GovernanceRule[];
  applicableDocumentTypes: string[];
  enforcementLevel: 'WARNING' | 'BLOCKING' | 'AUDIT_ONLY';
  isActive: boolean;
}

export interface GovernanceRule {
  id: string;
  type: 'APPROVAL_REQUIRED' | 'RETENTION_PERIOD' | 'ACCESS_CONTROL' | 'ENCRYPTION_REQUIRED' | 'SIGNATURE_REQUIRED';
  condition: string;
  action: string;
  parameters: Record<string, any>;
}

export interface PolicyViolation {
  policyId: string;
  policyName: string;
  ruleId: string;
  documentId: string;
  documentTitle: string;
  violationType: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  detectedAt: Date;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'WAIVED';
}

export interface GovernanceReport {
  organizationId: string;
  reportDate: Date;
  totalDocuments: number;
  compliantDocuments: number;
  violationsCount: number;
  policiesEvaluated: number;
  complianceScore: number;
  violations: PolicyViolation[];
  policyEffectiveness: Array<{
    policyId: string;
    policyName: string;
    documentsEvaluated: number;
    violationsFound: number;
    complianceRate: number;
  }>;
}

export class GovernanceService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a governance policy
   */
  async createGovernancePolicy(
    policy: Omit<GovernancePolicy, 'id'>,
    orgId: string
  ): Promise<GovernancePolicy> {
    // Store policy in database (using a simple JSON storage approach)
    const storedPolicy = await this.prisma.complianceTemplate.create({
      data: {
        name: policy.name,
        type: 'GOVERNANCE_POLICY',
        requirements: JSON.stringify({
          description: policy.description,
          rules: policy.rules,
          applicableDocumentTypes: policy.applicableDocumentTypes,
          enforcementLevel: policy.enforcementLevel,
        }),
        retention: JSON.stringify({}), // Not used for governance policies
        orgId,
        isActive: policy.isActive,
      }
    });

    return {
      id: storedPolicy.id,
      name: storedPolicy.name,
      description: policy.description,
      rules: policy.rules,
      applicableDocumentTypes: policy.applicableDocumentTypes,
      enforcementLevel: policy.enforcementLevel,
      isActive: storedPolicy.isActive,
    };
  }

  /**
   * Get governance policies for organization
   */
  async getGovernancePolicies(orgId: string): Promise<GovernancePolicy[]> {
    const policies = await this.prisma.complianceTemplate.findMany({
      where: {
        orgId,
        type: 'GOVERNANCE_POLICY',
        isActive: true,
      }
    });

    return policies.map(policy => {
      const requirements = JSON.parse(policy.requirements);
      return {
        id: policy.id,
        name: policy.name,
        description: requirements.description,
        rules: requirements.rules,
        applicableDocumentTypes: requirements.applicableDocumentTypes,
        enforcementLevel: requirements.enforcementLevel,
        isActive: policy.isActive,
      };
    });
  }

  /**
   * Evaluate document against governance policies
   */
  async evaluateDocumentGovernance(
    documentId: string,
    orgId: string
  ): Promise<{
    isCompliant: boolean;
    violations: PolicyViolation[];
    applicablePolicies: number;
  }> {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId },
      include: {
        approvals: true,
        permissions: true,
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    const policies = await this.getGovernancePolicies(orgId);
    const violations: PolicyViolation[] = [];
    let applicablePolicies = 0;

    for (const policy of policies) {
      // Check if policy applies to this document type
      if (policy.applicableDocumentTypes.length > 0 && 
          !policy.applicableDocumentTypes.includes(document.type)) {
        continue;
      }

      applicablePolicies++;

      // Evaluate each rule in the policy
      for (const rule of policy.rules) {
        const violation = await this.evaluateRule(document, policy, rule);
        if (violation) {
          violations.push(violation);
        }
      }
    }

    return {
      isCompliant: violations.length === 0,
      violations,
      applicablePolicies,
    };
  }

  /**
   * Evaluate a specific governance rule against a document
   */
  private async evaluateRule(
    document: any,
    policy: GovernancePolicy,
    rule: GovernanceRule
  ): Promise<PolicyViolation | null> {
    let isViolation = false;
    let description = '';
    let severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'MEDIUM';

    switch (rule.type) {
      case 'APPROVAL_REQUIRED':
        if (document.status === 'PUBLISHED' && document.approvalRequired) {
          const approvedCount = document.approvals?.filter((a: any) => a.status === 'APPROVED').length || 0;
          const requiredApprovals = rule.parameters.minimumApprovals || 1;
          
          if (approvedCount < requiredApprovals) {
            isViolation = true;
            description = `Document requires ${requiredApprovals} approvals but has ${approvedCount}`;
            severity = 'HIGH';
          }
        }
        break;

      case 'RETENTION_PERIOD':
        if (document.retentionPolicy) {
          const retentionPolicy = JSON.parse(document.retentionPolicy);
          const documentAge = Math.floor((Date.now() - document.createdAt.getTime()) / (1000 * 60 * 60 * 24));
          
          if (retentionPolicy.autoDelete && retentionPolicy.deleteAfterDays) {
            if (documentAge > retentionPolicy.deleteAfterDays) {
              isViolation = true;
              description = `Document exceeds retention period (${documentAge} days > ${retentionPolicy.deleteAfterDays} days)`;
              severity = 'HIGH';
            }
          }
        }
        break;

      case 'ACCESS_CONTROL':
        const maxAccessLevel = rule.parameters.maxAccessLevel || 'ORGANIZATION';
        const accessLevels = ['AUTHOR_ONLY', 'PROJECT', 'ORGANIZATION', 'PUBLIC'];
        const documentAccessIndex = accessLevels.indexOf(document.accessLevel);
        const maxAccessIndex = accessLevels.indexOf(maxAccessLevel);
        
        if (documentAccessIndex > maxAccessIndex) {
          isViolation = true;
          description = `Document access level (${document.accessLevel}) exceeds policy maximum (${maxAccessLevel})`;
          severity = 'MEDIUM';
        }
        break;

      case 'ENCRYPTION_REQUIRED':
        const requiresEncryption = rule.parameters.required || false;
        if (requiresEncryption && !document.isEncrypted) {
          isViolation = true;
          description = 'Document requires encryption but is not encrypted';
          severity = 'HIGH';
        }
        break;

      case 'SIGNATURE_REQUIRED':
        const requiresSignature = rule.parameters.required || false;
        if (requiresSignature && !document.digitalSignature) {
          isViolation = true;
          description = 'Document requires digital signature but is not signed';
          severity = 'MEDIUM';
        }
        break;
    }

    if (isViolation) {
      return {
        policyId: policy.id,
        policyName: policy.name,
        ruleId: rule.id,
        documentId: document.id,
        documentTitle: document.title,
        violationType: rule.type,
        description,
        severity,
        detectedAt: new Date(),
        status: 'OPEN',
      };
    }

    return null;
  }

  /**
   * Generate governance report for organization
   */
  async generateGovernanceReport(orgId: string): Promise<GovernanceReport> {
    const documents = await this.prisma.document.findMany({
      where: { orgId },
      include: {
        approvals: true,
        permissions: true,
      }
    });

    const policies = await this.getGovernancePolicies(orgId);
    const allViolations: PolicyViolation[] = [];
    const policyEffectiveness: Array<{
      policyId: string;
      policyName: string;
      documentsEvaluated: number;
      violationsFound: number;
      complianceRate: number;
    }> = [];

    let totalCompliantDocuments = 0;

    // Evaluate each document
    for (const document of documents) {
      const evaluation = await this.evaluateDocumentGovernance(document.id, orgId);
      if (evaluation.isCompliant) {
        totalCompliantDocuments++;
      }
      allViolations.push(...evaluation.violations);
    }

    // Calculate policy effectiveness
    for (const policy of policies) {
      const policyViolations = allViolations.filter(v => v.policyId === policy.id);
      const documentsEvaluated = documents.filter(doc => 
        policy.applicableDocumentTypes.length === 0 || 
        policy.applicableDocumentTypes.includes(doc.type)
      ).length;

      policyEffectiveness.push({
        policyId: policy.id,
        policyName: policy.name,
        documentsEvaluated,
        violationsFound: policyViolations.length,
        complianceRate: documentsEvaluated > 0 ? 
          Math.round(((documentsEvaluated - policyViolations.length) / documentsEvaluated) * 100) : 100,
      });
    }

    const complianceScore = documents.length > 0 ? 
      Math.round((totalCompliantDocuments / documents.length) * 100) : 100;

    return {
      organizationId: orgId,
      reportDate: new Date(),
      totalDocuments: documents.length,
      compliantDocuments: totalCompliantDocuments,
      violationsCount: allViolations.length,
      policiesEvaluated: policies.length,
      complianceScore,
      violations: allViolations,
      policyEffectiveness,
    };
  }

  /**
   * Create default governance policies
   */
  async createDefaultGovernancePolicies(orgId: string): Promise<GovernancePolicy[]> {
    const defaultPolicies: Omit<GovernancePolicy, 'id'>[] = [
      {
        name: 'Financial Document Governance',
        description: 'Governance policy for financial and business documents',
        applicableDocumentTypes: ['BRD', 'FRD'],
        enforcementLevel: 'BLOCKING',
        isActive: true,
        rules: [
          {
            id: 'fin-001',
            type: 'APPROVAL_REQUIRED',
            condition: 'document.status === "PUBLISHED"',
            action: 'REQUIRE_APPROVAL',
            parameters: { minimumApprovals: 2 },
          },
          {
            id: 'fin-002',
            type: 'ACCESS_CONTROL',
            condition: 'document.type === "BRD"',
            action: 'LIMIT_ACCESS',
            parameters: { maxAccessLevel: 'ORGANIZATION' },
          },
          {
            id: 'fin-003',
            type: 'RETENTION_PERIOD',
            condition: 'document.type === "BRD"',
            action: 'ENFORCE_RETENTION',
            parameters: { maxRetentionDays: 2555 }, // 7 years
          },
        ],
      },
      {
        name: 'Confidential Document Security',
        description: 'Security requirements for confidential documents',
        applicableDocumentTypes: [],
        enforcementLevel: 'BLOCKING',
        isActive: true,
        rules: [
          {
            id: 'sec-001',
            type: 'ENCRYPTION_REQUIRED',
            condition: 'document.securityLevel === "CONFIDENTIAL" || document.securityLevel === "RESTRICTED"',
            action: 'REQUIRE_ENCRYPTION',
            parameters: { required: true },
          },
          {
            id: 'sec-002',
            type: 'ACCESS_CONTROL',
            condition: 'document.securityLevel === "RESTRICTED"',
            action: 'LIMIT_ACCESS',
            parameters: { maxAccessLevel: 'AUTHOR_ONLY' },
          },
          {
            id: 'sec-003',
            type: 'SIGNATURE_REQUIRED',
            condition: 'document.securityLevel === "RESTRICTED"',
            action: 'REQUIRE_SIGNATURE',
            parameters: { required: true },
          },
        ],
      },
      {
        name: 'Technical Document Standards',
        description: 'Standards for technical and system documents',
        applicableDocumentTypes: ['TRD', 'SRS'],
        enforcementLevel: 'WARNING',
        isActive: true,
        rules: [
          {
            id: 'tech-001',
            type: 'APPROVAL_REQUIRED',
            condition: 'document.status === "PUBLISHED"',
            action: 'REQUIRE_APPROVAL',
            parameters: { minimumApprovals: 1 },
          },
          {
            id: 'tech-002',
            type: 'ACCESS_CONTROL',
            condition: 'document.type === "TRD"',
            action: 'LIMIT_ACCESS',
            parameters: { maxAccessLevel: 'PROJECT' },
          },
        ],
      },
    ];

    const createdPolicies: GovernancePolicy[] = [];

    for (const policy of defaultPolicies) {
      // Check if policy already exists
      const existing = await this.prisma.complianceTemplate.findFirst({
        where: {
          orgId,
          name: policy.name,
          type: 'GOVERNANCE_POLICY',
        }
      });

      if (!existing) {
        const created = await this.createGovernancePolicy(policy, orgId);
        createdPolicies.push(created);
      }
    }

    return createdPolicies;
  }

  /**
   * Update policy violation status
   */
  async updateViolationStatus(
    violationId: string,
    status: 'ACKNOWLEDGED' | 'RESOLVED' | 'WAIVED',
    userId: string,
    comments?: string
  ): Promise<void> {
    // In a real implementation, violations would be stored in their own table
    // For now, we'll log the status change
    await this.prisma.auditLog.create({
      data: {
        action: 'GOVERNANCE_VIOLATION_STATUS_CHANGE',
        entityType: 'GOVERNANCE_VIOLATION',
        entityId: violationId,
        changes: JSON.stringify({
          status,
          comments,
          updatedBy: userId,
          updatedAt: new Date().toISOString(),
        }),
        userId,
        orgId: '', // Would need to be passed in
      }
    });
  }

  /**
   * Get policy violations for organization
   */
  async getPolicyViolations(
    orgId: string,
    status?: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'WAIVED'
  ): Promise<PolicyViolation[]> {
    // Generate current violations by evaluating all documents
    const documents = await this.prisma.document.findMany({
      where: { orgId },
      select: { id: true }
    });

    const allViolations: PolicyViolation[] = [];

    for (const document of documents) {
      const evaluation = await this.evaluateDocumentGovernance(document.id, orgId);
      allViolations.push(...evaluation.violations);
    }

    // Filter by status if provided
    if (status) {
      return allViolations.filter(v => v.status === status);
    }

    return allViolations;
  }

  /**
   * Enforce governance policy on document operation
   */
  async enforceGovernancePolicy(
    documentId: string,
    operation: 'CREATE' | 'UPDATE' | 'DELETE' | 'PUBLISH',
    userId: string,
    orgId: string
  ): Promise<{
    allowed: boolean;
    violations: PolicyViolation[];
    warnings: string[];
  }> {
    const evaluation = await this.evaluateDocumentGovernance(documentId, orgId);
    const policies = await this.getGovernancePolicies(orgId);
    
    const blockingViolations = evaluation.violations.filter(v => {
      const policy = policies.find(p => p.id === v.policyId);
      return policy?.enforcementLevel === 'BLOCKING';
    });

    const warningViolations = evaluation.violations.filter(v => {
      const policy = policies.find(p => p.id === v.policyId);
      return policy?.enforcementLevel === 'WARNING';
    });

    // Log governance enforcement
    await this.prisma.documentAccessLog.create({
      data: {
        documentId,
        userId,
        action: 'GOVERNANCE_ENFORCEMENT',
        metadata: JSON.stringify({
          operation,
          violationsFound: evaluation.violations.length,
          blockingViolations: blockingViolations.length,
          warningViolations: warningViolations.length,
          allowed: blockingViolations.length === 0,
        }),
      }
    });

    return {
      allowed: blockingViolations.length === 0,
      violations: blockingViolations,
      warnings: warningViolations.map(v => v.description),
    };
  }
}
