/**
 * Integration tests for Jira Integration
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { JiraIntegrationService } from '../service';
import { JiraClient } from '../client';
import type { JiraConfig, JiraExportOptions } from '../types';
import type { MeetingDocumentGenerator } from '@autobotz-pm/types';

type ExtractedRequirement = MeetingDocumentGenerator.ExtractedRequirement;
type AcceptanceCriterion = MeetingDocumentGenerator.AcceptanceCriterion;
type DocumentModel = MeetingDocumentGenerator.DocumentModel;

describe('Jira Integration - End-to-End', () => {
  // These tests require actual Jira credentials
  // Skip if not in integration test environment
  const skipIntegration = !process.env.JIRA_BASE_URL || !process.env.JIRA_API_TOKEN;

  const config: JiraConfig = {
    baseUrl: process.env.JIRA_BASE_URL || 'https://test.atlassian.net',
    username: process.env.JIRA_USERNAME || 'test@example.com',
    apiToken: process.env.JIRA_API_TOKEN || 'test-token',
  };

  const testProjectKey = process.env.JIRA_TEST_PROJECT || 'TEST';

  describe('Full Export Workflow', () => {
    it.skipIf(skipIntegration)('should export document with requirements to Jira', async () => {
      const service = new JiraIntegrationService(config);

      const document: DocumentModel = {
        id: 'test-doc-1',
        title: 'Integration Test Document',
        type: 'BRD',
        content: 'Test content',
        status: 'DRAFT',
        authorId: 'test-user',
        orgId: 'test-org',
        version: 1,
        securityLevel: 'INTERNAL',
        isEncrypted: false,
        accessLevel: 'ORGANIZATION',
        approvalRequired: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-test-1',
          title: 'Test User Login Requirement',
          description: 'As a user, I want to log in to the system',
          type: 'USER_STORY',
          category: 'SCOPE',
          priority: 'HIGH',
          confidence: 0.95,
          status: 'DRAFT',
          extractedBy: 'test-user',
          orgId: 'test-org',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const criteria = new Map<string, AcceptanceCriterion[]>();
      criteria.set('req-test-1', [
        {
          id: 'ac-test-1',
          description: 'WHEN user enters valid credentials THEN system SHALL authenticate user',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: 'req-test-1',
          createdAt: new Date(),
        },
        {
          id: 'ac-test-2',
          description: 'IF authentication fails THEN system SHALL display error message',
          type: 'RULE',
          confidence: 0.85,
          requirementId: 'req-test-1',
          createdAt: new Date(),
        },
      ]);

      const options: JiraExportOptions = {
        projectKey: testProjectKey,
        createEpic: true,
        epicName: 'Integration Test Epic',
        labelPrefix: 'integration-test',
      };

      const result = await service.exportDocument(document, requirements, criteria, options);

      expect(result.success).toBe(true);
      expect(result.epicKey).toBeDefined();
      expect(result.storyKeys).toHaveLength(1);
      expect(result.issueLinks).toHaveLength(1);
      expect(result.issueLinks[0].issueType).toBe('Story');

      // Cleanup: Note the issue keys for manual cleanup if needed
      console.log('Created Epic:', result.epicKey);
      console.log('Created Stories:', result.storyKeys);
    }, 30000);

    it.skipIf(skipIntegration)('should handle Given/When/Then formatting correctly', async () => {
      const service = new JiraIntegrationService(config);

      const requirement: ExtractedRequirement = {
        id: 'req-gwt-test',
        title: 'Test Given/When/Then Formatting',
        description: 'Test acceptance criteria formatting',
        type: 'FUNCTIONAL',
        category: 'SCOPE',
        priority: 'MEDIUM',
        confidence: 0.9,
        status: 'DRAFT',
        extractedBy: 'test-user',
        orgId: 'test-org',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const criteria: AcceptanceCriterion[] = [
        {
          id: 'ac-1',
          description: 'WHEN user clicks submit button THEN form SHALL be validated',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: 'req-gwt-test',
          createdAt: new Date(),
        },
        {
          id: 'ac-2',
          description: 'IF validation passes THEN data SHALL be saved',
          type: 'RULE',
          confidence: 0.85,
          requirementId: 'req-gwt-test',
          createdAt: new Date(),
        },
      ];

      const options: JiraExportOptions = {
        projectKey: testProjectKey,
        labelPrefix: 'gwt-test',
      };

      const issueKey = await service['createIssueFromRequirement'](
        requirement,
        criteria,
        options
      );

      expect(issueKey).toMatch(/^[A-Z]+-\d+$/);

      // Verify the issue was created with proper formatting
      const client = new JiraClient(config);
      const issue = await client.getIssue(issueKey);

      expect(issue.fields.summary).toBe(requirement.title);
      expect(issue.fields.labels).toContain('gwt-test');

      console.log('Created issue with GWT formatting:', issueKey);
    }, 30000);

    it.skipIf(skipIntegration)('should map priorities correctly', async () => {
      const service = new JiraIntegrationService(config);

      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-priority-1',
          title: 'Critical Priority Test',
          description: 'Test critical priority mapping',
          type: 'FUNCTIONAL',
          category: 'SCOPE',
          priority: 'CRITICAL',
          confidence: 0.9,
          status: 'DRAFT',
          extractedBy: 'test-user',
          orgId: 'test-org',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'req-priority-2',
          title: 'Low Priority Test',
          description: 'Test low priority mapping',
          type: 'FUNCTIONAL',
          category: 'SCOPE',
          priority: 'LOW',
          confidence: 0.9,
          status: 'DRAFT',
          extractedBy: 'test-user',
          orgId: 'test-org',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const options: JiraExportOptions = {
        projectKey: testProjectKey,
        labelPrefix: 'priority-test',
      };

      const issueLinks = await service.bulkExportRequirements(
        requirements,
        new Map(),
        options
      );

      expect(issueLinks).toHaveLength(2);

      // Verify priorities
      const client = new JiraClient(config);
      const criticalIssue = await client.getIssue(issueLinks[0].issueKey);
      const lowIssue = await client.getIssue(issueLinks[1].issueKey);

      expect(criticalIssue.fields.priority?.name).toBe('Highest');
      expect(lowIssue.fields.priority?.name).toBe('Low');

      console.log('Created priority test issues:', issueLinks.map(l => l.issueKey));
    }, 30000);
  });

  describe('Traceability and Linking', () => {
    it.skipIf(skipIntegration)('should add traceability comments', async () => {
      const service = new JiraIntegrationService(config);
      const client = new JiraClient(config);

      // Create a test issue first
      const issue = await client.createIssue({
        fields: {
          project: { key: testProjectKey },
          summary: 'Traceability Test Issue',
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Test issue for traceability' }],
              },
            ],
          },
          issuetype: { name: 'Task' },
        },
      });

      // Add traceability comment
      await service.addTraceabilityComment(
        issue.key,
        'req-trace-123',
        ['transcript-1.txt', 'meeting-notes-2.docx']
      );

      console.log('Added traceability to issue:', issue.key);

      expect(issue.key).toBeDefined();
    }, 30000);

    it.skipIf(skipIntegration)('should add remote links to documents', async () => {
      const service = new JiraIntegrationService(config);
      const client = new JiraClient(config);

      // Create a test issue
      const issue = await client.createIssue({
        fields: {
          project: { key: testProjectKey },
          summary: 'Remote Link Test Issue',
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Test issue for remote links' }],
              },
            ],
          },
          issuetype: { name: 'Task' },
        },
      });

      // Add remote link
      await client.addRemoteLink(issue.key, {
        object: {
          url: 'https://example.com/document/123',
          title: 'Source Document',
          summary: 'Original requirement document',
          icon: {
            url16x16: 'https://example.com/icon.png',
            title: 'Document',
          },
        },
      });

      // Verify link was added
      const links = await client.getRemoteLinks(issue.key);
      expect(links.length).toBeGreaterThan(0);

      console.log('Added remote link to issue:', issue.key);
    }, 30000);
  });

  describe('Sync and Search', () => {
    it.skipIf(skipIntegration)('should find linked issues by label', async () => {
      const service = new JiraIntegrationService(config);

      // Create a test issue with specific label
      const client = new JiraClient(config);
      const testLabel = `doc-search-test-${Date.now()}`;

      await client.createIssue({
        fields: {
          project: { key: testProjectKey },
          summary: 'Search Test Issue',
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Test issue for search' }],
              },
            ],
          },
          issuetype: { name: 'Task' },
          labels: [testLabel],
        },
      });

      // Search for the issue
      const foundIssues = await client.searchIssues({
        jql: `project = ${testProjectKey} AND labels = "${testLabel}"`,
        maxResults: 10,
      });

      expect(foundIssues.issues.length).toBeGreaterThan(0);
      expect(foundIssues.issues[0].fields.labels).toContain(testLabel);

      console.log('Found issues with label:', testLabel);
    }, 30000);
  });
});
