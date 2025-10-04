import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ComplianceService } from '../compliance-service';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./test-compliance.db'
    }
  }
});

describe('ComplianceService', () => {
  let complianceService: ComplianceService;
  let testOrgId: string;
  let testUserId: string;
  let testDocumentId: string;

  beforeEach(async () => {
    complianceService = new ComplianceService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Compliance Org'
      }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'compliance@test.com',
        passwordHash: 'hashed',
        name: 'Compliance User',
        role: 'ADMIN',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test document
    const document = await prisma.document.create({
      data: {
        title: 'Test Compliance Document',
        type: 'BRD',
        content: JSON.stringify({ sections: [], metadata: {} }),
        status: 'DRAFT',
        authorId: testUserId,
        orgId: testOrgId
      }
    });
    testDocumentId = document.id;
  });

  afterEach(async () => {
    await prisma.complianceTemplate.deleteMany();
    await prisma.documentApproval.deleteMany();
    await prisma.documentAccessLog.deleteMany();
    await prisma.document.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('createComplianceTemplate', () => {
    it('should create SOX compliance template', async () => {
      const requirements = [
        {
          id: 'sox-001',
          name: 'Document Approval',
          description: 'All financial documents must be approved',
          mandatory: true,
          category: 'approval'
        }
      ];

      const retentionPolicy = {
        retentionPeriodDays: 2555, // 7 years
        autoArchive: true,
        autoDelete: false,
        archiveAfterDays: 1825,
      };

      const template = await complianceService.createComplianceTemplate(
        'SOX Compliance',
        'SOX',
        requirements,
        retentionPolicy,
        testOrgId
      );

      expect(template.name).toBe('SOX Compliance');
      expect(template.type).toBe('SOX');
      expect(template.orgId).toBe(testOrgId);
      expect(template.isActive).toBe(true);
      expect(JSON.parse(template.requirements as string)).toEqual(requirements);
      expect(JSON.parse(template.retention as string)).toEqual(retentionPolicy);
    });

    it('should create GDPR compliance template', async () => {
      const requirements = [
        {
          id: 'gdpr-001',
          name: 'Data Minimization',
          description: 'Documents should contain only necessary personal data',
          mandatory: true,
          category: 'data'
        }
      ];

      const retentionPolicy = {
        retentionPeriodDays: 1095, // 3 years
        autoArchive: true,
        autoDelete: true,
        archiveAfterDays: 730,
        deleteAfterDays: 1095,
      };

      const template = await complianceService.createComplianceTemplate(
        'GDPR Compliance',
        'GDPR',
        requirements,
        retentionPolicy,
        testOrgId
      );

      expect(template.name).toBe('GDPR Compliance');
      expect(template.type).toBe('GDPR');
      expect(JSON.parse(template.retention as string).autoDelete).toBe(true);
    });
  });

  describe('getComplianceTemplates', () => {
    beforeEach(async () => {
      // Create test templates
      await complianceService.createComplianceTemplate(
        'SOX Template',
        'SOX',
        [],
        { retentionPeriodDays: 2555, autoArchive: true, autoDelete: false },
        testOrgId
      );

      await complianceService.createComplianceTemplate(
        'GDPR Template',
        'GDPR',
        [],
        { retentionPeriodDays: 1095, autoArchive: true, autoDelete: true },
        testOrgId
      );
    });

    it('should return all templates for organization', async () => {
      const templates = await complianceService.getComplianceTemplates(testOrgId);

      expect(templates).toHaveLength(2);
      expect(templates.some(t => t.name === 'SOX Template')).toBe(true);
      expect(templates.some(t => t.name === 'GDPR Template')).toBe(true);
    });

    it('should filter templates by type', async () => {
      const soxTemplates = await complianceService.getComplianceTemplates(testOrgId, 'SOX');

      expect(soxTemplates).toHaveLength(1);
      expect(soxTemplates[0].name).toBe('SOX Template');
      expect(soxTemplates[0].type).toBe('SOX');
    });

    it('should return parsed requirements and retention policy', async () => {
      const templates = await complianceService.getComplianceTemplates(testOrgId);
      const template = templates[0];

      expect(Array.isArray(template.requirements)).toBe(true);
      expect(typeof template.retention).toBe('object');
      expect(template.retention.retentionPeriodDays).toBeTypeOf('number');
    });
  });

  describe('applyComplianceTemplate', () => {
    let templateId: string;

    beforeEach(async () => {
      const template = await complianceService.createComplianceTemplate(
        'Test SOX Template',
        'SOX',
        [
          {
            id: 'sox-001',
            name: 'Approval Required',
            description: 'Document must be approved',
            mandatory: true,
            category: 'approval'
          }
        ],
        {
          retentionPeriodDays: 2555,
          autoArchive: true,
          autoDelete: false,
          archiveAfterDays: 1825,
        },
        testOrgId
      );
      templateId = template.id;
    });

    it('should apply SOX compliance template to document', async () => {
      const result = await complianceService.applyComplianceTemplate(
        testDocumentId,
        templateId,
        testOrgId
      );

      expect(result.appliedTemplate).toBe('Test SOX Template');
      expect(result.requirements).toBe(1);
      expect(result.retentionPeriod).toBe(2555);

      // Check document was updated
      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      expect(document?.approvalRequired).toBe(true);
      expect(document?.complianceFlags).toContain('sox');
      expect(document?.retentionPolicy).toContain('2555');
    });

    it('should apply GDPR compliance template', async () => {
      const gdprTemplate = await complianceService.createComplianceTemplate(
        'Test GDPR Template',
        'GDPR',
        [],
        {
          retentionPeriodDays: 1095,
          autoArchive: true,
          autoDelete: true,
          deleteAfterDays: 1095,
        },
        testOrgId
      );

      const result = await complianceService.applyComplianceTemplate(
        testDocumentId,
        gdprTemplate.id,
        testOrgId
      );

      const document = await prisma.document.findUnique({
        where: { id: testDocumentId }
      });

      expect(document?.complianceFlags).toContain('gdpr');
    });

    it('should throw error for non-existent document', async () => {
      await expect(
        complianceService.applyComplianceTemplate('non-existent', templateId, testOrgId)
      ).rejects.toThrow('Document not found');
    });

    it('should throw error for non-existent template', async () => {
      await expect(
        complianceService.applyComplianceTemplate(testDocumentId, 'non-existent', testOrgId)
      ).rejects.toThrow('Compliance template not found');
    });
  });

  describe('checkDocumentCompliance', () => {
    it('should check compliance for document without violations', async () => {
      // Apply basic security settings
      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          isEncrypted: true,
          complianceFlags: JSON.stringify({ gdpr: true }),
          retentionPolicy: JSON.stringify({
            retentionPeriodDays: 1095,
            autoArchive: true,
            autoDelete: true,
            archiveAfterDays: 730,
            deleteAfterDays: 1095,
          }),
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.documentId).toBe(testDocumentId);
      expect(result.isCompliant).toBe(true);
      expect(result.violations).toHaveLength(0);
      expect(result.complianceScore).toBe(100);
    });

    it('should detect GDPR violations', async () => {
      // Set up document with GDPR compliance but missing encryption
      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          isEncrypted: false,
          complianceFlags: JSON.stringify({ gdpr: true }),
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.isCompliant).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations.some(v => v.violationType === 'GDPR_ENCRYPTION_MISSING')).toBe(true);
      expect(result.complianceScore).toBeLessThan(100);
    });

    it('should detect SOX violations', async () => {
      // Set up document with SOX compliance but public access
      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          securityLevel: 'PUBLIC',
          complianceFlags: JSON.stringify({ sox: true }),
          approvalRequired: true,
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.isCompliant).toBe(false);
      expect(result.violations.some(v => v.violationType === 'SOX_ACCESS_CONTROL')).toBe(true);
    });

    it('should detect HIPAA violations', async () => {
      // Set up document with HIPAA compliance but no encryption
      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          isEncrypted: false,
          complianceFlags: JSON.stringify({ hipaa: true }),
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.isCompliant).toBe(false);
      expect(result.violations.some(v => v.violationType === 'HIPAA_PHI_ENCRYPTION_MISSING')).toBe(true);
      expect(result.violations.some(v => v.severity === 'CRITICAL')).toBe(true);
    });

    it('should detect retention policy violations', async () => {
      // Create old document that should be archived
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 400); // 400 days ago

      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          createdAt: oldDate,
          retentionPolicy: JSON.stringify({
            retentionPeriodDays: 365,
            autoArchive: true,
            autoDelete: false,
            archiveAfterDays: 180,
          }),
          status: 'PUBLISHED', // Not archived
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.isCompliant).toBe(false);
      expect(result.violations.some(v => v.violationType === 'RETENTION_ARCHIVAL_OVERDUE')).toBe(true);
    });

    it('should detect approval requirement violations', async () => {
      // Set document as published but without approvals
      await prisma.document.update({
        where: { id: testDocumentId },
        data: {
          status: 'PUBLISHED',
          approvalRequired: true,
        }
      });

      const result = await complianceService.checkDocumentCompliance(testDocumentId, testOrgId);

      expect(result.isCompliant).toBe(false);
      expect(result.violations.some(v => v.violationType === 'APPROVAL_REQUIRED_MISSING')).toBe(true);
    });
  });

  describe('generateComplianceReport', () => {
    beforeEach(async () => {
      // Create additional test documents with different compliance states
      await prisma.document.create({
        data: {
          title: 'Compliant Document',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'PUBLISHED',
          authorId: testUserId,
          orgId: testOrgId,
          isEncrypted: true,
          complianceFlags: JSON.stringify({ gdpr: true }),
          retentionPolicy: JSON.stringify({
            retentionPeriodDays: 1095,
            autoArchive: true,
            autoDelete: true,
            archiveAfterDays: 730,
            deleteAfterDays: 1095,
          }),
        }
      });

      await prisma.document.create({
        data: {
          title: 'Non-Compliant Document',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'PUBLISHED',
          authorId: testUserId,
          orgId: testOrgId,
          isEncrypted: false,
          complianceFlags: JSON.stringify({ gdpr: true }),
        }
      });
    });

    it('should generate comprehensive compliance report', async () => {
      const report = await complianceService.generateComplianceReport(testOrgId);

      expect(report.organizationId).toBe(testOrgId);
      expect(report.totalDocuments).toBe(3); // Original + 2 new documents
      expect(report.compliantDocuments).toBeGreaterThan(0);
      expect(report.nonCompliantDocuments).toBeGreaterThan(0);
      expect(report.compliancePercentage).toBeGreaterThanOrEqual(0);
      expect(report.compliancePercentage).toBeLessThanOrEqual(100);
      expect(Array.isArray(report.violations)).toBe(true);
      expect(report.retentionStatus).toBeDefined();
    });

    it('should calculate compliance percentage correctly', async () => {
      const report = await complianceService.generateComplianceReport(testOrgId);

      const expectedPercentage = Math.round((report.compliantDocuments / report.totalDocuments) * 100);
      expect(report.compliancePercentage).toBe(expectedPercentage);
    });

    it('should include violation details', async () => {
      const report = await complianceService.generateComplianceReport(testOrgId);

      expect(report.violations.length).toBeGreaterThan(0);
      
      const violation = report.violations[0];
      expect(violation.documentId).toBeDefined();
      expect(violation.documentTitle).toBeDefined();
      expect(violation.violationType).toBeDefined();
      expect(violation.description).toBeDefined();
      expect(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).toContain(violation.severity);
      expect(violation.detectedAt).toBeDefined();
    });

    it('should include retention status', async () => {
      const report = await complianceService.generateComplianceReport(testOrgId);

      expect(report.retentionStatus.documentsToArchive).toBeGreaterThanOrEqual(0);
      expect(report.retentionStatus.documentsToDelete).toBeGreaterThanOrEqual(0);
      expect(report.retentionStatus.overdueArchival).toBeGreaterThanOrEqual(0);
      expect(report.retentionStatus.overdueDeletion).toBeGreaterThanOrEqual(0);
    });
  });

  describe('executeRetentionActions', () => {
    beforeEach(async () => {
      // Create old documents that should be archived/deleted
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 200); // 200 days ago

      await prisma.document.create({
        data: {
          title: 'Document to Archive',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'PUBLISHED',
          authorId: testUserId,
          orgId: testOrgId,
          createdAt: oldDate,
          retentionPolicy: JSON.stringify({
            retentionPeriodDays: 365,
            autoArchive: true,
            autoDelete: false,
            archiveAfterDays: 180,
          }),
        }
      });

      const veryOldDate = new Date();
      veryOldDate.setDate(veryOldDate.getDate() - 400); // 400 days ago

      await prisma.document.create({
        data: {
          title: 'Document to Delete',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'PUBLISHED',
          authorId: testUserId,
          orgId: testOrgId,
          createdAt: veryOldDate,
          retentionPolicy: JSON.stringify({
            retentionPeriodDays: 365,
            autoArchive: true,
            autoDelete: true,
            archiveAfterDays: 180,
            deleteAfterDays: 365,
          }),
        }
      });
    });

    it('should simulate retention actions in dry run mode', async () => {
      const result = await complianceService.executeRetentionActions(testOrgId, true);

      expect(result.dryRun).toBe(true);
      expect(result.totalActions).toBeGreaterThan(0);
      expect(result.archiveActions).toBeGreaterThan(0);
      expect(result.deleteActions).toBeGreaterThan(0);
      expect(Array.isArray(result.actions)).toBe(true);

      // Verify no actual changes were made
      const documents = await prisma.document.findMany({ where: { orgId: testOrgId } });
      expect(documents.some(d => d.status === 'ARCHIVED')).toBe(false);
    });

    it('should execute actual retention actions when not in dry run', async () => {
      const result = await complianceService.executeRetentionActions(testOrgId, false);

      expect(result.dryRun).toBe(false);
      expect(result.totalActions).toBeGreaterThan(0);

      // Verify actual changes were made
      const archivedDocs = await prisma.document.findMany({
        where: { orgId: testOrgId, status: 'ARCHIVED' }
      });
      expect(archivedDocs.length).toBeGreaterThan(0);
    });

    it('should provide detailed action information', async () => {
      const result = await complianceService.executeRetentionActions(testOrgId, true);

      expect(result.actions.length).toBeGreaterThan(0);
      
      const action = result.actions[0];
      expect(action.documentId).toBeDefined();
      expect(action.documentTitle).toBeDefined();
      expect(['ARCHIVE', 'DELETE']).toContain(action.action);
      expect(action.reason).toBeDefined();
      expect(action.daysOverdue).toBeGreaterThanOrEqual(0);
    });
  });

  describe('createDefaultComplianceTemplates', () => {
    it('should create default SOX, GDPR, and HIPAA templates', async () => {
      const templates = await complianceService.createDefaultComplianceTemplates(testOrgId);

      expect(templates.length).toBeGreaterThan(0);
      
      const templateTypes = templates.map(t => t.type);
      expect(templateTypes).toContain('SOX');
      expect(templateTypes).toContain('GDPR');
      expect(templateTypes).toContain('HIPAA');
    });

    it('should not create duplicate templates', async () => {
      // Create templates first time
      const firstRun = await complianceService.createDefaultComplianceTemplates(testOrgId);
      
      // Try to create again
      const secondRun = await complianceService.createDefaultComplianceTemplates(testOrgId);

      expect(secondRun.length).toBe(0); // No new templates created
      
      // Verify only one set exists
      const allTemplates = await complianceService.getComplianceTemplates(testOrgId);
      expect(allTemplates.length).toBe(firstRun.length);
    });

    it('should create templates with proper structure', async () => {
      const templates = await complianceService.createDefaultComplianceTemplates(testOrgId);
      
      const soxTemplate = templates.find(t => t.type === 'SOX');
      if (soxTemplate) {
        const requirements = JSON.parse(soxTemplate.requirements as string);
        const retention = JSON.parse(soxTemplate.retention as string);

        expect(Array.isArray(requirements)).toBe(true);
        expect(requirements.length).toBeGreaterThan(0);
        expect(retention.retentionPeriodDays).toBe(2555); // 7 years
        expect(retention.autoArchive).toBe(true);
      }
    });
  });
});
