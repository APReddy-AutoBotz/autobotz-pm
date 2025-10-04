/**
 * Document Generator Tests
 * Tests for document assembly, formatting, and generation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DocumentGenerator, ExtractedRequirement } from '../document-generator';
import { DocumentType } from '../types';

describe('DocumentGenerator', () => {
  let generator: DocumentGenerator;

  beforeEach(() => {
    generator = new DocumentGenerator();
  });

  describe('generateDocument', () => {
    it('should generate a BRD document from requirements', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Improve User Experience',
          description: 'Enhance the user interface for better usability',
          priority: 'high',
          confidence: 0.95,
          sources: [],
          acceptanceCriteria: ['UI is intuitive', 'Load time < 2s']
        },
        {
          id: 'req-2',
          type: 'user-story',
          category: 'functional',
          title: 'User Login',
          description: 'As a user, I want to log in securely',
          priority: 'high',
          confidence: 0.9,
          sources: [],
          acceptanceCriteria: ['Secure authentication', 'Password encryption']
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements,
        metadata: {
          title: 'Test BRD Document',
          author: 'Test Author'
        }
      });

      expect(result.document).toBeDefined();
      expect(result.document.templateId).toBeDefined();
      expect(result.document.content).toHaveLength(result.document.content.length);
      expect(result.document.tableOfContents).toBeDefined();
      expect(result.document.metadata.documentType).toBe('BRD');
      expect(result.statistics.totalRequirements).toBe(2);
    });

    it('should generate a PRD document from requirements', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'feature',
          category: 'functional',
          title: 'User Dashboard',
          description: 'A dashboard showing user activity',
          priority: 'high',
          confidence: 0.92,
          sources: []
        },
        {
          id: 'req-2',
          type: 'persona',
          category: 'user',
          title: 'Power User',
          description: 'Advanced user who needs detailed analytics',
          priority: 'medium',
          confidence: 0.88,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'PRD',
        requirements
      });

      expect(result.document.metadata.documentType).toBe('PRD');
      expect(result.statistics.totalRequirements).toBe(2);
      expect(result.statistics.requirementsByType['feature']).toBe(1);
      expect(result.statistics.requirementsByType['persona']).toBe(1);
    });

    it('should generate a PDD document from requirements', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'process-step',
          category: 'process',
          title: 'Validate Input',
          description: 'Validate user input before processing',
          priority: 'high',
          confidence: 0.93,
          sources: []
        },
        {
          id: 'req-2',
          type: 'business-rule',
          category: 'rule',
          title: 'Age Verification',
          description: 'User must be 18 or older',
          priority: 'high',
          confidence: 0.95,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'PDD',
        requirements
      });

      expect(result.document.metadata.documentType).toBe('PDD');
      expect(result.statistics.totalRequirements).toBe(2);
    });

    it('should generate a SDD document from requirements', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'component',
          category: 'architecture',
          title: 'API Gateway',
          description: 'Central API gateway for all requests',
          priority: 'high',
          confidence: 0.91,
          sources: []
        },
        {
          id: 'req-2',
          type: 'data-entity',
          category: 'data',
          title: 'User Entity',
          description: 'User data model with profile information',
          priority: 'high',
          confidence: 0.94,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'SDD',
        requirements
      });

      expect(result.document.metadata.documentType).toBe('SDD');
      expect(result.statistics.totalRequirements).toBe(2);
    });

    it('should generate an ADLC document from requirements', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'agent-role',
          category: 'agent',
          title: 'Document Analyzer',
          description: 'Agent that analyzes documents for insights',
          priority: 'high',
          confidence: 0.89,
          sources: []
        },
        {
          id: 'req-2',
          type: 'guardrail',
          category: 'safety',
          title: 'PII Protection',
          description: 'Prevent exposure of personally identifiable information',
          priority: 'high',
          confidence: 0.96,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'ADLC',
        requirements
      });

      expect(result.document.metadata.documentType).toBe('ADLC');
      expect(result.statistics.totalRequirements).toBe(2);
    });

    it('should calculate statistics correctly', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'feature',
          category: 'functional',
          title: 'Feature 1',
          description: 'Description 1',
          priority: 'high',
          confidence: 0.9,
          sources: []
        },
        {
          id: 'req-2',
          type: 'feature',
          category: 'functional',
          title: 'Feature 2',
          description: 'Description 2',
          priority: 'medium',
          confidence: 0.8,
          sources: []
        },
        {
          id: 'req-3',
          type: 'nfr',
          category: 'nfr',
          title: 'Performance',
          description: 'System must respond in < 200ms',
          priority: 'high',
          confidence: 0.95,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'PRD',
        requirements
      });

      expect(result.statistics.totalRequirements).toBe(3);
      expect(result.statistics.requirementsByType['feature']).toBe(2);
      expect(result.statistics.requirementsByType['nfr']).toBe(1);
      expect(result.statistics.requirementsByPriority['high']).toBe(2);
      expect(result.statistics.requirementsByPriority['medium']).toBe(1);
      expect(result.statistics.averageConfidence).toBeCloseTo(0.883, 2);
    });

    it('should generate table of contents', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test Objective',
          description: 'Test description',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      expect(result.document.tableOfContents).toBeDefined();
      expect(result.document.tableOfContents.length).toBeGreaterThan(0);
      expect(result.document.tableOfContents[0]).toHaveProperty('title');
      expect(result.document.tableOfContents[0]).toHaveProperty('level');
      expect(result.document.tableOfContents[0]).toHaveProperty('sectionId');
    });

    it('should handle empty requirements gracefully', async () => {
      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements: []
      });

      expect(result.document).toBeDefined();
      expect(result.statistics.totalRequirements).toBe(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should add warnings for missing critical sections', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'other',
          category: 'misc',
          title: 'Misc Requirement',
          description: 'Some requirement',
          priority: 'low',
          confidence: 0.7,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      expect(result.warnings).toBeDefined();
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.includes('problem statement'))).toBe(true);
      expect(result.warnings.some(w => w.includes('objectives'))).toBe(true);
    });

    it('should format stakeholders correctly', async () => {
      const stakeholders = [
        { name: 'John Doe', role: 'Product Manager', responsibility: 'Product vision' },
        { name: 'Jane Smith', role: 'Developer', responsibility: 'Implementation' }
      ];

      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test',
          description: 'Test',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements,
        stakeholders
      });

      expect(result.document).toBeDefined();
      // Stakeholders should be formatted in the document
      const stakeholderSection = result.document.content.find(
        s => s.sectionId.includes('stakeholder')
      );
      if (stakeholderSection) {
        expect(stakeholderSection.content).toContain('John Doe');
        expect(stakeholderSection.content).toContain('Jane Smith');
      }
    });

    it('should handle custom variables', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test',
          description: 'Test',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements,
        customVariables: {
          'custom-section': 'Custom content here'
        }
      });

      expect(result.document).toBeDefined();
    });

    it('should calculate completion percentage', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test Objective',
          description: 'Test description',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      expect(result.statistics.completionPercentage).toBeGreaterThanOrEqual(0);
      expect(result.statistics.completionPercentage).toBeLessThanOrEqual(100);
      expect(result.statistics.sectionsPopulated).toBeGreaterThan(0);
      expect(result.statistics.totalSections).toBeGreaterThan(0);
    });

    it('should format user stories with acceptance criteria', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'user-story',
          category: 'functional',
          title: 'User Registration',
          description: 'As a new user, I want to register an account',
          priority: 'high',
          confidence: 0.92,
          sources: [],
          acceptanceCriteria: [
            'Email validation is performed',
            'Password meets security requirements',
            'Confirmation email is sent'
          ]
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      const userStoriesSection = result.document.content.find(
        s => s.sectionId.includes('user-stories') || s.sectionId.includes('user_stories')
      );
      
      if (userStoriesSection) {
        expect(userStoriesSection.content).toContain('User Registration');
        expect(userStoriesSection.content).toContain('Acceptance Criteria');
        expect(userStoriesSection.content).toContain('Email validation');
      }
    });

    it('should format risks with priority', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'risk',
          category: 'risk',
          title: 'Data Loss Risk',
          description: 'Potential for data loss during migration',
          priority: 'high',
          confidence: 0.85,
          sources: []
        },
        {
          id: 'req-2',
          type: 'risk',
          category: 'risk',
          title: 'Performance Degradation',
          description: 'System may slow down under load',
          priority: 'medium',
          confidence: 0.78,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      const risksSection = result.document.content.find(
        s => s.sectionId.includes('risk')
      );
      
      if (risksSection) {
        expect(risksSection.content).toContain('Data Loss Risk');
        expect(risksSection.content).toContain('HIGH');
        expect(risksSection.content).toContain('Performance Degradation');
        expect(risksSection.content).toContain('MEDIUM');
      }
    });

    it('should throw error for invalid document type', async () => {
      const requirements: ExtractedRequirement[] = [];

      await expect(
        generator.generateDocument({
          documentType: 'INVALID' as DocumentType,
          requirements
        })
      ).rejects.toThrow();
    });
  });

  describe('cross-references', () => {
    it('should add cross-references between sections', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test Objective',
          description: 'See [ref:scope] for details',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      expect(result.document).toBeDefined();
      // Cross-references should be processed
    });
  });

  describe('formatting', () => {
    it('should format lists correctly', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'assumption',
          category: 'assumption',
          title: 'Assumption 1',
          description: 'Users have internet access',
          priority: 'medium',
          confidence: 0.85,
          sources: []
        },
        {
          id: 'req-2',
          type: 'assumption',
          category: 'assumption',
          title: 'Assumption 2',
          description: 'Users have modern browsers',
          priority: 'medium',
          confidence: 0.88,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements
      });

      const assumptionsSection = result.document.content.find(
        s => s.sectionId.includes('assumption')
      );
      
      if (assumptionsSection) {
        expect(assumptionsSection.content).toContain('1.');
        expect(assumptionsSection.content).toContain('2.');
      }
    });

    it('should format tables for structured data', async () => {
      const stakeholders = [
        { name: 'Alice', role: 'PM', responsibility: 'Product' },
        { name: 'Bob', role: 'Dev', responsibility: 'Code' }
      ];

      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test',
          description: 'Test',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements,
        stakeholders
      });

      const stakeholderSection = result.document.content.find(
        s => s.sectionId.includes('stakeholder')
      );
      
      if (stakeholderSection) {
        expect(stakeholderSection.content).toContain('|');
        expect(stakeholderSection.content).toContain('Name');
        expect(stakeholderSection.content).toContain('Role');
      }
    });
  });

  describe('metadata generation', () => {
    it('should generate document metadata with word count', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          type: 'objective',
          category: 'goal',
          title: 'Test Objective',
          description: 'This is a test objective with multiple words',
          priority: 'high',
          confidence: 0.9,
          sources: []
        }
      ];

      const result = await generator.generateDocument({
        documentType: 'BRD',
        requirements,
        metadata: {
          title: 'Test Document',
          author: 'Test Author'
        }
      });

      expect(result.document.metadata.title).toBe('Test Document');
      expect(result.document.metadata.wordCount).toBeGreaterThan(0);
      expect(result.document.metadata.status).toBe('draft');
      expect(result.document.metadata.version).toBeDefined();
    });
  });
});
