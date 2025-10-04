// Automation Rules Engine Types
export interface AutomationRule {
  id: string;
  name: string;
  description?: string;
  organizationId: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  actions: AutomationAction[];
  metadata: {
    createdBy: string;
    createdAt: string;
    updatedAt: string;
    lastTriggered?: string;
    triggerCount: number;
    successCount: number;
    failureCount: number;
  };
  slaConfig?: SLAConfig;
}

export interface AutomationTrigger {
  type: 'event' | 'schedule' | 'webhook' | 'sla_breach';
  event?: string; // task.created, task.updated, project.completed, etc.
  schedule?: string; // cron expression
  webhook?: WebhookTrigger;
  conditions: AutomationCondition[];
}

export interface WebhookTrigger {
  url: string;
  secret: string;
  retryConfig: {
    maxRetries: number;
    backoffMultiplier: number;
    initialDelay: number;
  };
  idempotencyKey?: string;
}

export interface AutomationCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'greater_than' | 'less_than' | 'in' | 'not_in' | 'exists' | 'not_exists';
  value: any;
  logicalOperator?: 'AND' | 'OR';
}

export interface AutomationAction {
  id: string;
  type: 'notify' | 'update_field' | 'create_task' | 'send_webhook' | 'escalate' | 'assign_user' | 'change_status' | 'add_comment';
  config: Record<string, any>;
  retryConfig?: {
    maxRetries: number;
    delay: number;
  };
}

export interface SLAConfig {
  name: string;
  conditions: SLACondition[];
  escalationRules: EscalationRule[];
  enabled: boolean;
}

export interface SLACondition {
  field: string; // 'task.created_at', 'task.due_date', etc.
  threshold: number; // in minutes
  operator: 'greater_than' | 'less_than';
}

export interface EscalationRule {
  level: number;
  delay: number; // minutes after SLA breach
  actions: AutomationAction[];
}

export interface AutomationExecution {
  id: string;
  ruleId: string;
  status: 'pending' | 'running' | 'success' | 'failed' | 'cancelled';
  input: any;
  output?: any;
  error?: string;
  startedAt: string;
  completedAt?: string;
  duration?: number; // milliseconds
  retryCount: number;
  executionContext: {
    userId?: string;
    organizationId: string;
    triggeredBy: string; // event name or 'schedule' or 'webhook'
  };
}

export interface RuleEvaluationContext {
  event: string;
  data: any;
  organizationId: string;
  userId?: string;
  timestamp: string;
}

export interface WebhookPayload {
  event: string;
  data: any;
  timestamp: string;
  signature: string;
  idempotencyKey?: string;
}

export interface ScheduledJob {
  id: string;
  ruleId: string;
  cronExpression: string;
  nextRun: string;
  lastRun?: string;
  enabled: boolean;
  organizationId: string;
}

// Event types that can trigger automation rules
export const AUTOMATION_EVENTS = {
  // Task events
  TASK_CREATED: 'task.created',
  TASK_UPDATED: 'task.updated',
  TASK_COMPLETED: 'task.completed',
  TASK_OVERDUE: 'task.overdue',
  TASK_ASSIGNED: 'task.assigned',
  
  // Project events
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_COMPLETED: 'project.completed',
  
  // Document events
  DOCUMENT_CREATED: 'document.created',
  DOCUMENT_UPDATED: 'document.updated',
  DOCUMENT_APPROVED: 'document.approved',
  
  // User events
  USER_JOINED: 'user.joined',
  USER_LEFT: 'user.left',
  
  // System events
  SLA_BREACH: 'sla.breach',
  SYSTEM_ALERT: 'system.alert'
} as const;

export type AutomationEvent = typeof AUTOMATION_EVENTS[keyof typeof AUTOMATION_EVENTS];