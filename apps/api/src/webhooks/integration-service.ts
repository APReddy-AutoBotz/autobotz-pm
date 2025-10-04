import { PrismaClient } from '@prisma/client';
import type {
  SlackIntegration,
  TeamsIntegration,
  EmailIntegration,
  ApiIntegration
} from './validation';

export class IntegrationService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create Slack integration
   */
  async createSlackIntegration(data: SlackIntegration, orgId: string) {
    const integration = await this.prisma.integration.create({
      data: {
        type: 'slack',
        name: `Slack - ${data.channel}`,
        config: {
          webhookUrl: data.webhookUrl,
          channel: data.channel,
          username: data.username,
          iconEmoji: data.iconEmoji
        },
        events: data.events,
        active: data.active,
        orgId
      }
    });

    return integration;
  }

  /**
   * Create Teams integration
   */
  async createTeamsIntegration(data: TeamsIntegration, orgId: string) {
    const integration = await this.prisma.integration.create({
      data: {
        type: 'teams',
        name: `Teams - ${data.title}`,
        config: {
          webhookUrl: data.webhookUrl,
          title: data.title
        },
        events: data.events,
        active: data.active,
        orgId
      }
    });

    return integration;
  }

  /**
   * Create email integration
   */
  async createEmailIntegration(data: EmailIntegration, orgId: string) {
    const integration = await this.prisma.integration.create({
      data: {
        type: 'email',
        name: `Email - ${data.recipients.length} recipients`,
        config: {
          recipients: data.recipients,
          subject: data.subject,
          template: data.template
        },
        events: data.events,
        active: data.active,
        orgId
      }
    });

    return integration;
  }

  /**
   * Create third-party API integration
   */
  async createApiIntegration(data: ApiIntegration, orgId: string) {
    const integration = await this.prisma.integration.create({
      data: {
        type: 'api',
        name: data.name,
        config: {
          baseUrl: data.baseUrl,
          apiKey: data.apiKey,
          headers: data.headers,
          endpoints: data.endpoints
        },
        events: data.events,
        active: data.active,
        orgId
      }
    });

    return integration;
  }

  /**
   * List integrations for organization
   */
  async listIntegrations(orgId: string) {
    return await this.prisma.integration.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Get integration by ID
   */
  async getIntegration(id: string, orgId: string) {
    return await this.prisma.integration.findFirst({
      where: { id, orgId }
    });
  }

  /**
   * Update integration
   */
  async updateIntegration(
    id: string,
    data: {
      name?: string;
      config?: any;
      events?: string[];
      active?: boolean;
    },
    orgId: string
  ) {
    return await this.prisma.integration.updateMany({
      where: { id, orgId },
      data
    });
  }

  /**
   * Delete integration
   */
  async deleteIntegration(id: string, orgId: string) {
    const result = await this.prisma.integration.deleteMany({
      where: { id, orgId }
    });

    return { success: result.count > 0 };
  }

  /**
   * Trigger integration event
   */
  async triggerIntegrationEvent(
    eventType: string,
    payload: any,
    orgId: string,
    resourceId?: string
  ) {
    // Find active integrations that subscribe to this event
    const integrations = await this.prisma.integration.findMany({
      where: {
        orgId,
        active: true,
        events: {
          has: eventType
        }
      }
    });

    const deliveries = [];

    for (const integration of integrations) {
      try {
        let delivery;
        
        switch (integration.type) {
          case 'slack':
            delivery = await this.deliverSlackMessage(integration, eventType, payload, resourceId);
            break;
          case 'teams':
            delivery = await this.deliverTeamsMessage(integration, eventType, payload, resourceId);
            break;
          case 'email':
            delivery = await this.deliverEmailNotification(integration, eventType, payload, resourceId);
            break;
          case 'api':
            delivery = await this.deliverApiCall(integration, eventType, payload, resourceId);
            break;
          default:
            console.warn(`Unknown integration type: ${integration.type}`);
            continue;
        }

        deliveries.push(delivery);
      } catch (error) {
        console.error(`Failed to deliver integration ${integration.id}:`, error);
        deliveries.push({
          integrationId: integration.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return deliveries;
  }

  /**
   * Deliver Slack message
   */
  private async deliverSlackMessage(
    integration: any,
    eventType: string,
    payload: any,
    resourceId?: string
  ) {
    const config = integration.config;
    const message = this.formatSlackMessage(eventType, payload, config);

    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });

    return {
      integrationId: integration.id,
      success: response.ok,
      statusCode: response.status,
      responseBody: await response.text()
    };
  }

  /**
   * Deliver Teams message
   */
  private async deliverTeamsMessage(
    integration: any,
    eventType: string,
    payload: any,
    resourceId?: string
  ) {
    const config = integration.config;
    const message = this.formatTeamsMessage(eventType, payload, config);

    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });

    return {
      integrationId: integration.id,
      success: response.ok,
      statusCode: response.status,
      responseBody: await response.text()
    };
  }

  /**
   * Deliver email notification
   */
  private async deliverEmailNotification(
    integration: any,
    eventType: string,
    payload: any,
    resourceId?: string
  ) {
    const config = integration.config;
    
    // In a real implementation, this would use an email service like SendGrid, SES, etc.
    // For now, we'll simulate the email delivery
    console.log(`Email notification would be sent to: ${config.recipients.join(', ')}`);
    console.log(`Subject: ${config.subject}`);
    console.log(`Event: ${eventType}`);
    console.log(`Payload:`, payload);

    return {
      integrationId: integration.id,
      success: true,
      statusCode: 200,
      responseBody: 'Email notification simulated'
    };
  }

  /**
   * Deliver API call
   */
  private async deliverApiCall(
    integration: any,
    eventType: string,
    payload: any,
    resourceId?: string
  ) {
    const config = integration.config;
    const endpoint = this.getApiEndpoint(eventType, config.endpoints);
    
    if (!endpoint) {
      throw new Error(`No endpoint configured for event type: ${eventType}`);
    }

    const url = `${config.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
      ...config.headers
    };

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: eventType,
        data: payload,
        resource_id: resourceId,
        timestamp: new Date().toISOString()
      })
    });

    return {
      integrationId: integration.id,
      success: response.ok,
      statusCode: response.status,
      responseBody: await response.text()
    };
  }

  /**
   * Format Slack message
   */
  private formatSlackMessage(eventType: string, payload: any, config: any) {
    const emoji = this.getEventEmoji(eventType);
    const color = this.getEventColor(eventType);
    
    return {
      username: config.username,
      icon_emoji: config.iconEmoji,
      channel: config.channel,
      attachments: [
        {
          color,
          title: `${emoji} ${this.getEventTitle(eventType)}`,
          text: this.getEventDescription(eventType, payload),
          fields: this.getEventFields(eventType, payload),
          footer: 'AutoBotZ PM',
          ts: Math.floor(Date.now() / 1000)
        }
      ]
    };
  }

  /**
   * Format Teams message
   */
  private formatTeamsMessage(eventType: string, payload: any, config: any) {
    const color = this.getEventColor(eventType);
    
    return {
      '@type': 'MessageCard',
      '@context': 'http://schema.org/extensions',
      themeColor: color.replace('#', ''),
      summary: config.title,
      sections: [
        {
          activityTitle: config.title,
          activitySubtitle: this.getEventTitle(eventType),
          activityImage: 'https://via.placeholder.com/64x64?text=🤖',
          facts: this.getEventFields(eventType, payload).map(field => ({
            name: field.title,
            value: field.value
          })),
          markdown: true
        }
      ]
    };
  }

  /**
   * Get API endpoint for event type
   */
  private getApiEndpoint(eventType: string, endpoints: any): string | null {
    if (eventType.includes('created')) return endpoints.create;
    if (eventType.includes('updated')) return endpoints.update;
    if (eventType.includes('deleted')) return endpoints.delete;
    return endpoints.create; // Default fallback
  }

  /**
   * Get event emoji for Slack
   */
  private getEventEmoji(eventType: string): string {
    const emojiMap: Record<string, string> = {
      'document.created': '📄',
      'document.updated': '✏️',
      'document.deleted': '🗑️',
      'document.published': '📢',
      'document.generated': '🤖',
      'task.created': '✅',
      'task.updated': '🔄',
      'task.completed': '🎉',
      'task.assigned': '👤',
      'project.created': '🚀',
      'project.updated': '🔧',
      'board.created': '📋',
      'comment.created': '💬'
    };
    
    return emojiMap[eventType] || '📌';
  }

  /**
   * Get event color
   */
  private getEventColor(eventType: string): string {
    const colorMap: Record<string, string> = {
      'document.created': '#28a745',
      'document.updated': '#ffc107',
      'document.deleted': '#dc3545',
      'document.published': '#17a2b8',
      'document.generated': '#6f42c1',
      'task.created': '#28a745',
      'task.updated': '#ffc107',
      'task.completed': '#28a745',
      'task.assigned': '#17a2b8',
      'project.created': '#28a745',
      'project.updated': '#ffc107',
      'board.created': '#28a745',
      'comment.created': '#6c757d'
    };
    
    return colorMap[eventType] || '#6c757d';
  }

  /**
   * Get event title
   */
  private getEventTitle(eventType: string): string {
    const titleMap: Record<string, string> = {
      'document.created': 'Document Created',
      'document.updated': 'Document Updated',
      'document.deleted': 'Document Deleted',
      'document.published': 'Document Published',
      'document.generated': 'Document Generated',
      'task.created': 'Task Created',
      'task.updated': 'Task Updated',
      'task.completed': 'Task Completed',
      'task.assigned': 'Task Assigned',
      'project.created': 'Project Created',
      'project.updated': 'Project Updated',
      'board.created': 'Board Created',
      'comment.created': 'Comment Added'
    };
    
    return titleMap[eventType] || 'Event Triggered';
  }

  /**
   * Get event description
   */
  private getEventDescription(eventType: string, payload: any): string {
    switch (eventType) {
      case 'document.created':
      case 'document.updated':
      case 'document.generated':
        return `Document "${payload.title}" has been ${eventType.split('.')[1]}`;
      case 'task.created':
      case 'task.updated':
        return `Task "${payload.title}" has been ${eventType.split('.')[1]}`;
      case 'task.completed':
        return `Task "${payload.title}" has been completed`;
      case 'task.assigned':
        return `Task "${payload.title}" has been assigned to ${payload.assignee?.name}`;
      case 'project.created':
      case 'project.updated':
        return `Project "${payload.name}" has been ${eventType.split('.')[1]}`;
      default:
        return `Event ${eventType} has been triggered`;
    }
  }

  /**
   * Get event fields for structured display
   */
  private getEventFields(eventType: string, payload: any): Array<{ title: string; value: string; short?: boolean }> {
    const fields = [];

    if (payload.title || payload.name) {
      fields.push({
        title: 'Name',
        value: payload.title || payload.name,
        short: true
      });
    }

    if (payload.type) {
      fields.push({
        title: 'Type',
        value: payload.type,
        short: true
      });
    }

    if (payload.status) {
      fields.push({
        title: 'Status',
        value: payload.status,
        short: true
      });
    }

    if (payload.assignee?.name) {
      fields.push({
        title: 'Assignee',
        value: payload.assignee.name,
        short: true
      });
    }

    if (payload.author?.name) {
      fields.push({
        title: 'Author',
        value: payload.author.name,
        short: true
      });
    }

    return fields;
  }
}
