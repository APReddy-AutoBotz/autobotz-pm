import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { validateAutomationRule, validateWebhookPayload } from '../validation.js';
import { AUTOMATION_EVENTS } from '../types.js';

describe('Automation Validation', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      body: {}
    };
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    mockNext = vi.fn();
  });

  describe('validateAutomationRule', () => {
    it('should validate valid automation rule', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: [
            {
              field: 'priority',
              operator: 'equals',
              value: 'high'
            }
          ]
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test notification'
            }
          }
        ],
        enabled: true
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject rule without name', () => {
      mockReq.body = {
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Rule name is required and must be a non-empty string'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject rule with empty name', () => {
      mockReq.body = {
        name: '   ',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Rule name is required and must be a non-empty string'
      });
    });

    it('should reject rule with name too long', () => {
      mockReq.body = {
        name: 'a'.repeat(101),
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Rule name must be 100 characters or less'
      });
    });

    it('should reject rule without trigger', () => {
      mockReq.body = {
        name: 'Test Rule',
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Trigger configuration is required'
      });
    });

    it('should reject trigger with invalid type', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'invalid_type',
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Trigger type must be one of: event, schedule, webhook, sla_breach'
      });
    });

    it('should reject event trigger without event name', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Event trigger requires event name'
      });
    });

    it('should reject event trigger with invalid event', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: 'invalid.event',
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringContaining('Invalid event')
        })
      );
    });

    it('should reject schedule trigger without cron expression', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'schedule',
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Schedule trigger requires cron expression'
      });
    });

    it('should reject schedule trigger with invalid cron expression', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'schedule',
          schedule: 'invalid cron',
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid cron expression format'
      });
    });

    it('should validate webhook trigger', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'webhook',
          webhook: {
            url: 'https://example.com/webhook'
          },
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject webhook trigger without URL', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'webhook',
          webhook: {},
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Webhook URL is required'
      });
    });

    it('should reject webhook trigger with invalid URL', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'webhook',
          webhook: {
            url: 'not-a-url'
          },
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid webhook URL format'
      });
    });

    it('should validate conditions', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: [
            {
              field: 'priority',
              operator: 'equals',
              value: 'high'
            },
            {
              field: 'status',
              operator: 'in',
              value: ['todo', 'in_progress'],
              logicalOperator: 'AND'
            }
          ]
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject condition without field', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: [
            {
              operator: 'equals',
              value: 'high'
            }
          ]
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Condition 1: field is required'
      });
    });

    it('should reject condition with invalid operator', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: [
            {
              field: 'priority',
              operator: 'invalid_operator',
              value: 'high'
            }
          ]
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringContaining('Condition 1: invalid operator')
        })
      );
    });

    it('should reject rule without actions', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: []
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'At least one action is required'
      });
    });

    it('should reject rule with too many actions', () => {
      const actions = Array(11).fill({
        type: 'notify',
        config: {
          recipients: ['user@example.com'],
          message: 'Test'
        }
      });

      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Maximum 10 actions allowed per rule'
      });
    });

    it('should reject action with invalid type', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'invalid_action',
            config: {}
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringContaining('Action 1: invalid type')
        })
      );
    });

    it('should reject action without config', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify'
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Action 1: config is required'
      });
    });

    it('should validate SLA config', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ],
        slaConfig: {
          name: 'Test SLA',
          enabled: true,
          conditions: [
            {
              field: 'createdAt',
              threshold: 240,
              operator: 'greater_than'
            }
          ],
          escalationRules: [
            {
              level: 1,
              delay: 60,
              actions: [
                {
                  type: 'notify',
                  config: {
                    recipients: ['manager@example.com'],
                    message: 'Escalation'
                  }
                }
              ]
            }
          ]
        }
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should add action IDs if missing', () => {
      mockReq.body = {
        name: 'Test Rule',
        trigger: {
          type: 'event',
          event: AUTOMATION_EVENTS.TASK_CREATED,
          conditions: []
        },
        actions: [
          {
            type: 'notify',
            config: {
              recipients: ['user@example.com'],
              message: 'Test'
            }
          }
        ]
      };

      validateAutomationRule(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.body.actions[0].id).toBeDefined();
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('validateWebhookPayload', () => {
    it('should validate valid webhook payload', () => {
      mockReq.body = {
        event: 'test.event',
        data: { id: '123' },
        timestamp: new Date().toISOString()
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject payload without event', () => {
      mockReq.body = {
        data: { id: '123' },
        timestamp: new Date().toISOString()
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Event is required and must be a string'
      });
    });

    it('should reject payload without timestamp', () => {
      mockReq.body = {
        event: 'test.event',
        data: { id: '123' }
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Timestamp is required and must be a string'
      });
    });

    it('should reject payload with invalid timestamp format', () => {
      mockReq.body = {
        event: 'test.event',
        data: { id: '123' },
        timestamp: 'invalid-timestamp'
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid timestamp format'
      });
    });

    it('should reject payload with old timestamp', () => {
      const oldTimestamp = new Date(Date.now() - 10 * 60 * 1000).toISOString(); // 10 minutes ago

      mockReq.body = {
        event: 'test.event',
        data: { id: '123' },
        timestamp: oldTimestamp
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Timestamp is too old'
      });
    });

    it('should reject payload with invalid data type', () => {
      mockReq.body = {
        event: 'test.event',
        data: 'invalid-data-type',
        timestamp: new Date().toISOString()
      };

      validateWebhookPayload(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Data must be an object if provided'
      });
    });
  });
});