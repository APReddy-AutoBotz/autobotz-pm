import { AutomationRule, AutomationExecution, RuleEvaluationContext, AUTOMATION_EVENTS } from './types.js';
import { AutomationEngine } from './engine.js';
import { logger } from '../lib/logger.js';

export class AutomationService {
  private automationEngine: AutomationEngine;

  constructor() {
    this.automationEngine = new AutomationEngine();
  }

  /**
   * Create a new automation rule
   */
  async createRule(ruleData: Omit<AutomationRule, 'id' | 'metadata'>): Promise<AutomationRule> {
    const rule: AutomationRule = {
      ...ruleData,
      id: this.generateRuleId(),
      metadata: {
        createdBy: ruleData.organizationId, // Should be actual user ID
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        triggerCount: 0,
        successCount: 0,
        failureCount: 0
      }
    };

    // Validate rule
    await this.validateRule(rule);

    // Save to database
    await this.saveRule(rule);

    // Initialize SLA monitoring if configured
    if (rule.slaConfig && rule.slaConfig.enabled) {
      await this.automationEngine.initializeSLAMonitoring(rule);
    }

    // Initialize scheduled jobs if configured
    if (rule.trigger.type === 'schedule') {
      await this.automationEngine.initializeScheduledJobs(rule);
    }

    logger.info('Automation rule created', {
      ruleId: rule.id,
      name: rule.name,
      organizationId: rule.organizationId
    });

    return rule;
  }

  /**
   * Update an existing automation rule
   */
  async updateRule(ruleId: string, updates: Partial<AutomationRule>): Promise<AutomationRule> {
    const existingRule = await this.getRuleById(ruleId);
    if (!existingRule) {
      throw new Error('Rule not found');
    }

    const updatedRule: AutomationRule = {
      ...existingRule,
      ...updates,
      id: ruleId, // Ensure ID doesn't change
      metadata: {
        ...existingRule.metadata,
        updatedAt: new Date().toISOString()
      }
    };

    // Validate updated rule
    await this.validateRule(updatedRule);

    // Update database
    await this.saveRule(updatedRule);

    // Update scheduled jobs if trigger changed
    if (updates.trigger || updates.enabled !== undefined) {
      await this.automationEngine.removeScheduledJobs(ruleId);
      if (updatedRule.trigger.type === 'schedule' && updatedRule.enabled) {
        await this.automationEngine.initializeScheduledJobs(updatedRule);
      }
    }

    logger.info('Automation rule updated', {
      ruleId,
      organizationId: updatedRule.organizationId
    });

    return updatedRule;
  }

  /**
   * Delete an automation rule
   */
  async deleteRule(ruleId: string): Promise<void> {
    const rule = await this.getRuleById(ruleId);
    if (!rule) {
      throw new Error('Rule not found');
    }

    // Remove scheduled jobs
    await this.automationEngine.removeScheduledJobs(ruleId);

    // Delete from database
    await this.deleteRuleFromDatabase(ruleId);

    logger.info('Automation rule deleted', {
      ruleId,
      organizationId: rule.organizationId
    });
  }

  /**
   * Get automation rule by ID
   */
  async getRuleById(ruleId: string): Promise<AutomationRule | null> {
    // Implementation would query database
    return null;
  }

  /**
   * Get all rules for an organization
   */
  async getRulesForOrganization(organizationId: string): Promise<AutomationRule[]> {
    // Implementation would query database
    return [];
  }

  /**
   * Get rules that should be triggered by an event
   */
  async getRulesForEvent(event: string, organizationId: string): Promise<AutomationRule[]> {
    const allRules = await this.getRulesForOrganization(organizationId);
    
    return allRules.filter(rule => 
      rule.enabled && 
      (rule.trigger.type === 'event' && rule.trigger.event === event)
    );
  }

