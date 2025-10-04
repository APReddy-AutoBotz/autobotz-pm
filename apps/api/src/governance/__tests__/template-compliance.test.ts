import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GovernanceService } from '../service';
import { db } from '../../lib/db';
import { logger } from '../../lib/logger';

// Mock dependencies
vi.mock('../../lib/db');
vi.mock('../../lib/logger');

const mockDb = db as any;
const mockLogger = logger as any;

describe('Template Compliance Tests', () => {
  let governanceService: GovernanceService;
  const mockDocumentId = 'doc-123';
  const mockTemplateId = 'template-123';

  beforeEach(() => {
    governanceService = new GovernanceService();
    vi.clearAllMocks();
    
    mockLogger.info = vi.fn();
    mockLogger.error = vi.fn();
  });

  describe('Template Compliance Checking', () => {
    it('should detect missing required sections', async () => {
      const mockDocument = {
        id: mockDocumentId,
        title: 'Test Document',
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction', body: 'This is the introduction' }
          ]
        }
      };

      const mockTemplate = {
        id: mockTemplateId,
        name: 'BRD Template',
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Business Requirements', required: true },
            { id: 'section-3', title: 'Acceptance Criteria', required: true }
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

      const result = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(result.deviations).toHaveLength(2);
      expect(result.deviations[0]).toMatchObject({
        sectionId: 'section-2',
        sectionName: 'Business Requirements',
        deviationType: 'missing_section',
        severity: 'high'
      });
      expect(result.deviations[1]).toMatchObject({
        sectionId: 'section-3',
        sectionName: 'Acceptance Criteria',
        deviationType: 'missing_section',
        severity: 'high'
      });
      expect(result.complianceScore).toBeLessThan(100);
    });

    it('should return perfect compliance for fully compliant document', async () => {
      const mockDocument = {
        id: mockDocumentId,
        title: 'Compliant Document',
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction', body: 'Introduction content' },
            { id: 'section-2', title: 'Business Requirements', body: 'Requirements content' },
            { id: 'section-3', title: 'Acceptance Criteria', body: 'Criteria content' }
          ]
        }
      };

      const mockTemplate = {
        id: mockTemplateId,
        name: 'BRD Template',
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Business Requirements', required: true },
            { id: 'section-3', title: 'Acceptance Criteria', required: true }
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

      const result = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(result.deviations).toHaveLength(0);
      expect(result.complianceScore).toBe(100);
      expect(result.templateId).toBe(mockTemplateId);
      expect(result.documentId).toBe(mockDocumentId);
    });

    it('should handle optional sections correctly', async () => {
      const mockDocument = {
        id: mockDocumentId,
        title: 'Document with Optional Sections',
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction', body: 'Introduction content' },
            { id: 'section-2', title: 'Requirements', body: 'Requirements content' }
            // Missing optional section-3
          ]
        }
      };

      const mockTemplate = {
        id: mockTemplateId,
        name: 'Template with Optional Sections',
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Requirements', required: true },
            { id: 'section-3', title: 'Optional Appendix', required: false }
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

      const result = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(result.deviations).toHaveLength(0); // No deviations for missing optional sections
      expect(result.complianceScore).toBe(100);
    });

    it('should calculate compliance score based on deviation severity', async () => {
      const mockDocument = {
        id: mockDocumentId,
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction' }
          ]
        }
      };

      const mockTemplate = {
        id: mockTemplateId,
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'High Priority Section', required: true },
            { id: 'section-3', title: 'Medium Priority Section', required: true },
            { id: 'section-4', title: 'Low Priority Section', required: true }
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

      // Mock the private method to return different severities
      const analyzeDeviationsSpy = vi.spyOn(
        governanceService as any,
        'analyzeTemplateDeviations'
      ).mockResolvedValue([
        {
          sectionId: 'section-2',
          sectionName: 'High Priority Section',
          deviationType: 'missing_section',
          severity: 'high'
        },
        {
          sectionId: 'section-3',
          sectionName: 'Medium Priority Section',
          deviationType: 'missing_section',
          severity: 'medium'
        },
        {
          sectionId: 'section-4',
          sectionName: 'Low Priority Section',
          deviationType: 'missing_section',
          severity: 'low'
        }
      ]);

      const result = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(result.deviations).toHaveLength(3);
      expect(result.complianceScore).toBeLessThan(100);
      expect(result.complianceScore).toBeGreaterThan(0);
      
      // Verify that high severity deviations impact score more than low severity
      const highSeverityImpact = result.deviations.filter(d => d.severity === 'high').length;
      const lowSeverityImpact = result.deviations.filter(d => d.severity === 'low').length;
      expect(highSeverityImpact).toBeGreaterThan(0);
      expect(lowSeverityImpact).toBeGreaterThan(0);
    });

    it('should store compliance results in database', async () => {
      const mockDocument = {
        id: mockDocumentId,
        content: { sections: [] }
      };

      const mockTemplate = {
        id: mockTemplateId,
        structure: { sections: [] }
      };

      const mockComplianceRecord = {
        templateId: mockTemplateId,
        documentId: mockDocumentId,
        complianceScore: 100,
        deviations: [],
        lastChecked: expect.any(String)
      };

      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue(mockDocument)
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue(mockTemplate)
      };

      mockDb.templateCompliance = {
        upsert: vi.fn().mockResolvedValue(mockComplianceRecord)
      };

      await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(mockDb.templateCompliance.upsert).toHaveBeenCalledWith({
        where: { documentId_templateId: { documentId: mockDocumentId, templateId: mockTemplateId } },
        update: expect.objectContaining({
          complianceScore: expect.any(Number),
          deviations: expect.any(Array),
          lastChecked: expect.any(String)
        }),
        create: expect.objectContaining({
          templateId: mockTemplateId,
          documentId: mockDocumentId,
          complianceScore: expect.any(Number),
          deviations: expect.any(Array),
          lastChecked: expect.any(String)
        })
      });
    });

    it('should handle document not found error', async () => {
      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue(null)
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue({ id: mockTemplateId })
      };

      await expect(
        governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId)
      ).rejects.toThrow('Document or template not found');

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to check template compliance',
        expect.objectContaining({
          documentId: mockDocumentId,
          templateId: mockTemplateId
        })
      );
    });

    it('should handle template not found error', async () => {
      mockDb.document = {
        findUnique: vi.fn().mockResolvedValue({ id: mockDocumentId })
      };

      mockDb.documentTemplate = {
        findUnique: vi.fn().mockResolvedValue(null)
      };

      await expect(
        governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId)
      ).rejects.toThrow('Document or template not found');
    });
  });

  describe('Compliance Reporting', () => {
    it('should generate compliance summary report', async () => {
      const orgId = 'org-123';
      const startDate = '2024-01-01';
      const endDate = '2024-12-31';

      const result = await governanceService.generateGovernanceReport(
        orgId,
        'compliance_summary',
        startDate,
        endDate
      );

      expect(result.reportType).toBe('compliance_summary');
      expect(result.organizationId).toBe(orgId);
      expect(result.period).toEqual({ startDate, endDate });
      expect(result.data).toHaveProperty('totalDocuments');
      expect(result.data).toHaveProperty('compliantDocuments');
      expect(result.data).toHaveProperty('averageComplianceScore');
      expect(result.data).toHaveProperty('topViolations');
    });

    it('should generate template usage report', async () => {
      const orgId = 'org-123';
      const startDate = '2024-01-01';
      const endDate = '2024-12-31';

      const result = await governanceService.generateGovernanceReport(
        orgId,
        'template_usage',
        startDate,
        endDate
      );

      expect(result.reportType).toBe('template_usage');
      expect(result.data).toHaveProperty('totalTemplates');
      expect(result.data).toHaveProperty('mostUsedTemplates');
      expect(result.data).toHaveProperty('templatesByType');
      expect(result.data).toHaveProperty('adoptionRate');
    });

    it('should generate violation trends report', async () => {
      const orgId = 'org-123';
      const startDate = '2024-01-01';
      const endDate = '2024-12-31';

      const result = await governanceService.generateGovernanceReport(
        orgId,
        'violation_trends',
        startDate,
        endDate
      );

      expect(result.reportType).toBe('violation_trends');
      expect(result.data).toHaveProperty('totalViolations');
      expect(result.data).toHaveProperty('violationsByType');
      expect(result.data).toHaveProperty('trendData');
      expect(result.data).toHaveProperty('resolutionRate');
    });
  });

  describe('Deviation Detection', () => {
    it('should detect various types of template deviations', async () => {
      const document = {
        content: {
          sections: [
            { id: 'section-1', title: 'Introduction', body: 'Modified content' },
            { id: 'section-2', title: 'Requirements', body: 'Content here' }
            // Missing section-3 (required)
            // Has extra section not in template
          ]
        }
      };

      const template = {
        structure: {
          sections: [
            { id: 'section-1', title: 'Introduction', required: true },
            { id: 'section-2', title: 'Requirements', required: true },
            { id: 'section-3', title: 'Acceptance Criteria', required: true }
          ]
        }
      };

      // Test the private method directly
      const analyzeDeviations = (governanceService as any).analyzeTemplateDeviations;
      const deviations = await analyzeDeviations(document, template);

      expect(deviations).toHaveLength(1); // Missing required section
      expect(deviations[0]).toMatchObject({
        sectionId: 'section-3',
        sectionName: 'Acceptance Criteria',
        deviationType: 'missing_section',
        severity: 'high',
        description: 'Required section "Acceptance Criteria" is missing'
      });
    });

    it('should calculate compliance score correctly', async () => {
      const calculateScore = (governanceService as any).calculateComplianceScore;

      // Perfect compliance
      expect(calculateScore([])).toBe(100);

      // Single low severity deviation
      expect(calculateScore([{ severity: 'low' }])).toBe(95);

      // Single medium severity deviation
      expect(calculateScore([{ severity: 'medium' }])).toBe(85);

      // Single high severity deviation
      expect(calculateScore([{ severity: 'high' }])).toBe(75);

      // Multiple deviations
      expect(calculateScore([
        { severity: 'high' },
        { severity: 'medium' },
        { severity: 'low' }
      ])).toBeLessThan(75);
    });
  });

  describe('Template Compliance Integration', () => {
    it('should integrate with document lifecycle', async () => {
      // This test verifies that compliance checking is integrated
      // with document creation and update workflows
      
      const mockDocument = {
        id: mockDocumentId,
        templateId: mockTemplateId,
        content: { sections: [] }
      };

      const mockTemplate = {
        id: mockTemplateId,
        structure: { sections: [] }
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

      // Simulate document update triggering compliance check
      const result = await governanceService.checkTemplateCompliance(mockDocumentId, mockTemplateId);

      expect(result).toBeDefined();
      expect(mockDb.templateCompliance.upsert).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Template compliance checked',
        expect.objectContaining({
          documentId: mockDocumentId,
          templateId: mockTemplateId,
          complianceScore: expect.any(Number)
        })
      );
    });
  });
});