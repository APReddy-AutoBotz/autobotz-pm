import { AutomationAction, RuleEvaluationContext } from './types.js';
import { logger } from '../lib/logger.js';
import { WebhookService } from './webhook-service.js';

interface ActionResult {
  actionId: string;
  success: boolean;
  result?: any;
  error?: string;
  duration: number;
}

export class ActionExecutor {
  private webhookService: WebhookService;

  constructor() {
    this.webhookService = new WebhookService();
  }

  /**
   * Execute all actions for a rule
   */
  async executeActions(actions: AutomationAction[], context: RuleEvaluationContext): Promise<ActionResult[]> {
    const results: ActionResult[] = [];

    for (const action of actions) {
      const startTime = Date.now();
      
      try {
        logger.info('Executing action', {
          actionId: action.id,
          type: action.type,
          organizationId: context.organizationId
        });

        const result = await this.executeAction(action, context);
        
        results.push({
          actionId: action.id,
          success: true,
          result,
          duration: Date.now() - startTime
        });

        logger.info('Action executed successfully', {
          actionId: action.id,
          duration: Date.now() - startTime
        });

      } catch (error) {
        logger.error('Action execution failed', {
          actionId: action.id,
          error: error.message
        });

        results.push({
          actionId: action.id,
          success: false,
          error: error.message,
          duration: Date.now() - startTime
        });

        // Retry if configured
        if (action.retryConfig && action.retryConfig.maxRetries > 0) {
          const retryResult = await this.retryAction(action, context, 1);
          if (retryResult.success) {
            results[results.length - 1] = retryResult;
          }
        }
      }
    }

    return results;
  }

  /**
   * Execute a single action
   */
  private async executeAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    switch (action.type) {
      case 'notify':
        return await this.executeNotifyAction(action, context);
      
      case 'update_field':
        return await this.executeUpdateFieldAction(action, context);
      
      case 'create_task':
        return await this.executeCreateTaskAction(action, context);
      
      case 'send_webhook':
        return await this.executeSendWebhookAction(action, context);
      
      case 'escalate':
        return await this.executeEscalateAction(action, context);
      
      case 'assign_user':
        return await this.executeAssignUserAction(action, context);
      
      case 'change_status':
        return await this.executeChangeStatusAction(action, context);
      
      case 'add_comment':
        return await this.executeAddCommentAction(action, context);
      
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  /**
   * Execute notify action
   */
  private async executeNotifyAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { recipients, message, channel, template } = action.config;

    // Process template variables
    const processedMessage = this.processTemplate(message || template, context);

    const notification = {
      recipients: Array.isArray(recipients) ? recipients : [recipients],
      message: processedMessage,
      channel: channel || 'email',
      organizationId: context.organizationId,
      metadata: {
        ruleId: context.data.ruleId,
        event: context.event,
        timestamp: context.timestamp
      }
    };

    // Send notification (implementation would integrate with notification service)
    logger.info('Notification sent', {
      recipients: notification.recipients.length,
      channel: notification.channel
    });

    return { notificationId: this.generateId(), sent: true };
  }

  /**
   * Execute update field action
   */
  private async executeUpdateFieldAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { entityType, entityId, field, value, operation } = action.config;

    // Get entity ID from context if not provided
    const targetEntityId = entityId || this.getEntityIdFromContext(entityType, context);
    
    if (!targetEntityId) {
      throw new Error(`Cannot determine entity ID for ${entityType}`);
    }

    // Process value template
    const processedValue = this.processTemplate(value, context);

    const updateData = {
      entityType,
      entityId: targetEntityId,
      field,
      value: processedValue,
      operation: operation || 'set', // set, append, increment, etc.
      organizationId: context.organizationId
    };

    // Update entity (implementation would integrate with entity service)
    logger.info('Field updated', updateData);

