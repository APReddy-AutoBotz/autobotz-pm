/**
 * Jira Integration Service
 * High-level service for exporting documents and requirements to Jira
 */

import { JiraClient } from './client';
import {
  createJiraDescription,
  mapPriority,
  determineIssueType,
  generateLabels,
  createRequirementMapping,
} from './converter';
import type {
  JiraConfig,
  JiraExportOptions,
  JiraExportResult,
  JiraSyncStatus,
  IssueLink,
  RequirementToIssueMapping,
} from './types';
import type { MeetingDocumentGenerator } from '@autobotz-pm/types';

type ExtractedRequirement = MeetingDocumentGenerator.ExtractedRequirement;
type AcceptanceCriterion = MeetingDocumentGenerator.AcceptanceCriterion;
type DocumentModel = MeetingDocumentGenerator.DocumentModel;

export class JiraIntegrationService {
  private client: JiraClient;

  constructor(config: JiraConfig) {
    this.client = new JiraClient(config);
  }

  /**
   * Export document requirements to Jira
   */
  async exportDocument(
    document: DocumentModel,
    requirements: ExtractedRequirement[],
    acceptanceCriteria: Map<string, AcceptanceCriterion[]>,
    options: JiraExportOptions
  ): Promise<JiraExportResult> {
    try {
      // Validate project exists
      await this.client.getProject(options.projectKey);

      const result: JiraExportResult = {
        success: true,
        storyKeys: [],
        storyUrls: [],
        issueLinks: [],
      };

      // Create Epic if requested
      let epicKey: string | undefined;
      if (options.createEpic) {
        epicKey = await this.createEpic(document, options);
        result.epicKey = epicKey;
        result.epicUrl = `${this.client['baseUrl']}/browse/${epicKey}`;
      }

      // Create issues for each requirement
      for (const requirement of requirements) {
        const criteria = acceptanceCriteria.get(requirement.id) || [];
        const issueKey = await this.createIssueFromRequirement(
          requirement,
          criteria,
          options,
          epicKey
        );

        result.storyKeys.push(issueKey);
        result.storyUrls.push(`${this.client['baseUrl']}/browse/${issueKey}`);
        result.issueLinks.push({
          requirementId: requirement.id,
          issueKey,
          issueUrl: `${this.client['baseUrl']}/browse/${issueKey}`,
          issueType: determineIssueType(requirement),
        });

        // Add remote link to document if URL provided
        if (options.linkToDocument && options.documentUrl) {
          await this.addDocumentLink(issueKey, document, options.documentUrl);
        }
      }

      return result;
    } catch (error) {
      return {
        success: false,
        storyKeys: [],
        storyUrls: [],
        issueLinks: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Create Epic from document
   */
  private async createEpic(
    document: DocumentModel,
    options: JiraExportOptions
  ): Promise<string> {
    const epicName = options.epicName || document.title;
    
    const description = {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `Epic for ${document.type} document: ${document.title}`,
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `Document Type: ${document.type}`,
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `Status: ${document.status}`,
            },
          ],
        },
      ],
    };

    const labels = [options.labelPrefix, document.type.toLowerCase(), 'auto-generated'].filter(Boolean) as string[];

    const issue = await this.client.createIssue({
      fields: {
        project: {
          key: options.projectKey,
        },
        summary: epicName,
        description,
        issuetype: {
          name: 'Epic',
        },
        labels,
      },
    });

