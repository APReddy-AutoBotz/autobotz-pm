import { AutomationRule, SLAConfig, SLACondition, EscalationRule, RuleEvaluationContext } from './types.js';
import { logger } from '../lib/logger.js';
import { AutomationEngine } from './engine.js';

interface SLATracker {
  id: string;
  ruleId: string;
  entityId: string; // task ID, project ID, etc.
  entityType: string; // 'task', 'project', etc.
  slaConfig: SLAConfig;
  startTime: string;
  thresholdTime: string;
  status: 'active' | 'breached' | 'resolved' | 'cancelled';
  escalationLevel: number;
  organizationId: string;
  metadata: Record<string, any>;
}

export class SLAMonitor {
  private slaTrackers: Map<string, SLATracker> = new Map();
  private checkInterval: NodeJS.Timeout | null = null;
  private automationEngine?: AutomationEngine;

  constructor() {
    this.startMonitoring();
  }

  /**
   * Set automation engine reference (to avoid circular dependency)
   */
  setAutomationEngine(engine: AutomationEngine): void {
    this.automationEngine = engine;
  }

  /**
   * Add SLA rule for monitoring
   */
  async addSLARule(rule: AutomationRule): Promise<void> {
    if (!rule.slaConfig || !rule.slaConfig.enabled) {
      return;
    }

    logger.info('Adding SLA rule for monitoring', {
      ruleId: rule.id,
      slaName: rule.slaConfig.name,
      organizationId: rule.organizationId
    });

    // Store SLA configuration for future entity tracking
    await this.storeSLAConfiguration(rule);
  }

  /**
   * Start tracking SLA for a specific entity (task, project, etc.)
   */
  async startSLATracking(
    ruleId: string,
    entityId: string,
    entityType: string,
    entityData: any,
    organizationId: string
  ): Promise<void> {
    const rule = await this.getSLARule(ruleId);
    if (!rule || !rule.slaConfig) {
      return;
    }

    const slaConfig = rule.slaConfig;
    const startTime = new Date().toISOString();
    
    // Calculate threshold time based on SLA conditions
    const thresholdTime = this.calculateThresholdTime(slaConfig.conditions, entityData, startTime);

    const tracker: SLATracker = {
      id: this.generateTrackerId(),
      ruleId,
      entityId,
      entityType,
      slaConfig,
      startTime,
      thresholdTime,
      status: 'active',
      escalationLevel: 0,
      organizationId,
      metadata: {
        entityData,
        createdAt: startTime
      }
    };

    this.slaTrackers.set(tracker.id, tracker);

    logger.info('SLA tracking started', {
      trackerId: tracker.id,
      entityId,
      entityType,
      thresholdTime
    });

    // Save to database
    await this.saveSLATracker(tracker);
  }

  /**
   * Stop SLA tracking for an entity
   */
  async stopSLATracking(entityId: string, entityType: string, reason: 'resolved' | 'cancelled'): Promise<void> {
    const trackers = Array.from(this.slaTrackers.values()).filter(
      t => t.entityId === entityId && t.entityType === entityType && t.status === 'active'
    );

    for (const tracker of trackers) {
      tracker.status = reason;
      await this.updateSLATracker(tracker);
      
      logger.info('SLA tracking stopped', {
        trackerId: tracker.id,
        entityId,
        reason
      });
    }
  }

  /**
   * Update entity data for SLA tracking
   */
  async updateSLATracking(entityId: string, entityType: string, updatedData: any): Promise<void> {
    const trackers = Array.from(this.slaTrackers.values()).filter(
      t => t.entityId === entityId && t.entityType === entityType && t.status === 'active'
    );

    for (const tracker of trackers) {
      // Recalculate threshold if needed
      const newThresholdTime = this.calculateThresholdTime(
        tracker.slaConfig.conditions,
        updatedData,
        tracker.startTime
      );

      if (newThresholdTime !== tracker.thresholdTime) {
        tracker.thresholdTime = newThresholdTime;
        tracker.metadata.entityData = updatedData;
        await this.updateSLATracker(tracker);

        logger.info('SLA threshold updated', {
          trackerId: tracker.id,
          newThresholdTime
        });
      }
    }
  }

  /**
   * Start monitoring SLAs (check every minute)
   */
  private startMonitoring(): void {
    this.checkInterval = setInterval(async () => {
      await this.checkSLABreaches();
    }, 60000); // Check every minute

    logger.info('SLA monitoring started');
  }

  /**
   * Check for SLA breaches and trigger escalations
   */
  private async checkSLABreaches(): Promise<void> {
    const now = new Date();
    const activeTrackers = Array.from(this.slaTrackers.values()).filter(
      t => t.status === 'active'
    );

    for (const tracker of activeTrackers) {
      const thresholdTime = new Date(tracker.thresholdTime);
      
      if (now >= thresholdTime) {
        await this.handleSLABreach(tracker);
      }
    }
  }

  /**
   * Handle SLA breach and trigger escalations
   */
  private async handleSLABreach(tracker: SLATracker): Promise<void> {
    tracker.status = 'breached';
    
    logger.warn('SLA breach detected', {
      trackerId: tracker.id,
      entityId: tracker.entityId,
      entityType: tracker.entityType,
      thresholdTime: tracker.thresholdTime
    });

    // Trigger SLA breach event
    await this.triggerSLABreachEvent(tracker);

    // Handle escalations
    await this.handleEscalations(tracker);

    await this.updateSLATracker(tracker);
  }