    return { updated: true, field, value: processedValue };
  }

  /**
   * Execute create task action
   */
  private async executeCreateTaskAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { title, description, assigneeId, projectId, priority, dueDate } = action.config;

    const taskData = {
      title: this.processTemplate(title, context),
      description: this.processTemplate(description, context),
      assigneeId: assigneeId || context.userId,
      projectId: projectId || this.getProjectIdFromContext(context),
      priority: priority || 'medium',
      dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      organizationId: context.organizationId,
      createdBy: 'automation',
      metadata: {
        createdByRule: context.data.ruleId,
        triggerEvent: context.event
      }
    };

    // Create task (implementation would integrate with task service)
    const taskId = this.generateId();
    logger.info('Task created by automation', { taskId, title: taskData.title });

    return { taskId, created: true };
  }

  /**
   * Execute send webhook action
   */
  private async executeSendWebhookAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { url, secret, payload, headers } = action.config;

    if (!url) {
      throw new Error('Webhook URL is required');
    }

    // Process payload template
    const processedPayload = this.processTemplate(payload || context.data, context);

    // Send webhook
    await this.webhookService.sendWebhook(
      url,
      processedPayload,
      secret || 'default-secret',
      undefined,
      this.generateId() // idempotency key
    );

    return { webhookSent: true, url };
  }

  /**
   * Execute escalate action
   */
  private async executeEscalateAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { escalateTo, reason, priority } = action.config;

    const escalation = {
      escalateTo: Array.isArray(escalateTo) ? escalateTo : [escalateTo],
      reason: this.processTemplate(reason, context),
      priority: priority || 'high',
      entityId: this.getEntityIdFromContext('task', context),
      organizationId: context.organizationId,
      metadata: {
        ruleId: context.data.ruleId,
        originalEvent: context.event
      }
    };

    // Create escalation (implementation would integrate with escalation service)
    logger.info('Escalation created', escalation);

    return { escalated: true, escalationId: this.generateId() };
  }

  /**
   * Execute assign user action
   */
  private async executeAssignUserAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { userId, entityType, entityId } = action.config;

    const targetEntityId = entityId || this.getEntityIdFromContext(entityType, context);
    
    if (!targetEntityId) {
      throw new Error(`Cannot determine entity ID for ${entityType}`);
    }

    const assignment = {
      userId,
      entityType,
      entityId: targetEntityId,
      organizationId: context.organizationId,
      assignedBy: 'automation'
    };

    // Assign user (implementation would integrate with assignment service)
    logger.info('User assigned by automation', assignment);

    return { assigned: true, userId, entityId: targetEntityId };
  }

  /**
   * Execute change status action
   */
  private async executeChangeStatusAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { status, entityType, entityId, reason } = action.config;

    const targetEntityId = entityId || this.getEntityIdFromContext(entityType, context);
    
    if (!targetEntityId) {
      throw new Error(`Cannot determine entity ID for ${entityType}`);
    }

    const statusChange = {
      status,
      entityType,
      entityId: targetEntityId,
      reason: this.processTemplate(reason, context),
      organizationId: context.organizationId,
      changedBy: 'automation'
    };

    // Change status (implementation would integrate with entity service)
    logger.info('Status changed by automation', statusChange);

    return { statusChanged: true, newStatus: status };
  }

  /**
   * Execute add comment action
   */
  private async executeAddCommentAction(action: AutomationAction, context: RuleEvaluationContext): Promise<any> {
    const { comment, entityType, entityId, isInternal } = action.config;

    const targetEntityId = entityId || this.getEntityIdFromContext(entityType, context);
    
    if (!targetEntityId) {
      throw new Error(`Cannot determine entity ID for ${entityType}`);
    }

    const commentData = {
      content: this.processTemplate(comment, context),
      entityType,
      entityId: targetEntityId,
      isInternal: isInternal || false,
      organizationId: context.organizationId,
      authorId: 'automation',
      metadata: {
        createdByRule: context.data.ruleId,
        triggerEvent: context.event
      }
    };

    // Add comment (implementation would integrate with comment service)
    const commentId = this.generateId();
    logger.info('Comment added by automation', { commentId, entityId: targetEntityId });

    return { commentAdded: true, commentId };
  }

  /**
   * Retry action execution
   */
  private async retryAction(
    action: AutomationAction, 
    context: RuleEvaluationContext, 
    attempt: number
  ): Promise<ActionResult> {
    const startTime = Date.now();

    try {
      if (action.retryConfig && attempt <= action.retryConfig.maxRetries) {
        // Wait before retry
        await this.sleep(action.retryConfig.delay || 1000);

        logger.info('Retrying action', {
          actionId: action.id,
          attempt,
          maxRetries: action.retryConfig.maxRetries
        });

        const result = await this.executeAction(action, context);

        return {
          actionId: action.id,
          success: true,
          result,
          duration: Date.now() - startTime
        };
      } else {
        throw new Error('Max retries exceeded');
      }
    } catch (error) {
      if (attempt < (action.retryConfig?.maxRetries || 0)) {
        return await this.retryAction(action, context, attempt + 1);
      } else {
        return {
          actionId: action.id,
          success: false,
          error: error.message,
          duration: Date.now() - startTime
        };
      }
    }
  }

  /**
   * Process template variables in strings
   */
  private processTemplate(template: any, context: RuleEvaluationContext): any {
    if (typeof template !== 'string') {
      return template;
    }

    let processed = template;

    // Replace context variables
    processed = processed.replace(/\{\{event\}\}/g, context.event);
    processed = processed.replace(/\{\{timestamp\}\}/g, context.timestamp);
    processed = processed.replace(/\{\{organizationId\}\}/g, context.organizationId);
    processed = processed.replace(/\{\{userId\}\}/g, context.userId || 'system');

    // Replace data variables
    const dataKeys = Object.keys(context.data || {});
    for (const key of dataKeys) {
      const regex = new RegExp(`\\{\\{data\\.${key}\\}\\}`, 'g');
      processed = processed.replace(regex, String(context.data[key]));
    }

    return processed;
  }

  /**
   * Get entity ID from context based on entity type
   */
  private getEntityIdFromContext(entityType: string, context: RuleEvaluationContext): string | undefined {
    const data = context.data || {};
    
    switch (entityType) {
      case 'task':
        return data.taskId || data.id;
      case 'project':
        return data.projectId || data.id;
      case 'document':
        return data.documentId || data.id;
      default:
        return data.id;
    }
  }

  /**
   * Get project ID from context
   */
  private getProjectIdFromContext(context: RuleEvaluationContext): string | undefined {
    const data = context.data || {};
    return data.projectId || data.project?.id;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}