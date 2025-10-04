import { z } from 'zod';

// Webhook events enum
export const WEBHOOK_EVENTS = [
  'document.created',
  'document.updated',
  'document.deleted',
  'document.published',
  'document.generated',
  'task.created',
  'task.updated',
  'task.completed',
  'task.assigned',
  'project.created',
  'project.updated',
  'board.created',
  'comment.created',
  'webhook.test'
] as const;

// Create webhook validation
export const createWebhookSchema = z.object({
  url: z.string().url('Invalid webhook URL'),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected'),
  secret: z.string().optional(),
  active: z.boolean().default(true),
});

// Update webhook validation
export const updateWebhookSchema = z.object({
  url: z.string().url('Invalid webhook URL').optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected').optional(),
  secret: z.string().optional(),
  active: z.boolean().optional(),
});

// Webhook query validation
export const webhookQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  eventType: z.enum(WEBHOOK_EVENTS).optional(),
  success: z.coerce.boolean().optional(),
});

// Webhook delivery retry validation
export const retryDeliverySchema = z.object({
  deliveryId: z.string().cuid('Invalid delivery ID'),
});

// Slack integration validation
export const slackIntegrationSchema = z.object({
  webhookUrl: z.string().url('Invalid Slack webhook URL'),
  channel: z.string().min(1, 'Channel is required'),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected'),
  username: z.string().default('AutoBotZ PM'),
  iconEmoji: z.string().default(':robot_face:'),
  active: z.boolean().default(true),
});

// Teams integration validation
export const teamsIntegrationSchema = z.object({
  webhookUrl: z.string().url('Invalid Teams webhook URL'),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected'),
  title: z.string().default('AutoBotZ PM Notification'),
  active: z.boolean().default(true),
});

// Email integration validation
export const emailIntegrationSchema = z.object({
  recipients: z.array(z.string().email()).min(1, 'At least one recipient is required'),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected'),
  subject: z.string().default('AutoBotZ PM Notification'),
  template: z.enum(['basic', 'detailed', 'summary']).default('basic'),
  active: z.boolean().default(true),
});

// Third-party API integration validation
export const apiIntegrationSchema = z.object({
  name: z.string().min(1, 'Integration name is required'),
  baseUrl: z.string().url('Invalid API base URL'),
  apiKey: z.string().min(1, 'API key is required'),
  headers: z.record(z.string()).optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'At least one event must be selected'),
  endpoints: z.object({
    create: z.string().optional(),
    update: z.string().optional(),
    delete: z.string().optional(),
  }),
  active: z.boolean().default(true),
});

export type CreateWebhook = z.infer<typeof createWebhookSchema>;
export type UpdateWebhook = z.infer<typeof updateWebhookSchema>;
export type WebhookQuery = z.infer<typeof webhookQuerySchema>;
export type RetryDelivery = z.infer<typeof retryDeliverySchema>;
export type SlackIntegration = z.infer<typeof slackIntegrationSchema>;
export type TeamsIntegration = z.infer<typeof teamsIntegrationSchema>;
export type EmailIntegration = z.infer<typeof emailIntegrationSchema>;
export type ApiIntegration = z.infer<typeof apiIntegrationSchema>;

// Webhook event types
export interface WebhookEvent {
  id: string;
  event: string;
  timestamp: string;
  data: any;
  resource_id?: string;
}

export interface WebhookSubscription {
  id: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventType: string;
  payload: any;
  success: boolean;
  statusCode?: number;
  responseBody?: string;
  error?: string;
  deliveredAt: string;
  duration: number;
}
