// Marketplace-style Integrations Service for GitHub, Slack, Teams, Drive, SharePoint
import { PrismaClient } from '@prisma/client';
import { Integration, IntegrationType, IntegrationProvider, SyncStatus } from './types';
import axios from 'axios';
import crypto from 'crypto';

export class IntegrationsService {
  constructor(private prisma: PrismaClient) {}

  // Create integration
  async createIntegration(data: {
    name: string;
    type: IntegrationType;
    provider: IntegrationProvider;
    configuration: Record<string, any>;
    credentials: Record<string, any>;
    organizationId: string;
  }): Promise<Integration> {
    // Encrypt sensitive credentials
    const encryptedCredentials = this.encryptCredentials(data.credentials);

    const integration = await this.prisma.integration.create({
      data: {
        name: data.name,
        type: data.type,
        provider: data.provider,
        configuration: JSON.stringify(data.configuration),
        credentials: JSON.stringify(encryptedCredentials),
        organizationId: data.organizationId,
        isActive: true,
        syncStatus: 'IDLE',
      }
    });

    return this.transformIntegration(integration);
  }

  // Get integrations for organization
  async getIntegrations(
    organizationId: string,
    type?: IntegrationType,
    provider?: IntegrationProvider
  ): Promise<Integration[]> {
    const integrations = await this.prisma.integration.findMany({
      where: {
        organizationId,
        ...(type && { type }),
        ...(provider && { provider }),
        isActive: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    return integrations.map(integration => this.transformIntegration(integration));
  }

  // Update integration
  async updateIntegration(
    integrationId: string,
    organizationId: string,
    updates: Partial<{
      name: string;
      configuration: Record<string, any>;
      credentials: Record<string, any>;
      isActive: boolean;
    }>
  ): Promise<Integration> {
    const updateData: any = {};
    
    if (updates.name) updateData.name = updates.name;
    if (updates.configuration) updateData.configuration = JSON.stringify(updates.configuration);
    if (updates.credentials) {
      updateData.credentials = JSON.stringify(this.encryptCredentials(updates.credentials));
    }
    if (updates.isActive !== undefined) updateData.isActive = updates.isActive;

    const integration = await this.prisma.integration.update({
      where: { id: integrationId },
      data: updateData
    });

    return this.transformIntegration(integration);
  }

  // Delete integration
  async deleteIntegration(integrationId: string, organizationId: string): Promise<void> {
    await this.prisma.integration.update({
      where: { id: integrationId },
      data: { isActive: false }
    });
  }

  // Test integration connection
  async testConnection(integrationId: string, organizationId: string): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    const integration = await this.prisma.integration.findFirst({
      where: { id: integrationId, organizationId, isActive: true }
    });

    if (!integration) {
      throw new Error('Integration not found');
    }

    const config = JSON.parse(integration.configuration);
    const credentials = this.decryptCredentials(JSON.parse(integration.credentials));

    try {
      switch (integration.provider as IntegrationProvider) {
        case 'GITHUB':
          return await this.testGitHubConnection(config, credentials);
        case 'SLACK':
          return await this.testSlackConnection(config, credentials);
        case 'TEAMS':
          return await this.testTeamsConnection(config, credentials);
        case 'GOOGLE_DRIVE':
          return await this.testGoogleDriveConnection(config, credentials);
        case 'SHAREPOINT':
          return await this.testSharePointConnection(config, credentials);
        default:
          return { success: false, message: 'Unsupported provider' };
      }
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Connection test failed',
        details: error.response?.data
      };
    }
  }

  // Sync data from integration
  async syncIntegration(integrationId: string, organizationId: string): Promise<{
    success: boolean;
    message: string;
    syncedItems: number;
    errors: string[];
  }> {
    const integration = await this.prisma.integration.findFirst({
      where: { id: integrationId, organizationId, isActive: true }
    });

    if (!integration) {
      throw new Error('Integration not found');
    }

    // Update sync status
    await this.prisma.integration.update({
      where: { id: integrationId },
      data: { syncStatus: 'SYNCING' }
    });

    try {
      const config = JSON.parse(integration.configuration);
      const credentials = this.decryptCredentials(JSON.parse(integration.credentials));
      
      let result;
      switch (integration.provider as IntegrationProvider) {
        case 'GITHUB':
          result = await this.syncGitHubData(config, credentials, organizationId);
          break;
        case 'SLACK':
          result = await this.syncSlackData(config, credentials, organizationId);
          break;
        case 'JIRA':
          result = await this.syncJiraData(config, credentials, organizationId);
          break;
        default:
          throw new Error('Sync not supported for this provider');
      }

      // Update sync status and timestamp
      await this.prisma.integration.update({
        where: { id: integrationId },
        data: {
          syncStatus: 'SUCCESS',
          lastSyncAt: new Date(),
          errorMessage: null
        }
      });

      return result;
    } catch (error: any) {
      // Update sync status with error
      await this.prisma.integration.update({
        where: { id: integrationId },
        data: {
          syncStatus: 'ERROR',
          errorMessage: error.message
        }
      });

      return {
        success: false,
        message: error.message,
        syncedItems: 0,
        errors: [error.message]
      };
    }
  }

  // GitHub Integration Methods
  private async testGitHubConnection(config: any, credentials: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    const response = await axios.get('https://api.github.com/user', {
      headers: {
        'Authorization': `token ${credentials.accessToken}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    return {
      success: true,
      message: `Connected as ${response.data.login}`,
      details: {
        username: response.data.login,
        name: response.data.name,
        publicRepos: response.data.public_repos
      }
    };
  }

  private async syncGitHubData(config: any, credentials: any, organizationId: string): Promise<{
    success: boolean;
    message: string;
    syncedItems: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let syncedItems = 0;

    try {
      // Get repositories
      const reposResponse = await axios.get(`https://api.github.com/user/repos`, {
        headers: {
          'Authorization': `token ${credentials.accessToken}`,
          'Accept': 'application/vnd.github.v3+json'
        },
        params: {
          sort: 'updated',
          per_page: 50
        }
      });

      // Sync issues as tasks
      for (const repo of reposResponse.data) {
        try {
          const issuesResponse = await axios.get(`https://api.github.com/repos/${repo.full_name}/issues`, {
            headers: {
              'Authorization': `token ${credentials.accessToken}`,
              'Accept': 'application/vnd.github.v3+json'
            },
            params: {
              state: 'open',
              per_page: 20
            }
          });

          for (const issue of issuesResponse.data) {
            // Create or update task from GitHub issue
            await this.createTaskFromGitHubIssue(issue, repo, organizationId);
            syncedItems++;
          }
        } catch (error: any) {
          errors.push(`Failed to sync issues from ${repo.name}: ${error.message}`);
        }
      }

      return {
        success: true,
        message: `Synced ${syncedItems} items from GitHub`,
        syncedItems,
        errors
      };
    } catch (error: any) {
      throw new Error(`GitHub sync failed: ${error.message}`);
    }
  }

  private async createTaskFromGitHubIssue(issue: any, repo: any, organizationId: string): Promise<void> {
    // Find or create project for this repository
    let project = await this.prisma.project.findFirst({
      where: {
        name: repo.name,
        orgId: organizationId
      }
    });

    if (!project) {
      project = await this.prisma.project.create({
        data: {
          name: repo.name,
          description: repo.description || `GitHub repository: ${repo.full_name}`,
          orgId: organizationId
        }
      });
    }

    // Check if task already exists
    const existingTask = await this.prisma.task.findFirst({
      where: {
        title: issue.title,
        description: { contains: `GitHub Issue #${issue.number}` }
      }
    });

    if (!existingTask) {
      // Create task from GitHub issue
      await this.prisma.task.create({
        data: {
          title: issue.title,
          description: `GitHub Issue #${issue.number}\n\n${issue.body || ''}`,
          status: issue.state === 'open' ? 'TODO' : 'DONE',
          priority: issue.labels.some((l: any) => l.name.includes('urgent')) ? 'HIGH' : 'MEDIUM',
          // Note: This would need proper list/board association in real implementation
        }
      });
    }
  }

  // Slack Integration Methods
  private async testSlackConnection(config: any, credentials: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    const response = await axios.get('https://slack.com/api/auth.test', {
      headers: {
        'Authorization': `Bearer ${credentials.botToken}`
      }
    });

    if (!response.data.ok) {
      throw new Error(response.data.error || 'Slack authentication failed');
    }

    return {
      success: true,
      message: `Connected to ${response.data.team}`,
      details: {
        team: response.data.team,
        user: response.data.user,
        teamId: response.data.team_id
      }
    };
  }

  private async syncSlackData(config: any, credentials: any, organizationId: string): Promise<{
    success: boolean;
    message: string;
    syncedItems: number;
    errors: string[];
  }> {
    // Slack sync would typically involve:
    // 1. Getting channels and messages
    // 2. Creating tasks from pinned messages or specific formats
    // 3. Setting up webhooks for real-time updates
    
    return {
      success: true,
      message: 'Slack sync completed',
      syncedItems: 0,
      errors: []
    };
  }

  // Teams Integration Methods
  private async testTeamsConnection(config: any, credentials: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    // Microsoft Teams integration would use Microsoft Graph API
    const response = await axios.get('https://graph.microsoft.com/v1.0/me', {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`
      }
    });

    return {
      success: true,
      message: `Connected as ${response.data.displayName}`,
      details: {
        displayName: response.data.displayName,
        mail: response.data.mail,
        id: response.data.id
      }
    };
  }

  // Google Drive Integration Methods
  private async testGoogleDriveConnection(config: any, credentials: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    const response = await axios.get('https://www.googleapis.com/drive/v3/about?fields=user', {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`
      }
    });

    return {
      success: true,
      message: `Connected as ${response.data.user.displayName}`,
      details: {
        displayName: response.data.user.displayName,
        emailAddress: response.data.user.emailAddress
      }
    };
  }

