import cron from 'node-cron';
import { AutomationRule, ScheduledJob, RuleEvaluationContext } from './types.js';
import { logger } from '../lib/logger.js';
import { AutomationEngine } from './engine.js';

export class SchedulerService {
  private scheduledJobs: Map<string, cron.ScheduledTask> = new Map();
  private automationEngine?: AutomationEngine;

  constructor() {
    // Initialize with existing scheduled jobs on startup
    this.initializeScheduledJobs();
  }

  /**
   * Set automation engine reference (to avoid circular dependency)
   */
  setAutomationEngine(engine: AutomationEngine): void {
    this.automationEngine = engine;
  }

  /**
   * Schedule a rule to run on cron schedule
   */
  async scheduleRule(rule: AutomationRule): Promise<void> {
    if (rule.trigger.type !== 'schedule' || !rule.trigger.schedule) {
      throw new Error('Rule is not a scheduled rule');
    }

    const cronExpression = rule.trigger.schedule;
    
    // Normalize and validate cron expression
    const normalizedExpression = this.normalizeCronExpression(cronExpression);
    if (!cron.validate(normalizedExpression)) {
      throw new Error(`Invalid cron expression: ${cronExpression}`);
    }

    // Remove existing job if it exists
    await this.unscheduleRule(rule.id);

    // Create new scheduled task
    const task = cron.schedule(normalizedExpression, async () => {
      await this.executeScheduledRule(rule);
    }, {
      scheduled: rule.enabled,
      timezone: 'UTC'
    });

    this.scheduledJobs.set(rule.id, task);

    // Save to database
    await this.saveScheduledJob({
      id: this.generateJobId(),
      ruleId: rule.id,
      cronExpression,
      nextRun: this.getNextRunTime(cronExpression),
      enabled: rule.enabled,
      organizationId: rule.organizationId
    });

    logger.info('Rule scheduled successfully', {
      ruleId: rule.id,
      cronExpression,
      enabled: rule.enabled
    });
  }

  /**
   * Unschedule a rule
   */
  async unscheduleRule(ruleId: string): Promise<void> {
    const task = this.scheduledJobs.get(ruleId);
    
    if (task) {
      task.stop();
      task.destroy();
      this.scheduledJobs.delete(ruleId);
    }

    // Remove from database
    await this.removeScheduledJob(ruleId);

    logger.info('Rule unscheduled', { ruleId });
  }

  /**
   * Execute a scheduled rule
   */
  private async executeScheduledRule(rule: AutomationRule): Promise<void> {
    try {
      logger.info('Executing scheduled rule', {
        ruleId: rule.id,
        name: rule.name,
        organizationId: rule.organizationId
      });

      // Update last run time
      await this.updateLastRunTime(rule.id);

      // Create evaluation context for scheduled execution
      const context: RuleEvaluationContext = {
        event: 'schedule.triggered',
        data: {
          ruleId: rule.id,
          scheduledAt: new Date().toISOString(),
          trigger: 'schedule'
        },
        organizationId: rule.organizationId,
        timestamp: new Date().toISOString()
      };

      // Execute through automation engine
      if (this.automationEngine) {
        await this.automationEngine.evaluateRules(context);
      } else {
        logger.error('Automation engine not set for scheduler service');
      }

    } catch (error) {
      logger.error('Scheduled rule execution failed', {
        ruleId: rule.id,
        error: error.message
      });
    }
  }

  /**
   * Enable/disable a scheduled rule
   */
  async toggleScheduledRule(ruleId: string, enabled: boolean): Promise<void> {
    const task = this.scheduledJobs.get(ruleId);
    
    if (task) {
      if (enabled) {
        task.start();
      } else {
        task.stop();
      }

      await this.updateScheduledJobStatus(ruleId, enabled);

      logger.info('Scheduled rule toggled', {
        ruleId,
        enabled
      });
    }
  }

  /**
   * Get next run time for cron expression
   */
  private getNextRunTime(cronExpression: string): string {
    try {
      // This is a simplified implementation
      // In production, you'd use a proper cron parser
      const now = new Date();
      const nextRun = new Date(now.getTime() + 60000); // Add 1 minute as placeholder
      return nextRun.toISOString();
    } catch (error) {
      logger.error('Error calculating next run time', {
        cronExpression,
        error: error.message
      });
      return new Date().toISOString();
    }
  }