  /**
   * Trigger automation rules for an event
   */
  async triggerEvent(event: string, data: any, organizationId: string, userId?: string): Promise<void> {
    const context: RuleEvaluationContext = {
      event,
      data,
      organizationId,
      userId,
      timestamp: new Date().toISOString()
    };

    await this.automationEngine.evaluateRules(context);
  }

  /**
   * Enable/disable a rule
   */
  async toggleRule(ruleId: string, enabled: boolean): Promise<void> {
    await this.updateRule(ruleId, { enabled });
  }

  /**
   * Get execution history for a rule
   */
  async getExecutionHistory(ruleId: string, limit: number = 50): Promise<AutomationExecution[]> {
    return await this.automationEngine.getExecutionHistory(ruleId, limit);
  }

  /**
   * Get rule statistics
   */
  async getRuleStatistics(ruleId: string): Promise<{
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    averageExecutionTime: number;
    lastExecution?: string;
  }> {
    const executions = await this.getExecutionHistory(ruleId, 1000);
    
    const stats = {
      totalExecutions: executions.length,
      successfulExecutions: executions.filter(e => e.status === 'success').length,
      failedExecutions: executions.filter(e => e.status === 'failed').length,
      averageExecutionTime: 0,
      lastExecution: executions[0]?.startedAt
    };

    if (executions.length > 0) {
      const totalTime = executions
        .filter(e => e.duration)
        .reduce((sum, e) => sum + (e.duration || 0), 0);
      
      stats.averageExecutionTime = totalTime / executions.length;
    }

    return stats;
  }

