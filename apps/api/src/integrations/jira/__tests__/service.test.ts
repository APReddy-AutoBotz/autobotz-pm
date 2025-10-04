/**
 * Tests for Jira Integration Service
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JiraIntegrationService } from '../service';
import { JiraClient } from '../client';
import type { JiraConfig, JiraExportOptions } from '../types';
import type { MeetingDocumentGenerator } from '@autobotz-pm/types';

type ExtractedRequirement = MeetingDocumentGenerator.ExtractedRequirement;
type AcceptanceCriterion = MeetingDocumentGenerator.AcceptanceCriterion;
type DocumentModel = MeetingDocumentGenerator.DocumentModel;

// Mock JiraClient
vi.mock('../client');

describe('JiraIntegrationService', () => {
  let service: JiraIntegrationService;
  let mockClient: any;
  const config: JiraConfig = {
    baseUrl: 'https://test.atlassian.net',
    username: 'test@example.com',
    apiToken: 'test-token',
  };

  beforeEach(() => {
    mockClient = {
      getProject: vi.fn(),
      createIssue: vi.fn(),
      addRemoteLink: vi.fn(),
      searchIssues: vi.fn(),
      updateIssue: vi.fn(),
      addComment: vi.fn(),
      getIssue: vi.fn(),
      baseUrl: 'https://test.atlassian.net',
    };

    vi.mocked(JiraClient).mockImplementation(() => mockClient);
    service = new JiraIntegrationService(config);
  });

  describe('exportDocument', () => {
    it('should export document with requirements to Jira', async () => {
      const document: DocumentModel = {
        id: 'doc-1',
        title: 'Test Document',
        type: 'BRD',
        content: 'Test content',
        status: 'DRAFT',
        authorId: 'user1',
        orgId: 'org1',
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
          id: 'req-1',
          title: 'User Login',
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
        },
      ];

      const criteria = new Map<string, AcceptanceCriterion[]>();
      criteria.set('req-1', [
        {
          id: 'ac-1',
          description: 'WHEN user enters credentials THEN system SHALL authenticate',
          type: 'GIVEN_WHEN_THEN',
          confidence: 0.9,
          requirementId: 'req-1',
          createdAt: new Date(),
        },
      ]);

      const options: JiraExportOptions = {
        projectKey: 'TEST',
        createEpic: false,
      };

      mockClient.getProject.mockResolvedValue({ id: '1', key: 'TEST', name: 'Test Project' });
      mockClient.createIssue.mockResolvedValue({
        id: '10001',
        key: 'TEST-1',
        self: 'https://test.atlassian.net/rest/api/3/issue/10001',
        fields: {},
      });

      const result = await service.exportDocument(document, requirements, criteria, options);

      expect(result.success).toBe(true);
      expect(result.storyKeys).toHaveLength(1);
      expect(result.storyKeys[0]).toBe('TEST-1');
      expect(mockClient.createIssue).toHaveBeenCalled();
    });

    it('should create Epic when requested', async () => {
      const document: DocumentModel = {
        id: 'doc-1',
        title: 'Test Document',
        type: 'PRD',
        content: 'Test',
        status: 'DRAFT',
        authorId: 'user1',
        orgId: 'org1',
        version: 1,
        securityLevel: 'INTERNAL',
        isEncrypted: false,
        accessLevel: 'ORGANIZATION',
        approvalRequired: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const requirements: ExtractedRequirement[] = [];
      const criteria = new Map<string, AcceptanceCriterion[]>();
      const options: JiraExportOptions = {
        projectKey: 'TEST',
        createEpic: true,
        epicName: 'Test Epic',
      };

      mockClient.getProject.mockResolvedValue({ id: '1', key: 'TEST' });
      mockClient.createIssue.mockResolvedValue({
        id: '10001',
        key: 'TEST-1',
        self: 'https://test.atlassian.net/rest/api/3/issue/10001',
        fields: {},
      });

      const result = await service.exportDocument(document, requirements, criteria, options);

      expect(result.success).toBe(true);
      expect(result.epicKey).toBe('TEST-1');
      expect(mockClient.createIssue).toHaveBeenCalledWith(
        expect.objectContaining({
          fields: expect.objectContaining({
            issuetype: { name: 'Epic' },
          }),
        })
      );
    });

    it('should add document links when requested', async () => {
      const document: DocumentModel = {
        id: 'doc-1',
        title: 'Test',
        type: 'BRD',
        content: 'Test',
        status: 'DRAFT',
        authorId: 'user1',
        orgId: 'org1',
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
          id: 'req-1',
          title: 'Test Requirement',
          description: 'Test',
          type: 'FUNCTIONAL',
          category: 'SCOPE',
          priority: 'MEDIUM',
          confidence: 0.8,
          status: 'DRAFT',
          extractedBy: 'user1',
          orgId: 'org1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const options: JiraExportOptions = {
        projectKey: 'TEST',
        linkToDocument: true,
        documentUrl: 'https://example.com/doc/1',
      };

      mockClient.getProject.mockResolvedValue({ id: '1', key: 'TEST' });
      mockClient.createIssue.mockResolvedValue({
        id: '10001',
        key: 'TEST-1',
        self: 'https://test.atlassian.net/rest/api/3/issue/10001',
        fields: {},
      });

      await service.exportDocument(document, requirements, new Map(), options);

      expect(mockClient.addRemoteLink).toHaveBeenCalledWith(
        'TEST-1',
        expect.objectContaining({
          object: expect.objectContaining({
            url: 'https://example.com/doc/1',
          }),
        })
      );
    });

    it('should handle export errors gracefully', async () => {
      const document: DocumentModel = {
        id: 'doc-1',
        title: 'Test',
        type: 'BRD',
        content: 'Test',
        status: 'DRAFT',
        authorId: 'user1',
        orgId: 'org1',
        version: 1,
        securityLevel: 'INTERNAL',
        isEncrypted: false,
        accessLevel: 'ORGANIZATION',
        approvalRequired: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const options: JiraExportOptions = {
        projectKey: 'INVALID',
      };

      mockClient.getProject.mockRejectedValue(new Error('Project not found'));

      const result = await service.exportDocument(document, [], new Map(), options);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Project not found');
    });
  });

  describe('bulkExportRequirements', () => {
    it('should export multiple requirements with progress tracking', async () => {
      const requirements: ExtractedRequirement[] = [
        {
          id: 'req-1',
          title: 'Requirement 1',
          description: 'Test 1',
          type: 'FUNCTIONAL',
          category: 'SCOPE',
          priority: 'HIGH',
          confidence: 0.9,
          status: 'DRAFT',
          extractedBy: 'user1',
          orgId: 'org1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'req-2',
          title: 'Requirement 2',
          description: 'Test 2',
          type: 'USER_STORY',
          category: 'SCOPE',
          priority: 'MEDIUM',
          confidence: 0.85,
          status: 'DRAFT',
          extractedBy: 'user1',
          orgId: 'org1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const options: JiraExportOptions = {
        projectKey: 'TEST',
      };

      mockClient.createIssue.mockResolvedValueOnce({
        key: 'TEST-1',
        id: '1',
        self: 'url',
        fields: {},
      });
      mockClient.createIssue.mockResolvedValueOnce({
        key: 'TEST-2',
        id: '2',
        self: 'url',
        fields: {},
      });

      const progressCallback = vi.fn();
      const issueLinks = await service.bulkExportRequirements(
        requirements,
        new Map(),
        options,
        progressCallback
      );

      expect(issueLinks).toHaveLength(2);
      expect(progressCallback).toHaveBeenCalledWith(1, 2);
      expect(progressCallback).toHaveBeenCalledWith(2, 2);
    });
  });

  describe('syncFromJira', () => {
    it('should sync status from Jira', async () => {
      const issueKeys = ['TEST-1', 'TEST-2'];

      mockClient.getIssue.mockResolvedValueOnce({
        key: 'TEST-1',
        fields: { issuetype: { name: 'Story' } },
      });
      mockClient.getIssue.mockResolvedValueOnce({
        key: 'TEST-2',
        fields: { issuetype: { name: 'Task' } },
      });

      const syncStatus = await service.syncFromJira('doc-1', issueKeys);

      expect(syncStatus.documentId).toBe('doc-1');
      expect(syncStatus.jiraIssueKeys).toEqual(issueKeys);
      expect(syncStatus.status).toBe('synced');
    });
  });

  describe('findLinkedIssues', () => {
    it('should find issues linked to document', async () => {
      mockClient.searchIssues.mockResolvedValue({
        issues: [
          { key: 'TEST-1', fields: {} },
          { key: 'TEST-2', fields: {} },
        ],
        total: 2,
        startAt: 0,
        maxResults: 100,
      });

      const issueKeys = await service.findLinkedIssues('doc-123', 'TEST');

      expect(issueKeys).toEqual(['TEST-1', 'TEST-2']);
      expect(mockClient.searchIssues).toHaveBeenCalledWith(
        expect.objectContaining({
          jql: expect.stringContaining('doc-123'),
        })
      );
    });
  });

  describe('updateIssueFromRequirement', () => {
    it('should update issue with new requirement data', async () => {
      const requirement: ExtractedRequirement = {
        id: 'req-1',
        title: 'Updated Requirement',
        description: 'Updated description',
        type: 'FUNCTIONAL',
        category: 'SCOPE',
        priority: 'HIGH',
        confidence: 0.9,
        status: 'APPROVED',
        extractedBy: 'user1',
        orgId: 'org1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await service.updateIssueFromRequirement('TEST-1', requirement, []);

      expect(mockClient.updateIssue).toHaveBeenCalledWith(
        'TEST-1',
        expect.objectContaining({
          fields: expect.objectContaining({
            summary: 'Updated Requirement',
          }),
        })
      );
    });
  });

  describe('addTraceabilityComment', () => {
    it('should add traceability comment to issue', async () => {
      const sources = ['transcript-1', 'document-2'];

      await service.addTraceabilityComment('TEST-1', 'req-123', sources);

      expect(mockClient.addComment).toHaveBeenCalledWith(
        'TEST-1',
        expect.stringContaining('req-123')
      );
      expect(mockClient.addComment).toHaveBeenCalledWith(
        'TEST-1',
        expect.stringContaining('transcript-1')
      );
    });
  });
});