    return issue.key;
  }

  /**
   * Create Jira issue from requirement
   */
  private async createIssueFromRequirement(
    requirement: ExtractedRequirement,
    criteria: AcceptanceCriterion[],
    options: JiraExportOptions,
    epicKey?: string
  ): Promise<string> {
    const issueType = determineIssueType(requirement);
    const priority = mapPriority(requirement.priority, options.priorityMapping as Record<string, string> | undefined);
    const labels = generateLabels(requirement, options.labelPrefix);
    const description = createJiraDescription(requirement, criteria, options.documentUrl);

    const issueRequest: any = {
      fields: {
        project: {
          key: options.projectKey,
        },
        summary: requirement.title,
        description,
        issuetype: {
          name: issueType,
        },
        priority: {
          name: priority,
        },
        labels,
      },
    };

    // Link to Epic if provided and not creating an Epic
    if (epicKey && issueType !== 'Epic') {
      issueRequest.fields.parent = {
        key: epicKey,
      };
    }

    // Add assignee if provided
    if (options.assignee) {
      issueRequest.fields.assignee = {
        accountId: options.assignee,
      };
    }

    const issue = await this.client.createIssue(issueRequest);
    return issue.key;
  }

  /**
   * Add remote link to document
   */
  private async addDocumentLink(
    issueKey: string,
    document: DocumentModel,
    documentUrl: string
  ): Promise<void> {
    await this.client.addRemoteLink(issueKey, {
      object: {
        url: documentUrl,
        title: `${document.type}: ${document.title}`,
        summary: `Source document for this requirement`,
        icon: {
          url16x16: 'https://example.com/document-icon.png',
          title: 'Document',
        },
      },
    });
  }

  /**
   * Get requirement to issue mappings
   */
  async getRequirementMappings(
    requirements: ExtractedRequirement[],
    options: JiraExportOptions
  ): Promise<RequirementToIssueMapping[]> {
    return requirements.map(req => createRequirementMapping(req, options.labelPrefix));
  }

  /**
   * Sync status from Jira back to document
   */
  async syncFromJira(
    documentId: string,
    issueKeys: string[]
  ): Promise<JiraSyncStatus> {
    try {
      const issues = await Promise.all(
        issueKeys.map(key => this.client.getIssue(key))
      );

      const epicKey = issues.find(i => i.fields.issuetype.name === 'Epic')?.key;

      const syncStatus: JiraSyncStatus = {
        documentId,
        jiraIssueKeys: issueKeys,
        lastSyncedAt: new Date(),
        syncDirection: 'from_jira',
        status: 'synced',
      };

      if (epicKey) {
        syncStatus.jiraEpicKey = epicKey;
      }

      return syncStatus;
    } catch (error) {
      return {
        documentId,
        jiraIssueKeys: issueKeys,
        lastSyncedAt: new Date(),
        syncDirection: 'from_jira',
        status: 'error',
      };
    }
  }

  /**
   * Search for issues linked to a document
   */
  async findLinkedIssues(documentId: string, projectKey: string): Promise<string[]> {
    const jql = `project = ${projectKey} AND labels = "doc-${documentId}"`;
    
    const response = await this.client.searchIssues({
      jql,
      maxResults: 100,
      fields: ['key'],
    });

    return response.issues.map(issue => issue.key);
  }

  /**
   * Update issue with new requirement data
   */
  async updateIssueFromRequirement(
    issueKey: string,
    requirement: ExtractedRequirement,
    criteria: AcceptanceCriterion[],
    documentUrl?: string
  ): Promise<void> {
    const description = createJiraDescription(requirement, criteria, documentUrl);
    const priority = mapPriority(requirement.priority);

    await this.client.updateIssue(issueKey, {
      fields: {
        summary: requirement.title,
        description,
        priority: {
          id: '',
          name: priority,
        },
      },
    });
  }

  /**
   * Add traceability comment to issue
   */
  async addTraceabilityComment(
    issueKey: string,
    requirementId: string,
    sources: string[]
  ): Promise<void> {
    const comment = `**Traceability Information**\n\nRequirement ID: ${requirementId}\n\nSources:\n${sources.map(s => `- ${s}`).join('\n')}`;
    await this.client.addComment(issueKey, comment);
  }

  /**
   * Bulk export requirements with progress tracking
   */
  async bulkExportRequirements(
    requirements: ExtractedRequirement[],
    acceptanceCriteria: Map<string, AcceptanceCriterion[]>,
    options: JiraExportOptions,
    onProgress?: (current: number, total: number) => void
  ): Promise<IssueLink[]> {
    const issueLinks: IssueLink[] = [];
    let epicKey: string | undefined;

    // Create Epic first if requested
    if (options.createEpic && options.epicName) {
      const epicIssue = await this.client.createIssue({
        fields: {
          project: { key: options.projectKey },
          summary: options.epicName,
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Epic for bulk requirement export' }],
              },
            ],
          },
          issuetype: { name: 'Epic' },
          labels: [options.labelPrefix].filter(Boolean) as string[],
        },
      });
      epicKey = epicIssue.key;
    }

    // Create issues for each requirement
    for (let i = 0; i < requirements.length; i++) {
      const requirement = requirements[i];
      if (!requirement) continue;
      
      const criteria = acceptanceCriteria.get(requirement.id) || [];

      try {
        const issueKey = await this.createIssueFromRequirement(
          requirement,
          criteria,
          options,
          epicKey
        );

        issueLinks.push({
          requirementId: requirement.id,
          issueKey,
          issueUrl: `${this.client['baseUrl']}/browse/${issueKey}`,
          issueType: determineIssueType(requirement),
        });

        if (onProgress) {
          onProgress(i + 1, requirements.length);
        }
      } catch (error) {
        console.error(`Failed to create issue for requirement ${requirement.id}:`, error);
      }
    }

    return issueLinks;
  }
}
