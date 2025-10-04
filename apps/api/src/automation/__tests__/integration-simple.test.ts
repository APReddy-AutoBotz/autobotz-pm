import { describe, it, expect } from 'vitest';
import { AutomationService } from '../service.js';
import { AutomationEngine } from '../engine.js';
import { WebhookService } from '../webhook-service.js';
import { SchedulerService } from '../scheduler-service.js';
import { SLAMonitor } from '../sla-monitor.js';
import { ActionExecutor } from '../action-executor.js';
import { AUTOMATION_EVENTS } from '../types.js';

describe('Automation System Integration', () => {
  it('should create automation service successfully', () => {
    const service = new AutomationService();
    expect(service).toBeDefined();
  });

  it('should create automation engine successfully', () => {
    const engine = new AutomationEngine();
    expect(engine).toBeDefined();
  });

  it('should create webhook service successfully', () => {
    const webhookService = new WebhookService();
    expect(webhookService).toBeDefined();
  });

  it('should create scheduler service successfully', () => {
    const schedulerService = new SchedulerService();
    expect(schedulerService).toBeDefined();
  });

  it('should create SLA monitor successfully', () => {
    const slaMonitor = new SLAMonitor();
    expect(slaMonitor).toBeDefined();
  });

  it('should create action executor successfully', () => {
    const actionExecutor = new ActionExecutor();
    expect(actionExecutor).toBeDefined();
  });

  it('should have all automation events defined', () => {
    expect(AUTOMATION_EVENTS.TASK_CREATED).toBe('task.created');
    expect(AUTOMATION_EVENTS.TASK_UPDATED).toBe('task.updated');
    expect(AUTOMATION_EVENTS.TASK_COMPLETED).toBe('task.completed');
    expect(AUTOMATION_EVENTS.PROJECT_CREATED).toBe('project.created');
    expect(AUTOMATION_EVENTS.DOCUMENT_CREATED).toBe('document.created');
  });

  it('should get available events from service', () => {
    const service = new AutomationService();
    const events = service.getAvailableEvents();
    
    expect(events).toBeInstanceOf(Array);
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]).toHaveProperty('event');
    expect(events[0]).toHaveProperty('description');
  });

  it('should get available actions from service', () => {
    const service = new AutomationService();
    const actions = service.getAvailableActions();
    
    expect(actions).toBeInstanceOf(Array);
    expect(actions.length).toBeGreaterThan(0);
    expect(actions[0]).toHaveProperty('type');
    expect(actions[0]).toHaveProperty('description');
    expect(actions[0]).toHaveProperty('configSchema');
  });

  it('should validate webhook URL correctly', () => {
    const webhookService = new WebhookService();
    
    expect(webhookService.validateWebhookUrl('https://example.com/webhook')).toBe(true);
    expect(webhookService.validateWebhookUrl('http://localhost:3000/webhook')).toBe(true);
    expect(webhookService.validateWebhookUrl('invalid-url')).toBe(false);
    expect(webhookService.validateWebhookUrl('ftp://example.com')).toBe(false);
  });

  it('should validate cron expressions', () => {
    const schedulerService = new SchedulerService();
    
    // Valid expressions
    expect(schedulerService.validateCronExpression('0 9 * * 1-5').valid).toBe(true);
    expect(schedulerService.validateCronExpression('*/15 * * * *').valid).toBe(true);
    expect(schedulerService.validateCronExpression('0 0 1 * *').valid).toBe(true);
    
    // Invalid expressions
    expect(schedulerService.validateCronExpression('invalid').valid).toBe(false);
    expect(schedulerService.validateCronExpression('').valid).toBe(false);
  });

  it('should get cron examples', () => {
    const schedulerService = new SchedulerService();
    const examples = schedulerService.getCronExamples();
    
    expect(examples).toBeInstanceOf(Array);
    expect(examples.length).toBeGreaterThan(0);
    expect(examples[0]).toHaveProperty('expression');
    expect(examples[0]).toHaveProperty('description');
  });
});