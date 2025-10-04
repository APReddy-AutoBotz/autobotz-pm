import { PrismaClient } from '@prisma/client';
import { WebhookService } from './webhook-service';
import { IntegrationService } from './integration-service';

export class WebhookEventEmitter {
  private static instance: WebhookEventEmitter;
  private webhookService: WebhookService;
  private integrationService: IntegrationService;

  constructor(prisma: PrismaClient) {
    this.webhookService = new WebhookService(prisma);
    this.integrationService = new IntegrationService(prisma);
  }

  static getInstance(prisma: PrismaClient): WebhookEventEmitter {
    if (!WebhookEventEmitter.instance) {
      WebhookEventEmitter.instance = new WebhookEventEmitter(prisma);
    }
    return WebhookEventEmitter.instance;
  }

  /**
   * Emit webhook event
   */
  async emit(
    eventType: string,
    payload: any,
    orgId: string,
    resourceId?: string
  ) {
    try {
      // Trigger webhooks
      const webhookDeliveries = await this.webhookService.triggerEvent(
        eventType,
        payload,
        orgId,
        resourceId
      );

      // Trigger integrations
      const integrationDeliveries = await this.integrationService.triggerIntegrationEvent(
        eventType,
        payload,
        orgId,
        resourceId
      );

      return {
        webhookDeliveries,
        integrationDeliveries,
        totalDeliveries: webhookDeliveries.length + integrationDeliveries.length
      };
    } catch (error) {
      console.error(`Failed to emit webhook event ${eventType}:`, error);
      return {
        webhookDeliveries: [],
        integrationDeliveries: [],
        totalDeliveries: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Document events
   */
  async emitDocumentCreated(document: any, orgId: string) {
    return await this.emit('document.created', {
      id: document.id,
      title: document.title,
      type: document.type,
      status: document.status,
      author: document.author
    }, orgId, document.id);
  }

  async emitDocumentUpdated(document: any, orgId: string) {
    return await this.emit('document.updated', {
      id: document.id,
      title: document.title,
      type: document.type,
      status: document.status,
      author: document.author
    }, orgId, document.id);
  }

  async emitDocumentDeleted(document: any, orgId: string) {
    return await this.emit('document.deleted', {
      id: document.id,
      title: document.title,
      type: document.type
    }, orgId, document.id);
  }

  async emitDocumentPublished(document: any, orgId: string) {
    return await this.emit('document.published', {
      id: document.id,
      title: document.title,
      type: document.type,
      status: document.status,
      author: document.author
    }, orgId, document.id);
  }

  async emitDocumentGenerated(document: any, orgId: string) {
    return await this.emit('document.generated', {
      id: document.id,
      title: document.title,
      type: document.type,
      status: document.status,
      author: document.author
    }, orgId, document.id);
  }

  /**
   * Task events
   */
  async emitTaskCreated(task: any, orgId: string) {
    return await this.emit('task.created', {
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      assignee: task.assignee
    }, orgId, task.id);
  }

  async emitTaskUpdated(task: any, orgId: string) {
    return await this.emit('task.updated', {
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      assignee: task.assignee
    }, orgId, task.id);
  }

  async emitTaskCompleted(task: any, orgId: string) {
    return await this.emit('task.completed', {
      id: task.id,
      title: task.title,
      status: task.status,
      assignee: task.assignee
    }, orgId, task.id);
  }

  async emitTaskAssigned(task: any, orgId: string) {
    return await this.emit('task.assigned', {
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      assignee: task.assignee
    }, orgId, task.id);
  }

  /**
   * Project events
   */
  async emitProjectCreated(project: any, orgId: string) {
    return await this.emit('project.created', {
      id: project.id,
      name: project.name,
      description: project.description
    }, orgId, project.id);
  }

  async emitProjectUpdated(project: any, orgId: string) {
    return await this.emit('project.updated', {
      id: project.id,
      name: project.name,
      description: project.description
    }, orgId, project.id);
  }

  /**
   * Board events
   */
  async emitBoardCreated(board: any, orgId: string) {
    return await this.emit('board.created', {
      id: board.id,
      name: board.name,
      type: board.type,
      project: board.project
    }, orgId, board.id);
  }

  /**
   * Comment events
   */
  async emitCommentCreated(comment: any, orgId: string) {
    return await this.emit('comment.created', {
      id: comment.id,
      content: comment.content,
      author: comment.author,
      task: comment.task
    }, orgId, comment.id);
  }
}