  /**
   * Test a rule without saving it
   */
  async testRule(rule: Omit<AutomationRule, 'id' | 'metadata'>, testData: any): Promise<{
    success: boolean;
    results?: any;
    error?: string;
  }> {
    try {
      // Create temporary rule for testing
      const testRule: AutomationRule = {
        ...rule,
        id: 'test_rule',
        metadata: {
          createdBy: 'test',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          triggerCount: 0,
          successCount: 0,
          failureCount: 0
        }
      };

      // Validate rule
      await this.validateRule(testRule);

      // Create test context
      const context: RuleEvaluationContext = {
        event: testRule.trigger.event || 'test.event',
        data: testData,
        organizationId: testRule.organizationId,
        timestamp: new Date().toISOString()
      };

      // Test rule execution (without actually executing actions)
      const results = await this.simulateRuleExecution(testRule, context);

      return {
        success: true,
        results
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get available events for rule creation
   */
  getAvailableEvents(): Array<{ event: string; description: string }> {
    return [
      { event: AUTOMATION_EVENTS.TASK_CREATED, description: 'When a task is created' },
      { event: AUTOMATION_EVENTS.TASK_UPDATED, description: 'When a task is updated' },
      { event: AUTOMATION_EVENTS.TASK_COMPLETED, description: 'When a task is completed' },
      { event: AUTOMATION_EVENTS.TASK_OVERDUE, description: 'When a task becomes overdue' },
      { event: AUTOMATION_EVENTS.TASK_ASSIGNED, description: 'When a task is assigned' },
      { event: AUTOMATION_EVENTS.PROJECT_CREATED, description: 'When a project is created' },
      { event: AUTOMATION_EVENTS.PROJECT_UPDATED, description: 'When a project is updated' },
      { event: AUTOMATION_EVENTS.PROJECT_COMPLETED, description: 'When a project is completed' },
      { event: AUTOMATION_EVENTS.DOCUMENT_CREATED, description: 'When a document is created' },
      { event: AUTOMATION_EVENTS.DOCUMENT_UPDATED, description: 'When a document is updated' },
      { event: AUTOMATION_EVENTS.DOCUMENT_APPROVED, description: 'When a document is approved' },
      { event: AUTOMATION_EVENTS.USER_JOINED, description: 'When a user joins the organization' },
      { event: AUTOMATION_EVENTS.USER_LEFT, description: 'When a user leaves the organization' },
      { event: AUTOMATION_EVENTS.SLA_BREACH, description: 'When an SLA is breached' },
      { event: AUTOMATION_EVENTS.SYSTEM_ALERT, description: 'When a system alert is triggered' }
    ];
  }

  /**
   * Get available action types
   */
  getAvailableActions(): Array<{ type: string; description: string; configSchema: any }> {
    return [
      {
        type: 'notify',
        description: 'Send notification to users',
        configSchema: {
          recipients: { type: 'array', required: true },
          message: { type: 'string', required: true },
          channel: { type: 'string', enum: ['email', 'slack', 'teams'] }
        }
      },
      {
        type: 'update_field',
        description: 'Update a field on an entity',
        configSchema: {
          entityType: { type: 'string', required: true },
          field: { type: 'string', required: true },
          value: { type: 'any', required: true }
        }
      },
      {
        type: 'create_task',
        description: 'Create a new task',
        configSchema: {
          title: { type: 'string', required: true },
          description: { type: 'string' },
          assigneeId: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] }
        }
      },
      {
        type: 'send_webhook',
        description: 'Send webhook to external system',
        configSchema: {
          url: { type: 'string', required: true },
          secret: { type: 'string' },
          payload: { type: 'object' }
        }
      },
      {
        type: 'escalate',
        description: 'Escalate to higher authority',
        configSchema: {
          escalateTo: { type: 'array', required: true },
          reason: { type: 'string', required: true },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] }
        }
      },
      {
        type: 'assign_user',
        description: 'Assign user to entity',
        configSchema: {
          userId: { type: 'string', required: true },
          entityType: { type: 'string', required: true }
        }
      },
      {
        type: 'change_status',
        description: 'Change entity status',
        configSchema: {
          status: { type: 'string', required: true },
          entityType: { type: 'string', required: true },
          reason: { type: 'string' }
        }
      },
      {
        type: 'add_comment',
        description: 'Add comment to entity',
        configSchema: {
          comment: { type: 'string', required: true },
          entityType: { type: 'string', required: true },
          isInternal: { type: 'boolean' }
        }
      }
    ];
  }

  /**
   * Validate automation rule
   */
  private async validateRule(rule: AutomationRule): Promise<void> {
    // Validate basic structure
    if (!rule.name || !rule.organizationId) {
      throw new Error('Rule name and organization ID are required');
    }

    // Validate trigger
    if (!rule.trigger || !rule.trigger.type) {
      throw new Error('Rule trigger is required');
    }

    if (rule.trigger.type === 'event' && !rule.trigger.event) {
      throw new Error('Event trigger requires event name');
    }

    if (rule.trigger.type === 'schedule' && !rule.trigger.schedule) {
      throw new Error('Schedule trigger requires cron expression');
    }

    // Validate actions
    if (!rule.actions || rule.actions.length === 0) {
      throw new Error('Rule must have at least one action');
    }

    for (const action of rule.actions) {
      if (!action.type || !action.config) {
        throw new Error('Action must have type and config');
      }
    }

    // Validate SLA config if present
    if (rule.slaConfig && rule.slaConfig.enabled) {
      if (!rule.slaConfig.conditions || rule.slaConfig.conditions.length === 0) {
        throw new Error('SLA config requires conditions');
      }
    }
  }

  /**
   * Simulate rule execution for testing
   */
  private async simulateRuleExecution(rule: AutomationRule, context: RuleEvaluationContext): Promise<any> {
    // This would simulate the rule execution without actually performing actions
    return {
      conditionsEvaluated: true,
      actionsToExecute: rule.actions.map(action => ({
        type: action.type,
        config: action.config
      })),
      context
    };
  }

  // Database operations (to be implemented with actual database)
  private async saveRule(rule: AutomationRule): Promise<void> {
    // Implementation would save to database
    logger.info('Rule saved to database', { ruleId: rule.id });
  }

  private async deleteRuleFromDatabase(ruleId: string): Promise<void> {
    // Implementation would delete from database
    logger.info('Rule deleted from database', { ruleId });
  }

  private generateRuleId(): string {
    return `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}