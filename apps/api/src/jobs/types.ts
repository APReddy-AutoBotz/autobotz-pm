// Background job types and interfaces
export interface JobQueue {
  add<T>(name: string, data: T, options?: JobOptions): Promise<Job<T>>;
  process<T>(name: string, processor: JobProcessor<T>): void;
  getJob(id: string): Promise<Job | null>;
  getJobs(types: string[], start?: number, end?: number): Promise<Job[]>;
  close(): Promise<void>;
}

export interface Job<T = any> {
  id: string;
  name: string;
  data: T;
  opts: JobOptions;
  progress: number;
  returnvalue: any;
  failedReason: string;
  stacktrace: string[];
  attemptsMade: number;
  delay: number;
  timestamp: number;
  processedOn: number;
  finishedOn: number;
  retry(): Promise<void>;
  remove(): Promise<void>;
  updateProgress(progress: number): Promise<void>;
}

export interface JobOptions {
  delay?: number;
  attempts?: number;
  backoff?: {
    type: 'fixed' | 'exponential';
    delay: number;
  };
  removeOnComplete?: number;
  removeOnFail?: number;
  priority?: number;
  jobId?: string;
  repeat?: {
    cron?: string;
    every?: number;
    limit?: number;
  };
}

export interface JobProcessor<T> {
  (job: Job<T>): Promise<any>;
}

// Specific job data types
export interface DocumentGenerationJob {
  type: 'BRD' | 'PDD' | 'PRD';
  notes: string;
  templateId?: string;
  userId: string;
  organizationId: string;
  projectId?: string;
  requestId: string; // For idempotency
}

export interface FlowGenerationJob {
  source: 'notes' | 'project';
  input: string;
  userId: string;
  organizationId: string;
  projectId?: string;
  requestId: string; // For idempotency
}

export interface ExportJob {
  format: 'pdf' | 'docx' | 'csv' | 'json';
  resourceType: 'document' | 'project' | 'tasks';
  resourceId: string;
  userId: string;
  organizationId: string;
  requestId: string; // For idempotency
}

export interface ImportJob {
  format: 'csv' | 'json';
  sourceType: 'jira' | 'trello' | 'csv';
  fileData: string; // Base64 encoded file data
  mapping?: Record<string, string>;
  userId: string;
  organizationId: string;
  projectId?: string;
  requestId: string; // For idempotency
}

export interface AIProcessingJob {
  operation: 'document_generation' | 'flow_generation' | 'task_extraction';
  input: any;
  config: {
    provider: string;
    model: string;
    temperature?: number;
    maxTokens?: number;
  };
  userId: string;
  organizationId: string;
  requestId: string; // For idempotency
}

// Job status and result types
export type JobStatus = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';

export interface JobResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: {
    duration: number;
    tokensUsed?: number;
    cost?: number;
  };
}

// Health check and monitoring types
export interface QueueHealth {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  isHealthy: boolean;
  lastProcessed?: Date;
}

export interface JobMetrics {
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  averageProcessingTime: number;
  throughput: number; // jobs per minute
  errorRate: number;
}