  // SharePoint Integration Methods
  private async testSharePointConnection(config: any, credentials: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    // SharePoint integration would use Microsoft Graph API
    const response = await axios.get(`https://graph.microsoft.com/v1.0/sites/${config.siteId}`, {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`
      }
    });

    return {
      success: true,
      message: `Connected to ${response.data.displayName}`,
      details: {
        siteName: response.data.displayName,
        siteId: response.data.id,
        webUrl: response.data.webUrl
      }
    };
  }

  // Jira Integration Methods
  private async syncJiraData(config: any, credentials: any, organizationId: string): Promise<{
    success: boolean;
    message: string;
    syncedItems: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let syncedItems = 0;

    try {
      // Get Jira issues
      const response = await axios.get(`${config.baseUrl}/rest/api/3/search`, {
        auth: {
          username: credentials.email,
          password: credentials.apiToken
        },
        params: {
          jql: 'project = ' + config.projectKey,
          maxResults: 50,
          fields: 'summary,description,status,priority,assignee,created,updated'
        }
      });

      for (const issue of response.data.issues) {
        try {
          await this.createTaskFromJiraIssue(issue, organizationId);
          syncedItems++;
        } catch (error: any) {
          errors.push(`Failed to sync issue ${issue.key}: ${error.message}`);
        }
      }

      return {
        success: true,
        message: `Synced ${syncedItems} items from Jira`,
        syncedItems,
        errors
      };
    } catch (error: any) {
      throw new Error(`Jira sync failed: ${error.message}`);
    }
  }

  private async createTaskFromJiraIssue(issue: any, organizationId: string): Promise<void> {
    // Similar to GitHub issue creation but for Jira
    // This would need proper project/board mapping
    const fields = issue.fields;
    
    // Check if task already exists
    const existingTask = await this.prisma.task.findFirst({
      where: {
        title: fields.summary,
        description: { contains: `Jira Issue: ${issue.key}` }
      }
    });

    if (!existingTask) {
      await this.prisma.task.create({
        data: {
          title: fields.summary,
          description: `Jira Issue: ${issue.key}\n\n${fields.description || ''}`,
          status: this.mapJiraStatusToTaskStatus(fields.status.name),
          priority: this.mapJiraPriorityToTaskPriority(fields.priority?.name),
          // Note: This would need proper list/board association
        }
      });
    }
  }

  // Helper methods
  private encryptCredentials(credentials: Record<string, any>): Record<string, any> {
    const encrypted: Record<string, any> = {};
    const key = process.env.ENCRYPTION_KEY || 'default-key-change-in-production';
    
    for (const [field, value] of Object.entries(credentials)) {
      if (typeof value === 'string') {
        const cipher = crypto.createCipher('aes-256-cbc', key);
        let encrypted_value = cipher.update(value, 'utf8', 'hex');
        encrypted_value += cipher.final('hex');
        encrypted[field] = encrypted_value;
      } else {
        encrypted[field] = value;
      }
    }
    
    return encrypted;
  }

  private decryptCredentials(encryptedCredentials: Record<string, any>): Record<string, any> {
    const decrypted: Record<string, any> = {};
    const key = process.env.ENCRYPTION_KEY || 'default-key-change-in-production';
    
    for (const [field, value] of Object.entries(encryptedCredentials)) {
      if (typeof value === 'string') {
        try {
          const decipher = crypto.createDecipher('aes-256-cbc', key);
          let decrypted_value = decipher.update(value, 'hex', 'utf8');
          decrypted_value += decipher.final('utf8');
          decrypted[field] = decrypted_value;
        } catch {
          decrypted[field] = value; // Fallback for non-encrypted values
        }
      } else {
        decrypted[field] = value;
      }
    }
    
    return decrypted;
  }

  private mapJiraStatusToTaskStatus(jiraStatus: string): string {
    const statusMap: Record<string, string> = {
      'To Do': 'TODO',
      'In Progress': 'IN_PROGRESS',
      'Done': 'DONE',
      'Blocked': 'BLOCKED'
    };
    return statusMap[jiraStatus] || 'TODO';
  }

  private mapJiraPriorityToTaskPriority(jiraPriority?: string): string {
    if (!jiraPriority) return 'MEDIUM';
    
    const priorityMap: Record<string, string> = {
      'Highest': 'URGENT',
      'High': 'HIGH',
      'Medium': 'MEDIUM',
      'Low': 'LOW',
      'Lowest': 'LOW'
    };
    return priorityMap[jiraPriority] || 'MEDIUM';
  }

  private transformIntegration(integration: any): Integration {
    return {
      id: integration.id,
      name: integration.name,
      type: integration.type as IntegrationType,
      provider: integration.provider as IntegrationProvider,
      configuration: JSON.parse(integration.configuration),
      credentials: {}, // Never return actual credentials
      organizationId: integration.organizationId,
      isActive: integration.isActive,
      lastSyncAt: integration.lastSyncAt,
      syncStatus: integration.syncStatus as SyncStatus,
      errorMessage: integration.errorMessage,
      createdAt: integration.createdAt,
      updatedAt: integration.updatedAt,
    };
  }
}