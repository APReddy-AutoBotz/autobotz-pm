import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ActionExecutor } from '../action-executor.js';
import { AutomationAction, RuleEvaluationContext } from '../types.js';

// Mock dependencies
vi.mock('../webhook-service.js');
vi.mock('../../lib/logger.js');

describe('ActionExecutor', () => {
  let executor: ActionExecutor;
  let mockContext: RuleEvaluationContext;

  beforeEach(() => {
    executor = new ActionExecutor();
    mockContext = {
      event: 'task.created',
      data: {
        id: 'task-123',
        title: 'Test Task',
        status: 'todo',
        priority: 'high',
        assigneeId: 'user-456',
        projectId: 'project-789'
      },
      organizationId: 'org-789',
      userId: 'user-456',
      timestamp: new Date().toISOString()
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('executeActions', () => {
    it('should execute all actions successfully', async () => {
      const actions: AutomationAction[] = [
        {
          id: 'action-1',
          type: 'notify',
          config: {
            recipients: ['user-456'],
            message: 'Task created: {{data.title}}'
          }
        },
        {
          id: 'action-2',
          type: 'update_field',
          config: {
            field: 'status',
            value: 'in_progress'
          }
        }
      ];

      const results = await executor.executeActions(actions, mockContext);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[0].actionId).toBe('action-1');
      expect(results[1].success).toBe(true);
      expect(results[1].actionId).toBe('action-2');
    });

    it('should handle action failures gracefully', async () => {
      const actions: AutomationAction[] = [
        {
          id: 'action-1',
          type: 'notify',
          config: {
            recipients: [], // Invalid config
            message: 'Test message'
          }
        }
      ];

      vi.spyOn(executor as any, 'executeAction').mockRejectedValue(new Error('Action failed'));

      const results = await executor.executeActions(actions, mockContext);

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
      expect(results[0].error).toBe('Action failed');
    });

    it('should retry failed actions if retry config is provided', async () => {
      const actions: AutomationAction[] = [
        {
          id: 'action-1',
          type: 'notify',
          config: {
            recipients: ['user-456'],
            message: 'Test message'
          },
          retryConfig: {
            maxRetries: 2,
            delay: 100
          }
        }
      ];

      let callCount = 0;
      vi.spyOn(executor as any, 'executeAction').mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt failed');
        }
        return Promise.resolve({ success: true });
      });

      const results = await executor.executeActions(actions, mockContext);

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
    });
  });

  describe('executeNotifyAction', () => {
    it('should execute notify action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'notify',
        config: {
          recipients: ['user-456'],
          message: 'Task created: {{data.title}}',
          channel: 'email'
        }
      };

      const result = await (executor as any).executeNotifyAction(action, mockContext);

      expect(result.sent).toBe(true);
      expect(result.notificationId).toBeDefined();
    });
  });

  describe('executeUpdateFieldAction', () => {
    it('should execute update field action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'update_field',
        config: {
          field: 'status',
          value: 'in_progress'
        }
      };

      const result = await (executor as any).executeUpdateFieldAction(action, mockContext);

      expect(result.updated).toBe(true);
      expect(result.field).toBe('status');
      expect(result.value).toBe('in_progress');
    });

    it('should process template variables in field values', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'update_field',
        config: {
          field: 'description',
          value: 'Updated by automation for task: {{data.title}}'
        }
      };

      const result = await (executor as any).executeUpdateFieldAction(action, mockContext);

      expect(result.value).toBe('Updated by automation for task: Test Task');
    });
  });

  describe('executeCreateTaskAction', () => {
    it('should execute create task action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'create_task',
        config: {
          title: 'Follow-up for {{data.title}}',
          description: 'Automated follow-up task',
          priority: 'medium'
        }
      };

      const result = await (executor as any).executeCreateTaskAction(action, mockContext);

      expect(result.created).toBe(true);
      expect(result.taskId).toBeDefined();
    });
  });

  describe('executeSendWebhookAction', () => {
    it('should execute send webhook action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'send_webhook',
        config: {
          url: 'https://example.com/webhook',
          secret: 'webhook-secret',
          payload: {
            event: '{{event}}',
            taskId: '{{data.id}}'
          }
        }
      };

      const mockWebhookService = {
        sendWebhook: vi.fn().mockResolvedValue(undefined)
      };
      (executor as any).webhookService = mockWebhookService;

      const result = await (executor as any).executeSendWebhookAction(action, mockContext);

      expect(result.webhookSent).toBe(true);
      expect(result.url).toBe('https://example.com/webhook');
      expect(mockWebhookService.sendWebhook).toHaveBeenCalled();
    });

    it('should throw error if webhook URL is missing', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'send_webhook',
        config: {
          payload: { test: true }
        }
      };

      await expect((executor as any).executeSendWebhookAction(action, mockContext))
        .rejects.toThrow('Webhook URL is required');
    });
  });

  describe('executeEscalateAction', () => {
    it('should execute escalate action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'escalate',
        config: {
          escalateTo: ['manager-123'],
          reason: 'High priority task requires attention',
          priority: 'high'
        }
      };

      const result = await (executor as any).executeEscalateAction(action, mockContext);

      expect(result.escalated).toBe(true);
      expect(result.escalationId).toBeDefined();
    });
  });

  describe('executeAssignUserAction', () => {
    it('should execute assign user action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'assign_user',
        config: {
          userId: 'user-789',
          entityType: 'task'
        }
      };

      const result = await (executor as any).executeAssignUserAction(action, mockContext);

      expect(result.assigned).toBe(true);
      expect(result.userId).toBe('user-789');
      expect(result.entityId).toBe('task-123');
    });
  });

  describe('executeChangeStatusAction', () => {
    it('should execute change status action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'change_status',
        config: {
          status: 'in_progress',
          entityType: 'task',
          reason: 'Automatically started'
        }
      };

      const result = await (executor as any).executeChangeStatusAction(action, mockContext);

      expect(result.statusChanged).toBe(true);
      expect(result.newStatus).toBe('in_progress');
    });
  });

  describe('executeAddCommentAction', () => {
    it('should execute add comment action successfully', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'add_comment',
        config: {
          comment: 'Automated comment: Task priority is {{data.priority}}',
          entityType: 'task',
          isInternal: true
        }
      };

      const result = await (executor as any).executeAddCommentAction(action, mockContext);

      expect(result.commentAdded).toBe(true);
      expect(result.commentId).toBeDefined();
    });
  });

  describe('processTemplate', () => {
    it('should process event variables', () => {
      const template = 'Event: {{event}} at {{timestamp}}';
      const result = (executor as any).processTemplate(template, mockContext);
      
      expect(result).toContain('Event: task.created');
      expect(result).toContain('at ' + mockContext.timestamp);
    });

    it('should process data variables', () => {
      const template = 'Task {{data.title}} has priority {{data.priority}}';
      const result = (executor as any).processTemplate(template, mockContext);
      
      expect(result).toBe('Task Test Task has priority high');
    });

    it('should process organization and user variables', () => {
      const template = 'Org: {{organizationId}}, User: {{userId}}';
      const result = (executor as any).processTemplate(template, mockContext);
      
      expect(result).toBe('Org: org-789, User: user-456');
    });

    it('should handle non-string templates', () => {
      const template = { key: 'value' };
      const result = (executor as any).processTemplate(template, mockContext);
      
      expect(result).toEqual(template);
    });
  });

  describe('getEntityIdFromContext', () => {
    it('should get task ID from context', () => {
      const result = (executor as any).getEntityIdFromContext('task', mockContext);
      expect(result).toBe('task-123');
    });

    it('should get project ID from context', () => {
      const result = (executor as any).getEntityIdFromContext('project', mockContext);
      expect(result).toBe('project-789');
    });

    it('should get generic ID from context', () => {
      const result = (executor as any).getEntityIdFromContext('document', mockContext);
      expect(result).toBe('task-123'); // Falls back to generic 'id'
    });
  });

  describe('retryAction', () => {
    it('should retry action on failure', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'notify',
        config: {
          recipients: ['user-456'],
          message: 'Test message'
        },
        retryConfig: {
          maxRetries: 2,
          delay: 10
        }
      };

      let callCount = 0;
      vi.spyOn(executor as any, 'executeAction').mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt failed');
        }
        return Promise.resolve({ success: true });
      });

      const result = await (executor as any).retryAction(action, mockContext, 1);

      expect(result.success).toBe(true);
    });

    it('should fail after max retries exceeded', async () => {
      const action: AutomationAction = {
        id: 'action-1',
        type: 'notify',
        config: {
          recipients: ['user-456'],
          message: 'Test message'
        },
        retryConfig: {
          maxRetries: 1,
          delay: 10
        }
      };

      vi.spyOn(executor as any, 'executeAction').mockRejectedValue(new Error('Always fails'));

      const result = await (executor as any).retryAction(action, mockContext, 2);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Max retries exceeded');
    });
  });

  describe('generateId', () => {
    it('should generate unique IDs', () => {
      const id1 = (executor as any).generateId();
      const id2 = (executor as any).generateId();
      
      expect(id1).toMatch(/^\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^\d+_[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });
  });
});