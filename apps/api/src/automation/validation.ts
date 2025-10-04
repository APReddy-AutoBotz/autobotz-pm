import { Request, Response, NextFunction } from 'express';
import { AUTOMATION_EVENTS } from './types.js';

/**
 * Validate automation rule creation/update request
 */
export const validateAutomationRule = (req: Request, res: Response, next: NextFunction) => {
  const { name, trigger, actions, enabled, slaConfig } = req.body;

  // Validate required fields
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Rule name is required and must be a non-empty string'
    });
  }

  if (name.length > 100) {
    return res.status(400).json({
      success: false,
      error: 'Rule name must be 100 characters or less'
    });
  }

  // Validate trigger
  if (!trigger || typeof trigger !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'Trigger configuration is required'
    });
  }

  const validTriggerTypes = ['event', 'schedule', 'webhook', 'sla_breach'];
  if (!validTriggerTypes.includes(trigger.type)) {
    return res.status(400).json({
      success: false,
      error: `Trigger type must be one of: ${validTriggerTypes.join(', ')}`
    });
  }

  // Validate event trigger
  if (trigger.type === 'event') {
    if (!trigger.event || typeof trigger.event !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Event trigger requires event name'
      });
    }

    const validEvents = Object.values(AUTOMATION_EVENTS);
    if (!validEvents.includes(trigger.event)) {
      return res.status(400).json({
        success: false,
        error: `Invalid event. Must be one of: ${validEvents.join(', ')}`
      });
    }
  }

  // Validate schedule trigger
  if (trigger.type === 'schedule') {
    if (!trigger.schedule || typeof trigger.schedule !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Schedule trigger requires cron expression'
      });
    }

    // Basic cron validation (5 or 6 parts)
    const cronParts = trigger.schedule.trim().split(/\s+/);
    if (cronParts.length < 5 || cronParts.length > 6) {
      return res.status(400).json({
        success: false,
        error: 'Invalid cron expression format'
      });
    }
  }

  // Validate webhook trigger
  if (trigger.type === 'webhook') {
    if (!trigger.webhook || typeof trigger.webhook !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Webhook trigger requires webhook configuration'
      });
    }

    if (!trigger.webhook.url || typeof trigger.webhook.url !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Webhook URL is required'
      });
    }

    try {
      new URL(trigger.webhook.url);
    } catch {
      return res.status(400).json({
        success: false,
        error: 'Invalid webhook URL format'
      });
    }
  }

  // Validate conditions
  if (trigger.conditions && Array.isArray(trigger.conditions)) {
    for (let i = 0; i < trigger.conditions.length; i++) {
      const condition = trigger.conditions[i];
      
      if (!condition.field || typeof condition.field !== 'string') {
        return res.status(400).json({
          success: false,
          error: `Condition ${i + 1}: field is required`
        });
      }

      const validOperators = [
        'equals', 'not_equals', 'contains', 'not_contains',
        'greater_than', 'less_than', 'in', 'not_in',
        'exists', 'not_exists'
      ];

      if (!validOperators.includes(condition.operator)) {
        return res.status(400).json({
          success: false,
          error: `Condition ${i + 1}: invalid operator. Must be one of: ${validOperators.join(', ')}`
        });
      }

      if (condition.logicalOperator && !['AND', 'OR'].includes(condition.logicalOperator)) {
        return res.status(400).json({
          success: false,
          error: `Condition ${i + 1}: logical operator must be AND or OR`
        });
      }
    }
  }

  // Validate actions
  if (!actions || !Array.isArray(actions) || actions.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'At least one action is required'
    });
  }

  if (actions.length > 10) {
    return res.status(400).json({
      success: false,
      error: 'Maximum 10 actions allowed per rule'
    });
  }

  const validActionTypes = [
    'notify', 'update_field', 'create_task', 'send_webhook',
    'escalate', 'assign_user', 'change_status', 'add_comment'
  ];

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];

    if (!action.type || !validActionTypes.includes(action.type)) {
      return res.status(400).json({
        success: false,
        error: `Action ${i + 1}: invalid type. Must be one of: ${validActionTypes.join(', ')}`
      });
    }

    if (!action.config || typeof action.config !== 'object') {
      return res.status(400).json({
        success: false,
        error: `Action ${i + 1}: config is required`
      });
    }

    // Validate specific action configs
    const configValidation = validateActionConfig(action.type, action.config);
    if (!configValidation.valid) {
      return res.status(400).json({
        success: false,
        error: `Action ${i + 1}: ${configValidation.error}`
      });
    }

    // Add unique ID if not present
    if (!action.id) {
      action.id = `action_${Date.now()}_${i}`;
    }
  }

  // Validate enabled flag
  if (enabled !== undefined && typeof enabled !== 'boolean') {
    return res.status(400).json({
      success: false,
      error: 'Enabled must be a boolean value'
    });
  }

  // Validate SLA config
  if (slaConfig) {
    const slaValidation = validateSLAConfig(slaConfig);
    if (!slaValidation.valid) {
      return res.status(400).json({
        success: false,
        error: `SLA config: ${slaValidation.error}`
      });
    }
  }

  next();
};

