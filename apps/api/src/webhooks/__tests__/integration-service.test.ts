import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { IntegrationService } from '../integration-service';

// Mock fetch
global.fetch = vi.fn();

describe('IntegrationService', () => {
  let prisma: PrismaClient;
  let integrationService: IntegrationService;
  let mockIntegration: any;

  beforeEach(() => {
    prisma = new PrismaClient();
    integrationService = new IntegrationService(prisma);

    mockIntegration = {
      id: 'integration1',
      type: 'slack',
      name: 'Slack - #general',
      config: {
        webhookUrl: 'https://hooks.slack.com/services/test',
        channel: '#general',
        username: 'AutoBotZ PM',
        iconEmoji: ':robot_face:'
      },
      events: ['document.created', 'task.updated'],
      active: true,
      orgId: 'org1',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Mock Prisma methods
    vi.spyOn(prisma.integration, 'create').mockResolvedValue(mockIntegration);
    vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([mockIntegration]);
    vi.spyOn(prisma.integration, 'findFirst').mockResolvedValue(mockIntegration);
    vi.spyOn(prisma.integration, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(prisma.integration, 'deleteMany').mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createSlackIntegration', () => {
    it('should create Slack integration successfully', async () => {
      const slackData = {
        webhookUrl: 'https://hooks.slack.com/services/test',
        channel: '#general',
        events: ['document.created', 'task.updated'],
        username: 'AutoBotZ PM',
        iconEmoji: ':robot_face:',
        active: true
      };

      const result = await integrationService.createSlackIntegration(slackData, 'org1');

      expect(result).toEqual(mockIntegration);
      expect(prisma.integration.create).toHaveBeenCalledWith({
        data: {
          type: 'slack',
          name: 'Slack - #general',
          config: {
            webhookUrl: slackData.webhookUrl,
            channel: slackData.channel,
            username: slackData.username,
            iconEmoji: slackData.iconEmoji
          },
          events: slackData.events,
          active: slackData.active,
          orgId: 'org1'
        }
      });
    });
  });

  describe('createTeamsIntegration', () => {
    it('should create Teams integration successfully', async () => {
      const teamsData = {
        webhookUrl: 'https://outlook.office.com/webhook/test',
        events: ['document.created', 'task.updated'],
        title: 'AutoBotZ PM Notification',
        active: true
      };

      const teamsIntegration = {
        ...mockIntegration,
        type: 'teams',
        name: 'Teams - AutoBotZ PM Notification',
        config: {
          webhookUrl: teamsData.webhookUrl,
          title: teamsData.title
        }
      };

      vi.spyOn(prisma.integration, 'create').mockResolvedValue(teamsIntegration);

      const result = await integrationService.createTeamsIntegration(teamsData, 'org1');

      expect(result).toEqual(teamsIntegration);
      expect(prisma.integration.create).toHaveBeenCalledWith({
        data: {
          type: 'teams',
          name: 'Teams - AutoBotZ PM Notification',
          config: {
            webhookUrl: teamsData.webhookUrl,
            title: teamsData.title
          },
          events: teamsData.events,
          active: teamsData.active,
          orgId: 'org1'
        }
      });
    });
  });

  describe('createEmailIntegration', () => {
    it('should create email integration successfully', async () => {
      const emailData = {
        recipients: ['user1@example.com', 'user2@example.com'],
        events: ['document.created', 'task.completed'],
        subject: 'AutoBotZ PM Notification',
        template: 'basic' as const,
        active: true
      };

      const emailIntegration = {
        ...mockIntegration,
        type: 'email',
        name: 'Email - 2 recipients',
        config: {
          recipients: emailData.recipients,
          subject: emailData.subject,
          template: emailData.template
        }
      };

      vi.spyOn(prisma.integration, 'create').mockResolvedValue(emailIntegration);

      const result = await integrationService.createEmailIntegration(emailData, 'org1');

      expect(result).toEqual(emailIntegration);
      expect(prisma.integration.create).toHaveBeenCalledWith({
        data: {
          type: 'email',
          name: 'Email - 2 recipients',
          config: {
            recipients: emailData.recipients,
            subject: emailData.subject,
            template: emailData.template
          },
          events: emailData.events,
          active: emailData.active,
          orgId: 'org1'
        }
      });
    });
  });

  describe('createApiIntegration', () => {
    it('should create API integration successfully', async () => {
      const apiData = {
        name: 'External API',
        baseUrl: 'https://api.example.com',
        apiKey: 'test-api-key',
        headers: { 'Custom-Header': 'value' },
        events: ['document.created', 'task.updated'],
        endpoints: {
          create: '/webhooks/create',
          update: '/webhooks/update',
          delete: '/webhooks/delete'
        },
        active: true
      };

      const apiIntegration = {
        ...mockIntegration,
        type: 'api',
        name: 'External API',
        config: {
          baseUrl: apiData.baseUrl,
          apiKey: apiData.apiKey,
          headers: apiData.headers,
          endpoints: apiData.endpoints
        }
      };

      vi.spyOn(prisma.integration, 'create').mockResolvedValue(apiIntegration);

      const result = await integrationService.createApiIntegration(apiData, 'org1');

      expect(result).toEqual(apiIntegration);
      expect(prisma.integration.create).toHaveBeenCalledWith({
        data: {
          type: 'api',
          name: 'External API',
          config: {
            baseUrl: apiData.baseUrl,
            apiKey: apiData.apiKey,
            headers: apiData.headers,
            endpoints: apiData.endpoints
          },
          events: apiData.events,
          active: apiData.active,
          orgId: 'org1'
        }
      });
    });
  });

  describe('listIntegrations', () => {
    it('should list integrations for organization', async () => {
      const result = await integrationService.listIntegrations('org1');

      expect(result).toEqual([mockIntegration]);
      expect(prisma.integration.findMany).toHaveBeenCalledWith({
        where: { orgId: 'org1' },
        orderBy: { createdAt: 'desc' }
      });
    });
  });

  describe('triggerIntegrationEvent', () => {
    beforeEach(() => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('OK')
      } as Response);
    });

    it('should trigger Slack integration', async () => {
      const payload = { id: 'doc1', title: 'Test Document', author: { name: 'John Doe' } };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(true);
      expect(fetch).toHaveBeenCalledWith(
        mockIntegration.config.webhookUrl,
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('Document Created')
        })
      );
    });

    it('should trigger Teams integration', async () => {
      const teamsIntegration = {
        ...mockIntegration,
        type: 'teams',
        config: {
          webhookUrl: 'https://outlook.office.com/webhook/test',
          title: 'AutoBotZ PM Notification'
        }
      };

      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([teamsIntegration]);

      const payload = { id: 'doc1', title: 'Test Document', author: { name: 'John Doe' } };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(true);
      expect(fetch).toHaveBeenCalledWith(
        teamsIntegration.config.webhookUrl,
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('MessageCard')
        })
      );
    });

    it('should trigger email integration', async () => {
      const emailIntegration = {
        ...mockIntegration,
        type: 'email',
        config: {
          recipients: ['user@example.com'],
          subject: 'AutoBotZ PM Notification',
          template: 'basic'
        }
      };

      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([emailIntegration]);
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(true);
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Email notification would be sent to: user@example.com')
      );

      consoleSpy.mockRestore();
    });

    it('should trigger API integration', async () => {
      const apiIntegration = {
        ...mockIntegration,
        type: 'api',
        config: {
          baseUrl: 'https://api.example.com',
          apiKey: 'test-key',
          headers: {},
          endpoints: { create: '/webhooks/create' }
        }
      };

      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([apiIntegration]);

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(true);
      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/webhooks/create',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-key'
          })
        })
      );
    });

    it('should handle integration delivery failure', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(1);
      expect(result[0].success).toBe(false);
      expect(result[0].error).toBe('Network error');
    });

    it('should skip inactive integrations', async () => {
      const inactiveIntegration = { ...mockIntegration, active: false };
      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([inactiveIntegration]);

      const payload = { id: 'doc1', title: 'Test Document' };

      const result = await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      expect(result).toHaveLength(0);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('should not trigger integration for non-matching event', async () => {
      const payload = { id: 'project1', name: 'Test Project' };

      const result = await integrationService.triggerIntegrationEvent(
        'project.created',
        payload,
        'org1',
        'project1'
      );

      expect(result).toHaveLength(0);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('message formatting', () => {
    it('should format Slack message correctly', async () => {
      const payload = {
        id: 'doc1',
        title: 'Test Document',
        type: 'BRD',
        status: 'DRAFT',
        author: { name: 'John Doe' }
      };

      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([mockIntegration]);

      await integrationService.triggerIntegrationEvent(
        'document.created',
        payload,
        'org1',
        'doc1'
      );

      const fetchCall = vi.mocked(fetch).mock.calls[0];
      const requestBody = JSON.parse(fetchCall[1]?.body as string);

      expect(requestBody).toMatchObject({
        username: 'AutoBotZ PM',
        icon_emoji: ':robot_face:',
        channel: '#general',
        attachments: expect.arrayContaining([
          expect.objectContaining({
            title: expect.stringContaining('Document Created'),
            fields: expect.arrayContaining([
              expect.objectContaining({
                title: 'Name',
                value: 'Test Document'
              }),
              expect.objectContaining({
                title: 'Type',
                value: 'BRD'
              })
            ])
          })
        ])
      });
    });

    it('should format Teams message correctly', async () => {
      const teamsIntegration = {
        ...mockIntegration,
        type: 'teams',
        config: {
          webhookUrl: 'https://outlook.office.com/webhook/test',
          title: 'AutoBotZ PM Notification'
        }
      };

      vi.spyOn(prisma.integration, 'findMany').mockResolvedValue([teamsIntegration]);

      const payload = {
        id: 'task1',
        title: 'Test Task',
        status: 'COMPLETED',
        assignee: { name: 'Jane Smith' }
      };

      await integrationService.triggerIntegrationEvent(
        'task.completed',
        payload,
        'org1',
        'task1'
      );

      const fetchCall = vi.mocked(fetch).mock.calls[0];
      const requestBody = JSON.parse(fetchCall[1]?.body as string);

      expect(requestBody).toMatchObject({
        '@type': 'MessageCard',
        '@context': 'http://schema.org/extensions',
        summary: 'AutoBotZ PM Notification',
        sections: expect.arrayContaining([
          expect.objectContaining({
            activityTitle: 'AutoBotZ PM Notification',
            activitySubtitle: 'Task Completed',
            facts: expect.arrayContaining([
              expect.objectContaining({
                name: 'Name',
                value: 'Test Task'
              })
            ])
          })
        ])
      });
    });
  });

  describe('event formatting helpers', () => {
    it('should return correct emoji for events', () => {
      const getEventEmoji = integrationService['getEventEmoji'];
      
      expect(getEventEmoji('document.created')).toBe('📄');
      expect(getEventEmoji('task.completed')).toBe('🎉');
      expect(getEventEmoji('project.created')).toBe('🚀');
      expect(getEventEmoji('unknown.event')).toBe('📌');
    });

    it('should return correct color for events', () => {
      const getEventColor = integrationService['getEventColor'];
      
      expect(getEventColor('document.created')).toBe('#28a745');
      expect(getEventColor('document.deleted')).toBe('#dc3545');
      expect(getEventColor('task.updated')).toBe('#ffc107');
      expect(getEventColor('unknown.event')).toBe('#6c757d');
    });

    it('should return correct title for events', () => {
      const getEventTitle = integrationService['getEventTitle'];
      
      expect(getEventTitle('document.created')).toBe('Document Created');
      expect(getEventTitle('task.assigned')).toBe('Task Assigned');
      expect(getEventTitle('project.updated')).toBe('Project Updated');
      expect(getEventTitle('unknown.event')).toBe('Event Triggered');
    });
  });
});
