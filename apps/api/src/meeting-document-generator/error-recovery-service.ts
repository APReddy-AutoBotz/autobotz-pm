// Error Recovery Service
// Handles errors and recovery mechanisms for the processing pipeline

import { EventEmitter } from 'events';
import { PrismaClient } from '@prisma/client';
import { db } from '../lib/db.js';
import type { ProcessingStage, ProcessingStatus } from '../../../packages/types/src/meeting-document-generator.js';

export interface ErrorContext {
  jobId: string;
  stage: ProcessingStage;
  attempt: number;
  maxAttempts: number;
  error: Error;
  timestamp: Date;
  recoveryStrategy?: RecoveryStrategy;
}

export interface RecoveryStrategy {
  type: 'RETRY' | 'SKIP' | 'FALLBACK' | 'MANUAL';
  delay?: number; // milliseconds
  fallbackAction?: string;
  requiresManualIntervention?: boolean;
  estimatedRecoveryTime?: number; // seconds
}

export interface ErrorPattern {
  pattern: RegExp;
  stage?: ProcessingStage;
  frequency: number;
  lastOccurrence: Date;
  recoveryStrategy: RecoveryStrategy;
  description: string;
}

export interface RecoveryResult {
  success: boolean;
  strategy: RecoveryStrategy;
  message: string;
  data?: any;
  nextAction?: 'CONTINUE' | 'RETRY' | 'FAIL' | 'MANUAL';
}

export class ErrorRecoveryService extends EventEmitter {
  private prisma: PrismaClient;
  private errorPatterns: Map<string, ErrorPattern> = new Map();
  private recoveryAttempts: Map<string, number> = new Map();
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();

  constructor() {
    super();
    this.prisma = db;
    this.initializeErrorPatterns();
    this.initializeCircuitBreakers();
  }

  /**
   * Initialize known error patterns and their recovery strategies
   */
  private initializeErrorPatterns(): void {
    const patterns: Array<[string, ErrorPattern]> = [
      // Network/API errors
      ['network_timeout', {
        pattern: /timeout|ETIMEDOUT|ECONNRESET/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'RETRY',
          delay: 5000,
          estimatedRecoveryTime: 30
        },
        description: 'Network timeout or connection reset'
      }],

      // AI/LLM provider errors
      ['ai_rate_limit', {
        pattern: /rate.?limit|too.?many.?requests|429/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'RETRY',
          delay: 60000, // 1 minute
          estimatedRecoveryTime: 120
        },
        description: 'AI provider rate limiting'
      }],