/**
 * Validate action configuration based on action type
 */
function validateActionConfig(type: string, config: any): { valid: boolean; error?: string } {
  switch (type) {
    case 'notify':
      if (!config.recipients) {
        return { valid: false, error: 'recipients are required' };
      }
      if (!config.message && !config.template) {
        return { valid: false, error: 'message or template is required' };
      }
      break;

    case 'update_field':
      if (!config.field) {
        return { valid: false, error: 'field is required' };
      }
      if (config.value === undefined) {
        return { valid: false, error: 'value is required' };
      }
      break;

    case 'create_task':
      if (!config.title) {
        return { valid: false, error: 'title is required' };
      }
      break;

    case 'send_webhook':
      if (!config.url) {
        return { valid: false, error: 'url is required' };
      }
      try {
        new URL(config.url);
      } catch {
        return { valid: false, error: 'invalid URL format' };
      }
      break;

    case 'escalate':
      if (!config.escalateTo) {
        return { valid: false, error: 'escalateTo is required' };
      }
      if (!config.reason) {
        return { valid: false, error: 'reason is required' };
      }
      break;

    case 'assign_user':
      if (!config.userId) {
        return { valid: false, error: 'userId is required' };
      }
      break;

    case 'change_status':
      if (!config.status) {
        return { valid: false, error: 'status is required' };
      }
      break;

    case 'add_comment':
      if (!config.comment) {
        return { valid: false, error: 'comment is required' };
      }
      break;
  }

  return { valid: true };
}

/**
 * Validate SLA configuration
 */
function validateSLAConfig(slaConfig: any): { valid: boolean; error?: string } {
  if (!slaConfig.name || typeof slaConfig.name !== 'string') {
    return { valid: false, error: 'name is required' };
  }

  if (!slaConfig.conditions || !Array.isArray(slaConfig.conditions) || slaConfig.conditions.length === 0) {
    return { valid: false, error: 'conditions are required' };
  }

  for (let i = 0; i < slaConfig.conditions.length; i++) {
    const condition = slaConfig.conditions[i];
    
    if (!condition.field || typeof condition.field !== 'string') {
      return { valid: false, error: `condition ${i + 1}: field is required` };
    }

    if (typeof condition.threshold !== 'number' || condition.threshold <= 0) {
      return { valid: false, error: `condition ${i + 1}: threshold must be a positive number` };
    }

    if (!['greater_than', 'less_than'].includes(condition.operator)) {
      return { valid: false, error: `condition ${i + 1}: operator must be greater_than or less_than` };
    }
  }

  if (slaConfig.escalationRules && Array.isArray(slaConfig.escalationRules)) {
    for (let i = 0; i < slaConfig.escalationRules.length; i++) {
      const rule = slaConfig.escalationRules[i];
      
      if (typeof rule.level !== 'number' || rule.level <= 0) {
        return { valid: false, error: `escalation rule ${i + 1}: level must be a positive number` };
      }

      if (typeof rule.delay !== 'number' || rule.delay < 0) {
        return { valid: false, error: `escalation rule ${i + 1}: delay must be a non-negative number` };
      }

      if (!rule.actions || !Array.isArray(rule.actions) || rule.actions.length === 0) {
        return { valid: false, error: `escalation rule ${i + 1}: actions are required` };
      }
    }
  }

  return { valid: true };
}

/**
 * Validate webhook payload
 */
export const validateWebhookPayload = (req: Request, res: Response, next: NextFunction) => {
  const { event, data, timestamp } = req.body;

  if (!event || typeof event !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Event is required and must be a string'
    });
  }

  if (!timestamp || typeof timestamp !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Timestamp is required and must be a string'
    });
  }

  // Validate timestamp format
  const timestampDate = new Date(timestamp);
  if (isNaN(timestampDate.getTime())) {
    return res.status(400).json({
      success: false,
      error: 'Invalid timestamp format'
    });
  }

  // Validate timestamp is not too old (prevent replay attacks)
  const timestampDate = new Date(timestamp);
  const now = new Date();
  const maxAge = 5 * 60 * 1000; // 5 minutes

  if (now.getTime() - timestampDate.getTime() > maxAge) {
    return res.status(400).json({
      success: false,
      error: 'Timestamp is too old'
    });
  }

  if (data && typeof data !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'Data must be an object if provided'
    });
  }

  next();
};

/**
 * Validate rule test request
 */
export const validateRuleTest = (req: Request, res: Response, next: NextFunction) => {
  const { rule, testData } = req.body;

  if (!rule || typeof rule !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'Rule configuration is required'
    });
  }

  if (!testData || typeof testData !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'Test data is required'
    });
  }

  // Validate rule structure (reuse existing validation)
  req.body = rule;
  validateAutomationRule(req, res, next);
};