  /**
   * Initialize scheduled jobs from database on startup
   */
  private async initializeScheduledJobs(): Promise<void> {
    try {
      const scheduledJobs = await this.getScheduledJobsFromDatabase();
      
      for (const job of scheduledJobs) {
        if (job.enabled) {
          // Recreate cron task
          const task = cron.schedule(job.cronExpression, async () => {
            // Get rule and execute
            const rule = await this.getRuleById(job.ruleId);
            if (rule) {
              await this.executeScheduledRule(rule);
            }
          }, {
            scheduled: true,
            timezone: 'UTC'
          });

          this.scheduledJobs.set(job.ruleId, task);
        }
      }

      logger.info('Scheduled jobs initialized', {
        count: scheduledJobs.length
      });

    } catch (error) {
      logger.error('Failed to initialize scheduled jobs', {
        error: error.message
      });
    }
  }

  /**
   * Get all scheduled jobs for an organization
   */
  async getScheduledJobs(organizationId: string): Promise<ScheduledJob[]> {
    // Implementation would query database
    return [];
  }

  /**
   * Get scheduled job status
   */
  async getJobStatus(ruleId: string): Promise<{
    scheduled: boolean;
    nextRun?: string;
    lastRun?: string;
    enabled: boolean;
  }> {
    const task = this.scheduledJobs.get(ruleId);
    const job = await this.getScheduledJobFromDatabase(ruleId);

    return {
      scheduled: !!task,
      nextRun: job?.nextRun,
      lastRun: job?.lastRun,
      enabled: job?.enabled || false
    };
  }

  /**
   * Validate cron expression
   */
  validateCronExpression(expression: string): { valid: boolean; error?: string } {
    try {
      // Convert 5-field cron to 6-field if needed (add seconds at the beginning)
      const normalizedExpression = this.normalizeCronExpression(expression);
      
      if (!cron.validate(normalizedExpression)) {
        return {
          valid: false,
          error: 'Invalid cron expression format'
        };
      }

      return { valid: true };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  /**
   * Normalize cron expression to 6-field format (add seconds if missing)
   */
  private normalizeCronExpression(expression: string): string {
    const parts = expression.trim().split(/\s+/);
    
    // If 5 fields, add seconds (0) at the beginning
    if (parts.length === 5) {
      return `0 ${expression}`;
    }
    
    return expression;
  }

  /**
   * Get cron expression examples
   */
  getCronExamples(): Array<{ expression: string; description: string }> {
    return [
      { expression: '0 9 * * 1-5', description: 'Every weekday at 9:00 AM' },
      { expression: '0 0 * * 0', description: 'Every Sunday at midnight' },
      { expression: '*/15 * * * *', description: 'Every 15 minutes' },
      { expression: '0 */2 * * *', description: 'Every 2 hours' },
      { expression: '0 0 1 * *', description: 'First day of every month at midnight' },
      { expression: '0 0 * * 1', description: 'Every Monday at midnight' }
    ];
  }

  // Database operations (to be implemented with actual database)
  private async saveScheduledJob(job: ScheduledJob): Promise<void> {
    // Implementation would save to database
    logger.info('Scheduled job saved', { jobId: job.id, ruleId: job.ruleId });
  }

  private async removeScheduledJob(ruleId: string): Promise<void> {
    // Implementation would remove from database
    logger.info('Scheduled job removed', { ruleId });
  }

  private async updateLastRunTime(ruleId: string): Promise<void> {
    // Implementation would update database
    logger.info('Last run time updated', { ruleId });
  }

  private async updateScheduledJobStatus(ruleId: string, enabled: boolean): Promise<void> {
    // Implementation would update database
    logger.info('Scheduled job status updated', { ruleId, enabled });
  }

  private async getScheduledJobsFromDatabase(): Promise<ScheduledJob[]> {
    // Implementation would query database
    return [];
  }

  private async getScheduledJobFromDatabase(ruleId: string): Promise<ScheduledJob | null> {
    // Implementation would query database
    return null;
  }

  private async getRuleById(ruleId: string): Promise<AutomationRule | null> {
    // Implementation would query database
    return null;
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Cleanup - stop all scheduled jobs
   */
  async cleanup(): Promise<void> {
    for (const [ruleId, task] of this.scheduledJobs) {
      task.stop();
      task.destroy();
    }
    this.scheduledJobs.clear();
    logger.info('All scheduled jobs stopped');
  }
}