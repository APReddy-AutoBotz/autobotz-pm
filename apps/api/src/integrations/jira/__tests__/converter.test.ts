/**
 * Tests for Jira Converter
 */

import { describe, it, expect } from 'vitest';
import {
  markdownToADF,
  formatGivenWhenThen,
  createJiraDescription,
  mapPriority,
  determineIssueType,
  generateLabels,
  createRequirementMapping,
} from '../converter';
import type { MeetingDocumentGenerator } from '@autobotz-pm/types';

type ExtractedRequirement = MeetingDocumentGenerator.ExtractedRequirement;
type AcceptanceCriterion = MeetingDocumentGenerator.AcceptanceCriterion;

describe('Jira Converter', () => {
  describe('markdownToADF', () => {
    it('should convert simple paragraph to ADF', () => {
      const markdown = 'This is a simple paragraph.';
      const adf = markdownToADF(markdown);

      expect(adf).toEqual({
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'This is a simple paragraph.',
              },
            ],
          },
        ],
      });
    });

    it('should convert headings to ADF', () => {
      const markdown = '# Heading 1\n## Heading 2\n### Heading 3';
      const adf = markdownToADF(markdown);

      expect(adf.content).toHaveLength(3);
      expect(adf.content[0].type).toBe('heading');
      expect(adf.content[0].attrs.level).toBe(1);
      expect(adf.content[1].attrs.level).toBe(2);
      expect(adf.content[2].attrs.level).toBe(3);
    });

    it('should convert bullet lists to ADF', () => {
      const markdown = '- Item 1\n- Item 2\n- Item 3';
      const adf = markdownToADF(markdown);

      expect(adf.content).toHaveLength(1);
      expect(adf.content[0].type).toBe('bulletList');
      expect(adf.content[0].content).toHaveLength(3);
    });

    it('should convert numbered lists to ADF', () => {
      const markdown = '1. First\n2. Second\n3. Third';
      const adf = markdownToADF(markdown);

      expect(adf.content).toHaveLength(1);
      expect(adf.content[0].type).toBe('orderedList');
      expect(adf.content[0].content).toHaveLength(3);
    });

    it('should convert code blocks to ADF', () => {
      const markdown = '```javascript\nconst x = 1;\n```';
      const adf = markdownToADF(markdown);

      expect(adf.content).toHaveLength(1);
      expect(adf.content[0].type).toBe('codeBlock');
      expect(adf.content[0].attrs.language).toBe('javascript');
    });
  });

  describe('formatGivenWhenThen', () => {
    it('should parse WHEN-THEN format', () => {
      const criteria: AcceptanceCriterion[] = [
        {
          id: '1',
          description: 'WHEN user clicks button THEN system SHALL save data',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: 'req1',
          createdAt: new Date(),
        },
      ];

      const result = formatGivenWhenThen(criteria);

      expect(result.when).toContain('user clicks button');
      expect(result.then).toContain('system SHALL save data');
    });

    it('should parse IF-THEN format', () => {
      const criteria: AcceptanceCriterion[] = [
        {
          id: '1',
          description: 'IF user is authenticated THEN system SHALL allow access',
          type: 'RULE',
          confidence: 0.9,
          requirementId: 'req1',
          createdAt: new Date(),
        },
      ];

      const result = formatGivenWhenThen(criteria);

      expect(result.given).toContain('user is authenticated');
      expect(result.then).toContain('system SHALL allow access');
    });

    it('should handle multiple criteria', () => {
      const criteria: AcceptanceCriterion[] = [
        {
          id: '1',
          description: 'WHEN user submits form THEN data SHALL be validated',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: 'req1',
          createdAt: new Date(),
        },
        {
          id: '2',
          description: 'IF validation fails THEN error SHALL be displayed',
          type: 'RULE',
          confidence: 0.85,
          requirementId: 'req1',
          createdAt: new Date(),
        },
      ];

      const result = formatGivenWhenThen(criteria);

      expect(result.when).toHaveLength(1);
      expect(result.given).toHaveLength(1);
      expect(result.then).toHaveLength(2);
    });
  });

  describe('mapPriority', () => {
    it('should map CRITICAL to Highest', () => {
      expect(mapPriority('CRITICAL')).toBe('Highest');
    });

    it('should map HIGH to High', () => {
      expect(mapPriority('HIGH')).toBe('High');
    });

    it('should map MEDIUM to Medium', () => {
      expect(mapPriority('MEDIUM')).toBe('Medium');
    });

    it('should map LOW to Low', () => {
      expect(mapPriority('LOW')).toBe('Low');
    });

    it('should use custom mapping if provided', () => {
      const customMapping = {
        CRITICAL: 'P0',
        HIGH: 'P1',
        MEDIUM: 'P2',
        LOW: 'P3',
      };

      expect(mapPriority('CRITICAL', customMapping)).toBe('P0');
      expect(mapPriority('HIGH', customMapping)).toBe('P1');
    });
  });

  describe('determineIssueType', () => {
    it('should return Epic for business rules', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Business Rule',
        description: 'A business rule',
        type: 'BUSINESS_RULE',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(determineIssueType(requirement)).toBe('Epic');
    });

    it('should return Story for user stories', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'User Story',
        description: 'As a user, I want...',
        type: 'USER_STORY',
        category: 'SCOPE',
        priority: 'MEDIUM',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(determineIssueType(requirement)).toBe('Story');
    });

    it('should return Task for other requirements', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Functional Requirement',
        description: 'System shall...',
        type: 'FUNCTIONAL',
        category: 'CONSTRAINT',
        priority: 'LOW',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(determineIssueType(requirement)).toBe('Task');
    });

    it('should return Epic for long descriptions', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Complex Requirement',
        description: 'A'.repeat(600), // Long description
        type: 'FUNCTIONAL',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(determineIssueType(requirement)).toBe('Epic');
    });
  });

  describe('generateLabels', () => {
    it('should generate labels from requirement', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Test Requirement',
        description: 'Test',
        type: 'USER_STORY',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const labels = generateLabels(requirement);

      expect(labels).toContain('user-story');
      expect(labels).toContain('scope');
      expect(labels).toContain('high-confidence');
    });

    it('should add prefix if provided', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Test',
        description: 'Test',
        type: 'FUNCTIONAL',
        category: 'CONSTRAINT',
        priority: 'MEDIUM',
        confidence: 0.8,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const labels = generateLabels(requirement, 'project-x');

      expect(labels).toContain('project-x');
    });

    it('should add needs-review for low confidence', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Test',
        description: 'Test',
        type: 'FUNCTIONAL',
        category: 'ASSUMPTION',
        priority: 'LOW',
        confidence: 0.6,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const labels = generateLabels(requirement);

      expect(labels).toContain('needs-review');
    });
  });

  describe('createRequirementMapping', () => {
    it('should create complete mapping', () => {
      const requirement: ExtractedRequirement = {
        id: 'req-123',
        title: 'User Authentication',
        description: 'As a user, I want to log in',
        type: 'USER_STORY',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.95,
        status: 'APPROVED',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mapping = createRequirementMapping(requirement, 'auth');

      expect(mapping.requirementId).toBe('req-123');
      expect(mapping.requirementType).toBe('USER_STORY');
      expect(mapping.issueType).toBe('Story');
      expect(mapping.priority).toBe('High');
      expect(mapping.labels).toContain('auth');
      expect(mapping.labels).toContain('user-story');
      expect(mapping.labels).toContain('high-confidence');
    });
  });

  describe('createJiraDescription', () => {
    it('should create description with acceptance criteria', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Login Feature',
        description: 'Users should be able to log in',
        type: 'USER_STORY',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const criteria: AcceptanceCriterion[] = [
        {
          id: '1',
          description: 'WHEN user enters valid credentials THEN system SHALL authenticate',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: '1',
          createdAt: new Date(),
        },
      ];

      const adf = createJiraDescription(requirement, criteria);

      expect(adf.type).toBe('doc');
      expect(adf.version).toBe(1);
      expect(adf.content.length).toBeGreaterThan(0);
    });

    it('should include document URL if provided', () => {
      const requirement: ExtractedRequirement = {
        id: '1',
        title: 'Test',
        description: 'Test description',
        type: 'FUNCTIONAL',
        category: 'SCOPE',
        priority: 'MEDIUM',
        confidence: 0.8,
        status: 'DRAFT',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const adf = createJiraDescription(requirement, [], 'https://example.com/doc/123');

      const adfString = JSON.stringify(adf);
      expect(adfString).toContain('Source Document');
      expect(adfString).toContain('https://example.com/doc/123');
    });
  });
});
