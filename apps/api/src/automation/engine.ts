import { 
  AutomationRule, 
  AutomationExecution, 
  RuleEvaluationContext, 
  AutomationCondition,
  AutomationAction,
  AUTOMATION_EVENTS
} from './types.js';
import { logger } from '../lib/logger.js';
import { WebhookService } from './webhook-service.js';
import { SLAMonitor } from './sla-monitor.js';
import { SchedulerService } from './scheduler-service.js';
import { ActionExecutor } from './action-executor.js';

export class AutomationEngine {
  private webhookService: WebhookService;
  private slaMonitor: SLAMonitor;
  private schedulerService: SchedulerService;
  private actionExecutor: ActionExecutor;

  constructor() {
    this.webhookService = new WebhookService();
    this.slaMonitor = new SLAMonitor();
    this.schedulerService = new SchedulerService();
    this.actionExecutor = new ActionExecutor();
  }

  /**
   * Main entry point for evaluating automation rules
   */
  async evaluateRules(context: RuleEvaluationContext): Promise<void> {
    try {
      logger.info('Evaluating automation rules', {
        event: context.event,
        organizationId: context.organizationId,
        timestamp: context.timestamp
      });

      const rules = await this.getRulesForEvent(context.event, context.organizationId);
      
      for (const rule of rules) {
        if (!rule.enabled) {
          continue;
        }

        try {
          const shouldExecute = await this.evaluateConditions(rule.trigger.conditions, context.data);
          
          if (shouldExecute) {
            await this.executeRule(rule, context);
          }
        } catch (error) {
          logger.error('Error evaluating rule', {
            ruleId: rule.id,
            error: error.message,
            context
          });
        }
      }
    } catch (error) {
      logger.error('Error in automation engine', {
        error: error.message,
        context
      });
    }
  }

  /**
   * Execute a specific automation rule
   */
  private async executeRule(rule: AutomationRule, context: RuleEvaluationContext): Promise<void> {
    const executionId = this.generateExecutionId();
    
    const execution: AutomationExecution = {
      id: executionId,
      ruleId: rule.id,
      status: 'pending',
      input: context.data,
      startedAt: new Date().toISOString(),
      retryCount: 0,
      executionContext: {
        userId: context.userId,
        organizationId: context.organizationId,
        triggeredBy: context.event
      }
    };

    try {
      // Log execution start
      await this.logExecution(execution);
      
      execution.status = 'running';
      await this.updateExecution(execution);

      // Execute all actions
      const results = await this.actionExecutor.executeActions(rule.actions, context);
      
      execution.status = 'success';
      execution.output = results;
      execution.completedAt = new Date().toISOString();
      execution.duration = Date.now() - new Date(execution.startedAt).getTime();

      // Update rule statistics
      await this.updateRuleStats(rule.id, true);
      
      logger.info('Rule executed successfully', {
        ruleId: rule.id,
        executionId,
        duration: execution.duration
      });

    } catch (error) {
      execution.status = 'failed';
      execution.error = error.message;
      execution.completedAt = new Date().toISOString();
      execution.duration = Date.now() - new Date(execution.startedAt).getTime();

      await this.updateRuleStats(rule.id, false);
      
      logger.error('Rule execution failed', {
        ruleId: rule.id,
        executionId,
        error: error.message
      });
    } finally {
      await this.updateExecution(execution);
    }
  }

  /**
   * Evaluate conditions against data
   */
  private async evaluateConditions(conditions: AutomationCondition[], data: any): Promise<boolean> {
    if (!conditions || conditions.length === 0) {
      return true;
    }

    let result = true;
    let currentLogicalOperator: 'AND' | 'OR' = 'AND';

    for (let i = 0; i < conditions.length; i++) {
      const condition = conditions[i];
      const conditionResult = this.evaluateCondition(condition, data);

      if (i === 0) {
        result = conditionResult;
      } else {
        if (currentLogicalOperator === 'AND') {
          result = result && conditionResult;
        } else {
          result = result || conditionResult;
        }
      }

      // Set logical operator for next iteration
      if (condition.logicalOperator) {
        currentLogicalOperator = condition.logicalOperator;
      }
    }

    return result;
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(condition: AutomationCondition, data: any): boolean {
    const fieldValue = this.getFieldValue(condition.field, data);
    const { operator, value } = condition;

    switch (operator) {
      case 'equals':
        return fieldValue === value;
      case 'not_equals':
        return fieldValue !== value;
      case 'contains':
        return String(fieldValue).includes(String(value));
      case 'not_contains':
        return !String(fieldValue).includes(String(value));
      case 'greater_than':
        return Number(fieldValue) > Number(value);
      case 'less_than':
        return Number(fieldValue) < Number(value);
      case 'in':
        return Array.isArray(value) && value.includes(fieldValue);
      case 'not_in':
        return Array.isArray(value) && !value.includes(fieldValue);
      case 'exists':
        return fieldValue !== undefined && fieldValue !== null;
      case 'not_exists':
        return fieldValue === undefined || fieldValue === null;
      default:
        logger.warn('Unknown condition operator', { operator });
        return false;
    }
  }

  /**
   * Get field value from nested object using dot notation
   */
  private getFieldValue(field: string, data: any): any {
    const keys = field.split('.');
    let value = data;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return undefined;
      }
    }

    return value;
  }

  /**
   * Get rules that should be evaluated for a specific event
   */
  private async getRulesForEvent(event: string, organizationId: string): Promise<AutomationRule[]> {
    // This would typically query the database
    // For now, return empty array - will be implemented in service layer
    return [];
  }

  /**
   * Log automation execution
   */
  private async logExecution(execution: AutomationExecution): Promise<void> {
    // Implementation would save to database
    logger.info('Automation execution logged', {
      executionId: execution.id,
      ruleId: execution.ruleId,
      status: execution.status
    });
  }

  /**
   * Update automation execution
   */
  private async updateExecution(execution: AutomationExecution): Promise<void> {
    // Implementation would update database record
    logger.info('Automation execution updated', {
      executionId: execution.id,
      status: execution.status
    });
  }

  /**
   * Update rule statistics
   */
  private async updateRuleStats(ruleId: string, success: boolean): Promise<void> {
    // Implementation would update rule statistics in database
    logger.info('Rule stats updated', {
      ruleId,
      success
    });
  }

  /**
   * Generate unique execution ID
   */
  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Initialize SLA monitoring for a rule
   */
  async initializeSLAMonitoring(rule: AutomationRule): Promise<void> {
    if (rule.slaConfig && rule.slaConfig.enabled) {
      await this.slaMonitor.addSLARule(rule);
    }
  }

  /**
   * Initialize scheduled jobs for a rule
   */
  async initializeScheduledJobs(rule: AutomationRule): Promise<void> {
    if (rule.trigger.type === 'schedule' && rule.trigger.schedule) {
      await this.schedulerService.scheduleRule(rule);
    }
  }

  /**
   * Remove scheduled jobs for a rule
   */
  async removeScheduledJobs(ruleId: string): Promise<void> {
    await this.schedulerService.unscheduleRule(ruleId);
  }

  /**
   * Get execution history for a rule
   */
  async getExecutionHistory(ruleId: string, limit: number = 50): Promise<AutomationExecution[]> {
    // Implementation would query database
    return [];
  }

  /**
   * Cancel running execution
   */
  async cancelExecution(executionId: string): Promise<void> {
    // Implementation would cancel running execution
    logger.info('Execution cancelled', { executionId });
  }
}