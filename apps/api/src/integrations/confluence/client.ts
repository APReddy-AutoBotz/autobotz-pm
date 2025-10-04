/**
 * Confluence API Client
 * Handles low-level API communication with Confluence
 */

import type {
  ConfluenceConfig,
  ConfluencePage,
  ConfluencePageCreateRequest,
  ConfluencePageUpdateRequest,
  ConfluenceSpace,
  ConfluenceAttachment,
} from './types';

export class ConfluenceClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(config: ConfluenceConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    
    // Support both Basic Auth (username + API token) and OAuth (access token)
    if (config.accessToken) {
      this.authHeader = `Bearer ${config.accessToken}`;
    } else if (config.username && config.apiToken) {
      const credentials = Buffer.from(`${config.username}:${config.apiToken}`).toString('base64');
      this.authHeader = `Basic ${credentials}`;
    } else {
      throw new Error('Confluence authentication credentials required');
    }
  }

  /**
   * Get space by key
   */
  async getSpace(spaceKey: string): Promise<ConfluenceSpace> {
    const response = await this.request<ConfluenceSpace>(
      `/wiki/api/v2/spaces?keys=${spaceKey}`
    );
    
    if (!response || !response.results || response.results.length === 0) {
      throw new Error(`Space not found: ${spaceKey}`);
    }
    
    return response.results[0];
  }

  /**
   * Create a new page
   */
  async createPage(request: ConfluencePageCreateRequest): Promise<ConfluencePage> {
    return this.request<ConfluencePage>('/wiki/api/v2/pages', {
      method: 'POST',
      body: JSON.stringify({
        spaceId: request.spaceId,
        status: request.status || 'current',
        title: request.title,
        parentId: request.parentId,
        body: request.body,
      }),
    });
  }

  /**
   * Update an existing page
   */
  async updatePage(request: ConfluencePageUpdateRequest): Promise<ConfluencePage> {
    return this.request<ConfluencePage>(`/wiki/api/v2/pages/${request.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        id: request.id,
        status: request.status || 'current',
        title: request.title,
        body: request.body,
        version: request.version,
      }),
    });
  }

  /**
   * Get page by ID
   */
  async getPage(pageId: string): Promise<ConfluencePage> {
    return this.request<ConfluencePage>(
      `/wiki/api/v2/pages/${pageId}?body-format=storage`
    );
  }

  /**
   * Get page by title in space
   */
  async getPageByTitle(spaceId: string, title: string): Promise<ConfluencePage | null> {
    const response = await this.request<{ results: ConfluencePage[] }>(
      `/wiki/api/v2/pages?space-id=${spaceId}&title=${encodeURIComponent(title)}`
    );
    
    return response.results && response.results.length > 0 ? response.results[0] : null;
  }

  /**
   * Upload attachment to page
   */
  async uploadAttachment(
    pageId: string,
    filename: string,
    content: Buffer,
    mimeType: string
  ): Promise<ConfluenceAttachment> {
    const formData = new FormData();
    const blob = new Blob([content], { type: mimeType });
    formData.append('file', blob, filename);
    formData.append('minorEdit', 'true');

    const response = await fetch(
      `${this.baseUrl}/wiki/rest/api/content/${pageId}/child/attachment`,
      {
        method: 'POST',
        headers: {
          'Authorization': this.authHeader,
          'X-Atlassian-Token': 'no-check',
        },
        body: formData,
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to upload attachment: ${error}`);
    }

    const data = await response.json();
    return data.results[0];
  }

  /**
   * Get attachments for a page
   */
  async getAttachments(pageId: string): Promise<ConfluenceAttachment[]> {
    const response = await this.request<{ results: ConfluenceAttachment[] }>(
      `/wiki/rest/api/content/${pageId}/child/attachment`
    );
    
    return response.results || [];
  }

  /**
   * Delete attachment
   */
  async deleteAttachment(attachmentId: string): Promise<void> {
    await this.request(`/wiki/rest/api/content/${attachmentId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Search pages by CQL (Confluence Query Language)
   */
  async searchPages(cql: string): Promise<ConfluencePage[]> {
    const response = await this.request<{ results: ConfluencePage[] }>(
      `/wiki/rest/api/content/search?cql=${encodeURIComponent(cql)}&expand=body.storage,version`
    );
    
    return response.results || [];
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
      throw new Error(`Confluence API error (${response.status}): ${error}`);
    }

    return response.json();
  }
}