      ['ai_quota_exceeded', {
        pattern: /quota.?exceeded|insufficient.?credits|billing/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'FALLBACK',
          fallbackAction: 'switch_ai_provider',
          estimatedRecoveryTime: 60
        },
        description: 'AI provider quota or billing issue'
      }],

      // File processing errors
      ['file_corrupted', {
        pattern: /corrupted|invalid.?format|cannot.?parse/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'SKIP',
          estimatedRecoveryTime: 5
        },
        description: 'File is corrupted or in invalid format'
      }],

      ['file_too_large', {
        pattern: /file.?too.?large|size.?limit|payload.?too.?large/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'FALLBACK',
          fallbackAction: 'chunk_file',
          estimatedRecoveryTime: 120
        },
        description: 'File exceeds size limits'
      }],

      // Database errors
      ['database_connection', {
        pattern: /database|connection.?lost|ECONNREFUSED/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'RETRY',
          delay: 10000,
          estimatedRecoveryTime: 60
        },
        description: 'Database connection issues'
      }],

      // Memory/Resource errors
      ['out_of_memory', {
        pattern: /out.?of.?memory|heap|memory.?limit/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'FALLBACK',
          fallbackAction: 'reduce_batch_size',
          estimatedRecoveryTime: 30
        },
        description: 'Memory or resource exhaustion'
      }],

      // Generic service errors
      ['service_unavailable', {
        pattern: /service.?unavailable|503|502|500/i,
        frequency: 0,
        lastOccurrence: new Date(),
        recoveryStrategy: {
          type: 'RETRY',
          delay: 30000,
          estimatedRecoveryTime: 180
        },
        description: 'External service unavailable'
      }]
    ];

    for (const [key, pattern] of patterns) {
      this.errorPatterns.set(key, pattern);
    }
  }

  /**
   * Initialize circuit breakers for different services
   */
  private initializeCircuitBreakers(): void {
    const services = ['ai_provider', 'transcription_service', 'file_storage', 'database'];
    
    for (const service of services) {
      this.circuitBreakers.set(service, new CircuitBreaker({
        failureThreshold: 5,
        recoveryTimeout: 60000, // 1 minute
        monitoringPeriod: 300000 // 5 minutes
      }));
    }
  }

  /**
   * Handle error and determine recovery strategy
   */
  async handleError(context: ErrorContext): Promise<RecoveryResult> {
    // Log error
    await this.logError(context);

    // Update error patterns
    this.updateErrorPatterns(context.error);

    // Check circuit breakers
    const circuitBreakerResult = this.checkCircuitBreakers(context);
    if (circuitBreakerResult) {
      return circuitBreakerResult;
    }

    // Determine recovery strategy
    const strategy = this.determineRecoveryStrategy(context);
    
    // Execute recovery
    const result = await this.executeRecovery(context, strategy);

    // Emit recovery event
    this.emit('recoveryAttempted', {
      jobId: context.jobId,
      stage: context.stage,
      strategy,
      result
    });

    return result;
  }

  /**
   * Determine the best recovery strategy for an error
   */
  private determineRecoveryStrategy(context: ErrorContext): RecoveryStrategy {
    const errorMessage = context.error.message;
    
    // Check against known patterns
    for (const [key, pattern] of this.errorPatterns.entries()) {
      if (pattern.pattern.test(errorMessage)) {
        // Check if stage-specific pattern
        if (pattern.stage && pattern.stage !== context.stage) {
          continue;
        }
        
        // Update pattern frequency
        pattern.frequency++;
        pattern.lastOccurrence = new Date();
        
        return pattern.recoveryStrategy;
      }
    }

    // Default strategy based on stage and attempt count
    return this.getDefaultStrategy(context);
  }

  /**
   * Get default recovery strategy
   */
  private getDefaultStrategy(context: ErrorContext): RecoveryStrategy {
    // If we've tried too many times, require manual intervention
    if (context.attempt >= context.maxAttempts) {
      return {
        type: 'MANUAL',
        requiresManualIntervention: true,
        estimatedRecoveryTime: 0
      };
    }

    // Stage-specific default strategies
    switch (context.stage) {
      case 'INGEST':
        return {
          type: 'RETRY',
          delay: 5000,
          estimatedRecoveryTime: 30
        };
      
      case 'SEGMENT':
      case 'EXTRACT':
        return {
          type: 'RETRY',
          delay: 10000,
          estimatedRecoveryTime: 60
        };
      
      case 'DRAFT':
      case 'POLISH':
        return {
          type: 'FALLBACK',
          fallbackAction: 'use_simpler_model',
          estimatedRecoveryTime: 120
        };
      
      case 'RENDER':
        return {
          type: 'RETRY',
          delay: 5000,
          estimatedRecoveryTime: 30
        };
      
      default:
        return {
          type: 'RETRY',
          delay: 10000,
          estimatedRecoveryTime: 60
        };
    }
  }

  /**
   * Execute recovery strategy
   */
  private async executeRecovery(context: ErrorContext, strategy: RecoveryStrategy): Promise<RecoveryResult> {
    const recoveryKey = `${context.jobId}_${context.stage}`;
    
    try {
      switch (strategy.type) {
        case 'RETRY':
          return await this.executeRetry(context, strategy);
        
        case 'SKIP':
          return await this.executeSkip(context, strategy);
        
        case 'FALLBACK':
          return await this.executeFallback(context, strategy);
        
        case 'MANUAL':
          return await this.executeManualIntervention(context, strategy);
        
        default:
          throw new Error(`Unknown recovery strategy: ${strategy.type}`);
      }
    } catch (recoveryError: any) {
      return {
        success: false,
        strategy,
        message: `Recovery failed: ${recoveryError.message}`,
        nextAction: 'FAIL'
      };
    }
  }

  /**
   * Execute retry strategy
   */
  private async executeRetry(context: ErrorContext, strategy: RecoveryStrategy): Promise<RecoveryResult> {
    if (strategy.delay && strategy.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, strategy.delay));
    }

    return {
      success: true,
      strategy,
      message: `Retrying ${context.stage} stage (attempt ${context.attempt + 1}/${context.maxAttempts})`,
      nextAction: 'RETRY'
    };
  }

  /**
   * Execute skip strategy
   */
  private async executeSkip(context: ErrorContext, strategy: RecoveryStrategy): Promise<RecoveryResult> {
    // Log the skip decision
    console.warn(`Skipping failed operation in stage ${context.stage} for job ${context.jobId}`);

    return {
      success: true,
      strategy,
      message: `Skipped failed operation in ${context.stage} stage`,
      data: { skipped: true, reason: context.error.message },
      nextAction: 'CONTINUE'
    };
  }

  /**
   * Execute fallback strategy
   */
  private async executeFallback(context: ErrorContext, strategy: RecoveryStrategy): Promise<RecoveryResult> {
    let fallbackData: any = {};
    let message = '';

    switch (strategy.fallbackAction) {
      case 'switch_ai_provider':
        fallbackData = await this.switchAIProvider(context);
        message = 'Switched to alternative AI provider';
        break;
      
      case 'chunk_file':
        fallbackData = await this.chunkLargeFile(context);
        message = 'Split large file into smaller chunks';
        break;
      
      case 'reduce_batch_size':
        fallbackData = await this.reduceBatchSize(context);
        message = 'Reduced processing batch size';
        break;
      
      case 'use_simpler_model':
        fallbackData = await this.useSimpler Model(context);
        message = 'Switched to simpler AI model';
        break;
      
      default:
        throw new Error(`Unknown fallback action: ${strategy.fallbackAction}`);
    }

    return {
      success: true,
      strategy,
      message,
      data: fallbackData,
      nextAction: 'CONTINUE'
    };
  }

  /**
   * Execute manual intervention strategy
   */
  private async executeManualIntervention(context: ErrorContext, strategy: RecoveryStrategy): Promise<RecoveryResult> {
    // Create manual intervention record
    await this.createManualInterventionRecord(context);

    return {
      success: false,
      strategy,
      message: 'Manual intervention required - job paused for review',
      nextAction: 'MANUAL'
    };
  }

  /**
   * Check circuit breakers
   */
  private checkCircuitBreakers(context: ErrorContext): RecoveryResult | null {
    // Determine which service might be affected
    const service = this.getServiceFromError(context);
    if (!service) return null;

    const circuitBreaker = this.circuitBreakers.get(service);
    if (!circuitBreaker) return null;

    // Record failure
    circuitBreaker.recordFailure();

    // Check if circuit is open
    if (circuitBreaker.isOpen()) {
      return {
        success: false,
        strategy: {
          type: 'MANUAL',
          requiresManualIntervention: true,
          estimatedRecoveryTime: circuitBreaker.getRecoveryTime()
        },
        message: `Circuit breaker open for ${service} - service temporarily unavailable`,
        nextAction: 'FAIL'
      };
    }

    return null;
  }

  /**
   * Get service name from error context
   */
  private getServiceFromError(context: ErrorContext): string | null {
    const errorMessage = context.error.message.toLowerCase();
    
    if (errorMessage.includes('ai') || errorMessage.includes('llm') || errorMessage.includes('openai') || errorMessage.includes('gemini')) {
      return 'ai_provider';
    }
    
    if (errorMessage.includes('transcription') || errorMessage.includes('speech')) {
      return 'transcription_service';
    }
    
    if (errorMessage.includes('storage') || errorMessage.includes('s3') || errorMessage.includes('blob')) {
      return 'file_storage';
    }
    
    if (errorMessage.includes('database') || errorMessage.includes('prisma') || errorMessage.includes('sql')) {
      return 'database';
    }
    
    return null;
  }

  /**
   * Update error patterns based on new error
   */
  private updateErrorPatterns(error: Error): void {
    const errorMessage = error.message;
    
    for (const [key, pattern] of this.errorPatterns.entries()) {
      if (pattern.pattern.test(errorMessage)) {
        pattern.frequency++;
        pattern.lastOccurrence = new Date();
      }
    }
  }

  /**
   * Log error to database
   */
  private async logError(context: ErrorContext): Promise<void> {
    try {
      await this.prisma.processingError.create({
        data: {
          jobId: context.jobId,
          stage: context.stage,
          attempt: context.attempt,
          errorMessage: context.error.message,
          errorStack: context.error.stack || '',
          timestamp: context.timestamp,
          recoveryStrategy: context.recoveryStrategy ? JSON.stringify(context.recoveryStrategy) : null
        }
      });
    } catch (dbError) {
      console.error('Failed to log error to database:', dbError);
    }
  }

  /**
   * Create manual intervention record
   */
  private async createManualInterventionRecord(context: ErrorContext): Promise<void> {
    try {
      await this.prisma.manualIntervention.create({
        data: {
          jobId: context.jobId,
          stage: context.stage,
          errorMessage: context.error.message,
          status: 'PENDING',
          createdAt: new Date(),
          priority: this.calculateInterventionPriority(context)
        }
      });

      // Emit event for notification system
      this.emit('manualInterventionRequired', {
        jobId: context.jobId,
        stage: context.stage,
        error: context.error.message,
        priority: this.calculateInterventionPriority(context)
      });
    } catch (dbError) {
      console.error('Failed to create manual intervention record:', dbError);
    }
  }

  /**
   * Calculate intervention priority
   */
  private calculateInterventionPriority(context: ErrorContext): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
    // High priority for final stages
    if (context.stage === 'RENDER' || context.stage === 'POLISH') {
      return 'HIGH';
    }
    
    // Critical if many attempts failed
    if (context.attempt >= context.maxAttempts - 1) {
      return 'CRITICAL';
    }
    
    // Medium for processing stages
    if (context.stage === 'EXTRACT' || context.stage === 'DRAFT') {
      return 'MEDIUM';
    }
    
    return 'LOW';
  }

  /**
   * Fallback implementations
   */
  private async switchAIProvider(context: ErrorContext): Promise<any> {
    // Implementation would switch to backup AI provider
    return { newProvider: 'backup_provider', switched: true };
  }

  private async chunkLargeFile(context: ErrorContext): Promise<any> {
    // Implementation would split large files
    return { chunked: true, chunkCount: 3 };
  }

  private async reduceBatchSize(context: ErrorContext): Promise<any> {
    // Implementation would reduce processing batch size
    return { newBatchSize: 1, reduced: true };
  }

  private async useSimplerModel(context: ErrorContext): Promise<any> {
    // Implementation would switch to simpler AI model
    return { newModel: 'simple_model', switched: true };
  }

  /**
   * Get error statistics
   */
  getErrorStatistics(): {
    totalErrors: number;
    errorsByStage: Record<ProcessingStage, number>;
    errorsByPattern: Record<string, number>;
    recoverySuccessRate: number;
  } {
    const errorsByStage: Record<ProcessingStage, number> = {} as any;
    const errorsByPattern: Record<string, number> = {};
    let totalErrors = 0;

    for (const [key, pattern] of this.errorPatterns.entries()) {
      errorsByPattern[key] = pattern.frequency;
      totalErrors += pattern.frequency;
    }

    // Recovery success rate would be calculated from historical data
    const recoverySuccessRate = 0.85; // Placeholder

    return {
      totalErrors,
      errorsByStage,
      errorsByPattern,
      recoverySuccessRate
    };
  }
}

/**
 * Circuit Breaker implementation
 */
class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  constructor(
    private config: {
      failureThreshold: number;
      recoveryTimeout: number;
      monitoringPeriod: number;
    }
  ) {}

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  recordSuccess(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  isOpen(): boolean {
    if (this.state === 'OPEN') {
      // Check if recovery timeout has passed
      if (Date.now() - this.lastFailureTime > this.config.recoveryTimeout) {
        this.state = 'HALF_OPEN';
        return false;
      }
      return true;
    }
    return false;
  }

  getRecoveryTime(): number {
    if (this.state === 'OPEN') {
      const elapsed = Date.now() - this.lastFailureTime;
      return Math.max(0, Math.round((this.config.recoveryTimeout - elapsed) / 1000));
    }
    return 0;
  }
}

// Export singleton instance
export const errorRecoveryService = new ErrorRecoveryService();