  /**
   * Trigger SLA breach event through automation engine
   */
  private async triggerSLABreachEvent(tracker: SLATracker): Promise<void> {
    if (!this.automationEngine) {
      logger.error('Automation engine not available for SLA breach event');
      return;
    }

    const context: RuleEvaluationContext = {
      event: 'sla.breach',
      data: {
        trackerId: tracker.id,
        ruleId: tracker.ruleId,
        entityId: tracker.entityId,
        entityType: tracker.entityType,
        slaName: tracker.slaConfig.name,
        thresholdTime: tracker.thresholdTime,
        breachTime: new Date().toISOString(),
        escalationLevel: tracker.escalationLevel,
        metadata: tracker.metadata
      },
      organizationId: tracker.organizationId,
      timestamp: new Date().toISOString()
    };

    await this.automationEngine.evaluateRules(context);
  }

  /**
   * Handle escalation rules
   */
  private async handleEscalations(tracker: SLATracker): Promise<void> {
    const escalationRules = tracker.slaConfig.escalationRules
      .filter(rule => rule.level > tracker.escalationLevel)
      .sort((a, b) => a.level - b.level);

    for (const escalationRule of escalationRules) {
      // Schedule escalation
      setTimeout(async () => {
        await this.executeEscalation(tracker, escalationRule);
      }, escalationRule.delay * 60 * 1000); // Convert minutes to milliseconds
    }
  }

  /**
   * Execute escalation actions
   */
  private async executeEscalation(tracker: SLATracker, escalationRule: EscalationRule): Promise<void> {
    // Check if tracker is still breached
    const currentTracker = this.slaTrackers.get(tracker.id);
    if (!currentTracker || currentTracker.status !== 'breached') {
      return;
    }

    logger.info('Executing SLA escalation', {
      trackerId: tracker.id,
      escalationLevel: escalationRule.level,
      actionsCount: escalationRule.actions.length
    });

    currentTracker.escalationLevel = escalationRule.level;

    // Execute escalation actions through automation engine
    if (this.automationEngine) {
      const context: RuleEvaluationContext = {
        event: 'sla.escalation',
        data: {
          trackerId: tracker.id,
          escalationLevel: escalationRule.level,
          actions: escalationRule.actions,
          entityId: tracker.entityId,
          entityType: tracker.entityType
        },
        organizationId: tracker.organizationId,
        timestamp: new Date().toISOString()
      };

      await this.automationEngine.evaluateRules(context);
    }

    await this.updateSLATracker(currentTracker);
  }

  /**
   * Calculate threshold time based on SLA conditions
   */
  private calculateThresholdTime(conditions: SLACondition[], entityData: any, startTime: string): string {
    let maxThreshold = 0;

    for (const condition of conditions) {
      const fieldValue = this.getFieldValue(condition.field, entityData);
      
      if (condition.operator === 'greater_than') {
        maxThreshold = Math.max(maxThreshold, condition.threshold);
      } else if (condition.operator === 'less_than') {
        // For less_than, use the threshold as the limit
        maxThreshold = Math.max(maxThreshold, condition.threshold);
      }
    }

    const thresholdTime = new Date(startTime);
    thresholdTime.setMinutes(thresholdTime.getMinutes() + maxThreshold);
    
    return thresholdTime.toISOString();
  }

  /**
   * Get field value from entity data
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
   * Get SLA statistics for an organization
   */
  async getSLAStatistics(organizationId: string): Promise<{
    totalTracked: number;
    activeTrackers: number;
    breachedTrackers: number;
    resolvedTrackers: number;
    averageResolutionTime: number;
  }> {
    const trackers = Array.from(this.slaTrackers.values()).filter(
      t => t.organizationId === organizationId
    );

    const stats = {
      totalTracked: trackers.length,
      activeTrackers: trackers.filter(t => t.status === 'active').length,
      breachedTrackers: trackers.filter(t => t.status === 'breached').length,
      resolvedTrackers: trackers.filter(t => t.status === 'resolved').length,
      averageResolutionTime: 0
    };

    // Calculate average resolution time
    const resolvedTrackers = trackers.filter(t => t.status === 'resolved');
    if (resolvedTrackers.length > 0) {
      const totalTime = resolvedTrackers.reduce((sum, tracker) => {
        const start = new Date(tracker.startTime).getTime();
        const end = new Date().getTime(); // Simplified - should use actual resolution time
        return sum + (end - start);
      }, 0);
      
      stats.averageResolutionTime = totalTime / resolvedTrackers.length / (1000 * 60); // Convert to minutes
    }

    return stats;
  }

  // Database operations (to be implemented with actual database)
  private async storeSLAConfiguration(rule: AutomationRule): Promise<void> {
    // Implementation would save SLA config to database
    logger.info('SLA configuration stored', { ruleId: rule.id });
  }

  private async getSLARule(ruleId: string): Promise<AutomationRule | null> {
    // Implementation would query database
    return null;
  }

  private async saveSLATracker(tracker: SLATracker): Promise<void> {
    // Implementation would save to database
    logger.info('SLA tracker saved', { trackerId: tracker.id });
  }

  private async updateSLATracker(tracker: SLATracker): Promise<void> {
    // Implementation would update database
    logger.info('SLA tracker updated', { trackerId: tracker.id });
  }

  private generateTrackerId(): string {
    return `sla_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Cleanup - stop monitoring
   */
  async cleanup(): Promise<void> {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.slaTrackers.clear();
    logger.info('SLA monitoring stopped');
  }
}