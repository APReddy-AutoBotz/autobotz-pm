import { PrismaClient } from '@prisma/client';

export interface ComplianceRequirement {
  id: string;
  name: string;
  description: string;
  mandatory: boolean;
  category: string;
}

export interface RetentionPolicy {
  retentionPeriodDays: number;
  autoArchive: boolean;
  autoDelete: boolean;
  archiveAfterDays?: number;
  deleteAfterDays?: number;
  exceptions?: string[];
}

export interface ComplianceReport {
  organizationId: string;
  reportDate: string;
  totalDocuments: number;
  compliantDocuments: number;
  nonCompliantDocuments: number;
  compliancePercentage: number;
  violations: ComplianceViolation[];
  retentionStatus: RetentionStatus;
}

export interface ComplianceViolation {
  documentId: string;
  documentTitle: string;
  violationType: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  detectedAt: string;
}

export interface RetentionStatus {
  documentsToArchive: number;
  documentsToDelete: number;
  overdueArchival: number;
  overdueDeletion: number;
}

export class ComplianceService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create compliance template
   */
  async createComplianceTemplate(
    name: string,
    type: string,
    requirements: ComplianceRequirement[],
    retentionPolicy: RetentionPolicy,
    orgId: string
  ) {
    const template = await this.prisma.complianceTemplate.create({
      data: {
        name,
        type,
        requirements: JSON.stringify(requirements),
        retention: JSON.stringify(retentionPolicy),
        orgId,
        isActive: true,
      }
    });

    return template;
  }

  /**
   * Get compliance templates
   */
  async getComplianceTemplates(orgId: string, type?: string) {
    const where: any = { orgId, isActive: true };
    if (type) {
      where.type = type;
    }

    const templates = await this.prisma.complianceTemplate.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    return templates.map(template => ({
      ...template,
      requirements: JSON.parse(template.requirements as string),
      retention: JSON.parse(template.retention as string),
    }));
  }

  /**
   * Apply compliance template to document
   */
  async applyComplianceTemplate(
    documentId: string,
    templateId: string,
    orgId: string
  ) {
    const [document, template] = await Promise.all([
      this.prisma.document.findFirst({
        where: { id: documentId, orgId }
      }),
      this.prisma.complianceTemplate.findFirst({
        where: { id: templateId, orgId, isActive: true }
      })
    ]);

    if (!document) {
      throw new Error('Document not found');
    }

    if (!template) {
      throw new Error('Compliance template not found');
    }

    const requirements = JSON.parse(template.requirements as string) as ComplianceRequirement[];
    const retentionPolicy = JSON.parse(template.retention as string) as RetentionPolicy;

    // Determine compliance flags based on template type
    const complianceFlags: any = {};
    switch (template.type.toUpperCase()) {
      case 'SOX':
        complianceFlags.sox = true;
        break;
      case 'GDPR':
        complianceFlags.gdpr = true;
        break;
      case 'HIPAA':
        complianceFlags.hipaa = true;
        break;
      case 'ISO27001':
        complianceFlags.iso27001 = true;
        break;
    }

    // Update document with compliance settings
    const updatedDocument = await this.prisma.document.update({
      where: { id: documentId },
      data: {
        complianceFlags: JSON.stringify(complianceFlags),
        retentionPolicy: JSON.stringify(retentionPolicy),
        approvalRequired: requirements.some(req => req.mandatory && req.category === 'approval'),
      }
    });

    return {
      document: updatedDocument,
      appliedTemplate: template.name,
      requirements: requirements.length,
      retentionPeriod: retentionPolicy.retentionPeriodDays,
    };
  }

  /**
   * Check document compliance
   */
  async checkDocumentCompliance(documentId: string, orgId: string) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId },
      include: {
        approvals: true,
        accessLogs: {
          orderBy: { timestamp: 'desc' },
          take: 10
        }
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    const violations: ComplianceViolation[] = [];
    const complianceFlags = document.complianceFlags ? JSON.parse(document.complianceFlags as string) : {};
    const retentionPolicy = document.retentionPolicy ? JSON.parse(document.retentionPolicy as string) as RetentionPolicy : null;

    // Check SOX compliance
    if (complianceFlags.sox) {
      violations.push(...this.checkSOXCompliance(document));
    }

    // Check GDPR compliance
    if (complianceFlags.gdpr) {
      violations.push(...this.checkGDPRCompliance(document));
    }

    // Check HIPAA compliance
    if (complianceFlags.hipaa) {
      violations.push(...this.checkHIPAACompliance(document));
    }

    // Check retention policy compliance
    if (retentionPolicy) {
      violations.push(...this.checkRetentionCompliance(document, retentionPolicy));
    }

    // Check approval requirements
    if (document.approvalRequired) {
      violations.push(...this.checkApprovalCompliance(document));
    }

    const isCompliant = violations.length === 0;

    return {
      documentId,
      isCompliant,
      violations,
      complianceScore: violations.length === 0 ? 100 : Math.max(0, 100 - (violations.length * 10)),
      lastChecked: new Date().toISOString(),
    };
  }

  /**
   * Generate compliance report for organization
   */
  async generateComplianceReport(orgId: string): Promise<ComplianceReport> {
    const documents = await this.prisma.document.findMany({
      where: { orgId },
      include: {
        approvals: true,
        accessLogs: {
          orderBy: { timestamp: 'desc' },
          take: 1
        }
      }
    });

    let compliantDocuments = 0;
    const allViolations: ComplianceViolation[] = [];
    let documentsToArchive = 0;
    let documentsToDelete = 0;
    let overdueArchival = 0;
    let overdueDeletion = 0;

    for (const document of documents) {
      const complianceCheck = await this.checkDocumentCompliance(document.id, orgId);
      
      if (complianceCheck.isCompliant) {
        compliantDocuments++;
      } else {
        allViolations.push(...complianceCheck.violations);
      }

      // Check retention status
      if (document.retentionPolicy) {
        const retentionPolicy = JSON.parse(document.retentionPolicy as string) as RetentionPolicy;
        const documentAge = Math.floor((Date.now() - document.createdAt.getTime()) / (1000 * 60 * 60 * 24));

        if (retentionPolicy.autoArchive && retentionPolicy.archiveAfterDays) {
          if (documentAge >= retentionPolicy.archiveAfterDays) {
            if (document.status !== 'ARCHIVED') {
              documentsToArchive++;
              if (documentAge > retentionPolicy.archiveAfterDays + 30) {
                overdueArchival++;
              }
            }
          }
        }

        if (retentionPolicy.autoDelete && retentionPolicy.deleteAfterDays) {
          if (documentAge >= retentionPolicy.deleteAfterDays) {
            documentsToDelete++;
            if (documentAge > retentionPolicy.deleteAfterDays + 30) {
              overdueDeletion++;
            }
          }
        }
      }
    }

    const totalDocuments = documents.length;
    const nonCompliantDocuments = totalDocuments - compliantDocuments;
    const compliancePercentage = totalDocuments > 0 ? Math.round((compliantDocuments / totalDocuments) * 100) : 100;

    return {
      organizationId: orgId,
      reportDate: new Date().toISOString(),
      totalDocuments,
      compliantDocuments,
      nonCompliantDocuments,
      compliancePercentage,
      violations: allViolations,
      retentionStatus: {
        documentsToArchive,
        documentsToDelete,
        overdueArchival,
        overdueDeletion,
      }
    };
  }

  /**
   * Execute retention policy actions
   */
  async executeRetentionActions(orgId: string, dryRun: boolean = true) {
    const documents = await this.prisma.document.findMany({
      where: { 
        orgId,
        retentionPolicy: { not: null }
      }
    });

    const actions: Array<{
      documentId: string;
      documentTitle: string;
      action: 'ARCHIVE' | 'DELETE';
      reason: string;
      daysOverdue: number;
    }> = [];

    for (const document of documents) {
      const retentionPolicy = JSON.parse(document.retentionPolicy as string) as RetentionPolicy;
      const documentAge = Math.floor((Date.now() - document.createdAt.getTime()) / (1000 * 60 * 60 * 24));

      // Check for archival
      if (retentionPolicy.autoArchive && retentionPolicy.archiveAfterDays) {
        if (documentAge >= retentionPolicy.archiveAfterDays && document.status !== 'ARCHIVED') {
          actions.push({
            documentId: document.id,
            documentTitle: document.title,
            action: 'ARCHIVE',
            reason: `Document age (${documentAge} days) exceeds archival policy (${retentionPolicy.archiveAfterDays} days)`,
            daysOverdue: documentAge - retentionPolicy.archiveAfterDays,
          });

          if (!dryRun) {
            await this.prisma.document.update({
              where: { id: document.id },
              data: { status: 'ARCHIVED' }
            });
          }
        }
      }

      // Check for deletion
      if (retentionPolicy.autoDelete && retentionPolicy.deleteAfterDays) {
        if (documentAge >= retentionPolicy.deleteAfterDays) {
          actions.push({
            documentId: document.id,
            documentTitle: document.title,
            action: 'DELETE',
            reason: `Document age (${documentAge} days) exceeds deletion policy (${retentionPolicy.deleteAfterDays} days)`,
            daysOverdue: documentAge - retentionPolicy.deleteAfterDays,
          });

          if (!dryRun) {
            // In production, this might move to a secure deletion queue instead of immediate deletion
            await this.prisma.document.delete({
              where: { id: document.id }
            });
          }
        }
      }
    }

    return {
      dryRun,
      totalActions: actions.length,
      archiveActions: actions.filter(a => a.action === 'ARCHIVE').length,
      deleteActions: actions.filter(a => a.action === 'DELETE').length,
      actions,
    };
  }

  /**
   * Create default compliance templates
   */
  async createDefaultComplianceTemplates(orgId: string) {
    const templates = [
      {
        name: 'SOX Compliance',
        type: 'SOX',
        requirements: [
          {
            id: 'sox-001',
            name: 'Document Approval',
            description: 'All financial documents must be approved by authorized personnel',
            mandatory: true,
            category: 'approval'
          },
          {
            id: 'sox-002',
            name: 'Access Control',
            description: 'Access to financial documents must be restricted and logged',
            mandatory: true,
            category: 'access'
          },
          {
            id: 'sox-003',
            name: 'Audit Trail',
            description: 'All document changes must be logged with user identification',
            mandatory: true,
            category: 'audit'
          }
        ],
        retention: {
          retentionPeriodDays: 2555, // 7 years
          autoArchive: true,
          autoDelete: false,
          archiveAfterDays: 1825, // 5 years
        }
      },
      {
        name: 'GDPR Compliance',
        type: 'GDPR',
        requirements: [
          {
            id: 'gdpr-001',
            name: 'Data Minimization',
            description: 'Documents should contain only necessary personal data',
            mandatory: true,
            category: 'data'
          },
          {
            id: 'gdpr-002',
            name: 'Right to Erasure',
            description: 'Personal data must be deletable upon request',
            mandatory: true,
            category: 'deletion'
          },
          {
            id: 'gdpr-003',
            name: 'Data Protection',
            description: 'Personal data must be encrypted and access-controlled',
            mandatory: true,
            category: 'security'
          }
        ],
        retention: {
          retentionPeriodDays: 1095, // 3 years
          autoArchive: true,
          autoDelete: true,
          archiveAfterDays: 730, // 2 years
          deleteAfterDays: 1095, // 3 years
        }
      },
      {
        name: 'HIPAA Compliance',
        type: 'HIPAA',
        requirements: [
          {
            id: 'hipaa-001',
            name: 'PHI Protection',
            description: 'Protected Health Information must be encrypted',
            mandatory: true,
            category: 'security'
          },
          {
            id: 'hipaa-002',
            name: 'Access Logging',
            description: 'All access to PHI must be logged and monitored',
            mandatory: true,
            category: 'audit'
          },
          {
            id: 'hipaa-003',
            name: 'Minimum Necessary',
            description: 'Only minimum necessary PHI should be included',
            mandatory: true,
            category: 'data'
          }
        ],
        retention: {
          retentionPeriodDays: 2190, // 6 years
          autoArchive: true,
          autoDelete: false,
          archiveAfterDays: 1825, // 5 years
        }
      }
    ];

    const createdTemplates = [];
    for (const template of templates) {
      const existing = await this.prisma.complianceTemplate.findFirst({
        where: { orgId, type: template.type }
      });

      if (!existing) {
        const created = await this.createComplianceTemplate(
          template.name,
          template.type,
          template.requirements,
          template.retention,
          orgId
        );
        createdTemplates.push(created);
      }
    }

    return createdTemplates;
  }

  /**
   * Check SOX compliance violations
   */
  private checkSOXCompliance(document: any): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];

    // Check if financial document has required approvals
    if (document.type === 'BRD' && document.approvalRequired) {
      const approvedCount = document.approvals?.filter((a: any) => a.status === 'APPROVED').length || 0;
      if (approvedCount === 0) {
        violations.push({
          documentId: document.id,
          documentTitle: document.title,
          violationType: 'SOX_APPROVAL_MISSING',
          description: 'Financial document lacks required approval',
          severity: 'HIGH',
          detectedAt: new Date().toISOString(),
        });
      }
    }

    // Check access control
    if (document.securityLevel === 'PUBLIC') {
      violations.push({
        documentId: document.id,
        documentTitle: document.title,
        violationType: 'SOX_ACCESS_CONTROL',
        description: 'Financial document should not be publicly accessible',
        severity: 'MEDIUM',
        detectedAt: new Date().toISOString(),
      });
    }

    return violations;
  }

  /**
   * Check GDPR compliance violations
   */
  private checkGDPRCompliance(document: any): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];

    // Check encryption for personal data
    if (!document.isEncrypted) {
      violations.push({
        documentId: document.id,
        documentTitle: document.title,
        violationType: 'GDPR_ENCRYPTION_MISSING',
        description: 'Document containing personal data should be encrypted',
        severity: 'HIGH',
        detectedAt: new Date().toISOString(),
      });
    }

    // Check retention policy
    if (!document.retentionPolicy) {
      violations.push({
        documentId: document.id,
        documentTitle: document.title,
        violationType: 'GDPR_RETENTION_POLICY_MISSING',
        description: 'Document with personal data lacks retention policy',
        severity: 'MEDIUM',
        detectedAt: new Date().toISOString(),
      });
    }

    return violations;
  }

  /**
   * Check HIPAA compliance violations
   */
  private checkHIPAACompliance(document: any): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];

    // Check encryption for PHI
    if (!document.isEncrypted) {
      violations.push({
        documentId: document.id,
        documentTitle: document.title,
        violationType: 'HIPAA_PHI_ENCRYPTION_MISSING',
        description: 'Document containing PHI must be encrypted',
        severity: 'CRITICAL',
        detectedAt: new Date().toISOString(),
      });
    }

    // Check access logging
    if (!document.accessLogs || document.accessLogs.length === 0) {
      violations.push({
        documentId: document.id,
        documentTitle: document.title,
        violationType: 'HIPAA_ACCESS_LOGGING_MISSING',
        description: 'PHI access must be logged',
        severity: 'HIGH',
        detectedAt: new Date().toISOString(),
      });
    }

    return violations;
  }

  /**
   * Check retention policy compliance
   */
  private checkRetentionCompliance(document: any, retentionPolicy: RetentionPolicy): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];
    const documentAge = Math.floor((Date.now() - document.createdAt.getTime()) / (1000 * 60 * 60 * 24));

    // Check if document should be archived
    if (retentionPolicy.autoArchive && retentionPolicy.archiveAfterDays) {
      if (documentAge > retentionPolicy.archiveAfterDays && document.status !== 'ARCHIVED') {
        violations.push({
          documentId: document.id,
          documentTitle: document.title,
          violationType: 'RETENTION_ARCHIVAL_OVERDUE',
          description: `Document should have been archived ${documentAge - retentionPolicy.archiveAfterDays} days ago`,
          severity: 'MEDIUM',
          detectedAt: new Date().toISOString(),
        });
      }
    }

    // Check if document should be deleted
    if (retentionPolicy.autoDelete && retentionPolicy.deleteAfterDays) {
      if (documentAge > retentionPolicy.deleteAfterDays) {
        violations.push({
          documentId: document.id,
          documentTitle: document.title,
          violationType: 'RETENTION_DELETION_OVERDUE',
          description: `Document should have been deleted ${documentAge - retentionPolicy.deleteAfterDays} days ago`,
          severity: 'HIGH',
          detectedAt: new Date().toISOString(),
        });
      }
    }

    return violations;
  }

  /**
   * Check approval compliance
   */
  private checkApprovalCompliance(document: any): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];

    if (document.status === 'PUBLISHED' || document.status === 'APPROVED') {
      const approvedCount = document.approvals?.filter((a: any) => a.status === 'APPROVED').length || 0;
      if (approvedCount === 0) {
        violations.push({
          documentId: document.id,
          documentTitle: document.title,
          violationType: 'APPROVAL_REQUIRED_MISSING',
          description: 'Document requires approval before publication',
          severity: 'HIGH',
          detectedAt: new Date().toISOString(),
        });
      }
    }

    return violations;
  }
}
