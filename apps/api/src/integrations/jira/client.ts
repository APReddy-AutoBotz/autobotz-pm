/**
 * Jira API Client
 * Handles low-level API communication with Jira
 */

import type {
  JiraConfig,
  JiraProject,
  JiraIssue,
  JiraIssueCreateRequest,
  JiraIssueUpdateRequest,
  JiraSearchRequest,
  JiraSearchResponse,
  JiraRemoteLink,
  JiraIssueType,
  JiraPriority,
} from './types';

export class JiraClient {
  private baseUrl: string;
  private authHeader: string;
  private apiVersion: string = '3'; // Jira Cloud API v3

  constructor(config: JiraConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    
    // Support both Basic Auth (username + API token) and OAuth (access token)
    if (config.accessToken) {
      this.authHeader = `Bearer ${config.accessToken}`;
    } else if (config.username && config.apiToken) {
      const credentials = Buffer.from(`${config.username}:${config.apiToken}`).toString('base64');
      this.authHeader = `Basic ${credentials}`;
    } else {
      throw new Error('Jira authentication credentials required');
    }
  }

  /**
   * Get project by key
   */
  async getProject(projectKey: string): Promise<JiraProject> {
    return this.request<JiraProject>(`/rest/api/${this.apiVersion}/project/${projectKey}`);
  }

  /**
   * Get all issue types for a project
   */
  async getIssueTypes(projectKey: string): Promise<JiraIssueType[]> {
    const project = await this.getProject(projectKey);
    return this.request<JiraIssueType[]>(
      `/rest/api/${this.apiVersion}/issuetype/project?projectId=${project.id}`
    );
  }

  /**
   * Get all priorities
   */
  async getPriorities(): Promise<JiraPriority[]> {
    return this.request<JiraPriority[]>(`/rest/api/${this.apiVersion}/priority`);
  }

  /**
   * Create a new issue
   */
  async createIssue(request: JiraIssueCreateRequest): Promise<JiraIssue> {
    const response = await this.request<{ id: string; key: string; self: string }>(
      `/rest/api/${this.apiVersion}/issue`,
      {
        method: 'POST',
        body: JSON.stringify(request),
      }
    );

    // Fetch the full issue details
    return this.getIssue(response.key);
  }

  /**
   * Update an existing issue
   */
  async updateIssue(issueKey: string, request: JiraIssueUpdateRequest): Promise<void> {
    await this.request(`/rest/api/${this.apiVersion}/issue/${issueKey}`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  }

  /**
   * Get issue by key
   */
  async getIssue(issueKey: string, expand?: string[]): Promise<JiraIssue> {
    const expandParam = expand ? `?expand=${expand.join(',')}` : '';
    return this.request<JiraIssue>(
      `/rest/api/${this.apiVersion}/issue/${issueKey}${expandParam}`
    );
  }

  /**
   * Search issues using JQL
   */
  async searchIssues(request: JiraSearchRequest): Promise<JiraSearchResponse> {
    return this.request<JiraSearchResponse>(`/rest/api/${this.apiVersion}/search`, {
      method: 'POST',
      body: JSON.stringify({
        jql: request.jql,
        startAt: request.startAt || 0,
        maxResults: request.maxResults || 50,
        fields: request.fields || ['*all'],
        expand: request.expand || [],
      }),
    });
  }

  /**
   * Add remote link to issue (link to external document)
   */
  async addRemoteLink(issueKey: string, link: JiraRemoteLink): Promise<void> {
    await this.request(`/rest/api/${this.apiVersion}/issue/${issueKey}/remotelink`, {
      method: 'POST',
      body: JSON.stringify(link),
    });
  }

  /**
   * Get remote links for an issue
   */
  async getRemoteLinks(issueKey: string): Promise<JiraRemoteLink[]> {
    return this.request<JiraRemoteLink[]>(
      `/rest/api/${this.apiVersion}/issue/${issueKey}/remotelink`
    );
  }

  /**
   * Delete remote link
   */
  async deleteRemoteLink(issueKey: string, linkId: string): Promise<void> {
    await this.request(`/rest/api/${this.apiVersion}/issue/${issueKey}/remotelink/${linkId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Add comment to issue
   */
  async addComment(issueKey: string, comment: string): Promise<void> {
    await this.request(`/rest/api/${this.apiVersion}/issue/${issueKey}/comment`, {
      method: 'POST',
      body: JSON.stringify({
        body: {
          type: 'doc',
          version: 1,
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: comment,
                },
              ],
            },
          ],
        },
      }),
    });
  }

  /**
   * Transition issue to a new status
   */
  async transitionIssue(issueKey: string, transitionId: string): Promise<void> {
    await this.request(`/rest/api/${this.apiVersion}/issue/${issueKey}/transitions`, {
      method: 'POST',
      body: JSON.stringify({
        transition: {
          id: transitionId,
        },
      }),
    });
  }

  /**
   * Get available transitions for an issue
   */
  async getTransitions(issueKey: string): Promise<any[]> {
    const response = await this.request<{ transitions: any[] }>(
      `/rest/api/${this.apiVersion}/issue/${issueKey}/transitions`
    );
    return response.transitions;
  }

  /**
   * Generic request method
   */
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Jira API error (${response.status}): ${error}`);
    }

    // Handle 204 No Content responses
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }
}
