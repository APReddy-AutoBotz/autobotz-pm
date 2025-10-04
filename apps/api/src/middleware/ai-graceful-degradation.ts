import type { Request, Response, NextFunction } from 'express';
import { FLAGS } from '../config/flags';
import { EnhancedAIServiceError } from './enhanced-error';

export interface AIServiceStatus {
  available: boolean;
  provider?: string;
  lastCheck: number;
  errorCount: number;
  lastError?: string;
}

// Track AI service status
const aiServiceStatus: Map<string, AIServiceStatus> = new Map();

// Circuit breaker configuration
const CIRCUIT_BREAKER_CONFIG = {
  failureThreshold: 5, // Number of failures before opening circuit
  resetTimeout: 60000, // 1 minute before trying again
  healthCheckInterval: 30000 // 30 seconds between health checks
};

/**
 * Check if AI service is available
 */
export function isAIServiceAvailable(provider: string = 'default'): boolean {
  if (!FLAGS.ENABLE_AI) {
    return false;
  }

  const status = aiServiceStatus.get(provider);
  if (!status) {
    return true; // Assume available if not checked yet
  }

  // If circuit is open, check if reset timeout has passed
  if (!status.available) {
    const timeSinceLastCheck = Date.now() - status.lastCheck;
    if (timeSinceLastCheck > CIRCUIT_BREAKER_CONFIG.resetTimeout) {
      // Reset circuit breaker
      status.available = true;
      status.errorCount = 0;
      status.lastCheck = Date.now();
      return true;
    }
    return false;
  }

  return true;
}

/**
 * Record AI service failure
 */
export function recordAIServiceFailure(provider: string = 'default', error: string): void {
  const status = aiServiceStatus.get(provider) || {
    available: true,
    provider,
    lastCheck: Date.now(),
    errorCount: 0
  };

  status.errorCount++;
  status.lastError = error;
  status.lastCheck = Date.now();

  // Open circuit breaker if threshold reached
  if (status.errorCount >= CIRCUIT_BREAKER_CONFIG.failureThreshold) {
    status.available = false;
    console.warn(`AI service circuit breaker opened for provider: ${provider}. Error count: ${status.errorCount}`);
  }

  aiServiceStatus.set(provider, status);
}

/**
 * Record AI service success
 */
export function recordAIServiceSuccess(provider: string = 'default'): void {
  const status = aiServiceStatus.get(provider) || {
    available: true,
    provider,
    lastCheck: Date.now(),
    errorCount: 0
  };

  status.available = true;
  status.errorCount = 0;
  status.lastCheck = Date.now();
  status.lastError = undefined;

  aiServiceStatus.set(provider, status);
}

/**
 * Get AI service status
 */
export function getAIServiceStatus(provider: string = 'default'): AIServiceStatus {
  return aiServiceStatus.get(provider) || {
    available: true,
    provider,
    lastCheck: Date.now(),
    errorCount: 0
  };
}

/**
 * Middleware for graceful AI service degradation
 */
export function createAIGracefulDegradationMiddleware() {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Check if this is an AI-related endpoint
    const isAIEndpoint = req.path.includes('/ai/') || 
                        req.path.includes('/documents/generate') ||
                        req.path.includes('/flows/generate');

    if (!isAIEndpoint) {
      return next();
    }

    // If AI is disabled globally, return 501
    if (!FLAGS.ENABLE_AI) {
      res.status(501).json({
        error: {
          code: 'AI_DISABLED',
          message: 'AI features are currently disabled. Please use manual workflows instead.',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string || 'unknown',
          supportActions: [
            'Use manual document creation',
            'Create flows manually',
            'Contact administrator to enable AI features'
          ],
          fallbackOptions: {
            manualDocumentCreation: '/documents/create',
            manualFlowCreation: '/flows/create',
            templates: '/templates'
          }
        }
      });
      return;
    }

    // Check AI service availability
    const provider = req.body?.provider || 'default';
    if (!isAIServiceAvailable(provider)) {
      const status = getAIServiceStatus(provider);
      
      res.status(503).json({
        error: {
          code: 'AI_SERVICE_UNAVAILABLE',
          message: 'AI service is temporarily unavailable. You can continue with manual workflows.',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string || 'unknown',
          retryable: true,
          retryAfter: Math.ceil(CIRCUIT_BREAKER_CONFIG.resetTimeout / 1000),
          details: {
            provider,
            errorCount: status.errorCount,
            lastError: status.lastError,
            nextRetryAt: new Date(status.lastCheck + CIRCUIT_BREAKER_CONFIG.resetTimeout).toISOString()
          },
          supportActions: [
            `Try again in ${Math.ceil(CIRCUIT_BREAKER_CONFIG.resetTimeout / 60000)} minutes`,
            'Use manual workflows instead',
            'Check AI service configuration'
          ],
          fallbackOptions: {
            manualDocumentCreation: '/documents/create',
            manualFlowCreation: '/flows/create',
            templates: '/templates'
          }
        }
      });
      return;
    }

    // Add AI service monitoring to request
    (req as any).aiServiceMonitor = {
      provider,
      recordSuccess: () => recordAIServiceSuccess(provider),
      recordFailure: (error: string) => recordAIServiceFailure(provider, error)
    };

    next();
  };
}

/**
 * Wrapper for AI service calls with graceful degradation
 */
export async function withAIGracefulDegradation<T>(
  provider: string,
  aiCall: () => Promise<T>,
  fallback?: () => Promise<T>
): Promise<T> {
  if (!isAIServiceAvailable(provider)) {
    if (fallback) {
      console.log(`AI service unavailable for ${provider}, using fallback`);
      return await fallback();
    }
    throw new EnhancedAIServiceError(
      'AI service is temporarily unavailable',
      provider,
      0,
      !!fallback
    );
  }

  try {
    const result = await aiCall();
    recordAIServiceSuccess(provider);
    return result;
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown AI service error';
    recordAIServiceFailure(provider, errorMessage);

    // If fallback is available, use it
    if (fallback) {
      console.log(`AI service failed for ${provider}, using fallback:`, errorMessage);
      return await fallback();
    }

    // Enhance error with graceful degradation information
    throw new EnhancedAIServiceError(
      errorMessage,
      provider,
      error.tokenUsage || 0,
      !!fallback
    );
  }
}

/**
 * Generate fallback responses for common AI operations
 */
export const AIFallbacks = {
  documentGeneration: {
    BRD: (title: string) => ({
      type: 'BRD',
      title: title || 'Business Requirements Document',
      sections: [
        {
          id: 'introduction',
          title: 'Introduction',
          body: 'This document outlines the business requirements for the project. Please fill in the specific details based on your project needs.'
        },
        {
          id: 'objectives',
          title: 'Business Objectives',
          body: 'Define the key business objectives and goals that this project aims to achieve.'
        },
        {
          id: 'requirements',
          title: 'Functional Requirements',
          body: 'List the specific functional requirements that the system must fulfill.'
        },
        {
          id: 'constraints',
          title: 'Constraints and Assumptions',
          body: 'Document any constraints, limitations, or assumptions that may impact the project.'
        }
      ],
      meta: {
        generatedBy: 'fallback',
        timestamp: new Date().toISOString(),
        note: 'This is a template document. AI generation was unavailable.'
      }
    }),

    PDD: (title: string) => ({
      type: 'PDD',
      title: title || 'Process Definition Document',
      sections: [
        {
          id: 'overview',
          title: 'Process Overview',
          body: 'Provide a high-level description of the process being defined.'
        },
        {
          id: 'steps',
          title: 'Process Steps',
          body: 'Detail each step in the process, including inputs, outputs, and decision points.'
        },
        {
          id: 'roles',
          title: 'Roles and Responsibilities',
          body: 'Define who is responsible for each step in the process.'
        },
        {
          id: 'metrics',
          title: 'Success Metrics',
          body: 'Identify how the success of this process will be measured.'
        }
      ],
      meta: {
        generatedBy: 'fallback',
        timestamp: new Date().toISOString(),
        note: 'This is a template document. AI generation was unavailable.'
      }
    }),

    PRD: (title: string) => ({
      type: 'PRD',
      title: title || 'Product Requirements Document',
      sections: [
        {
          id: 'overview',
          title: 'Product Overview',
          body: 'Describe the product vision, goals, and target audience.'
        },
        {
          id: 'features',
          title: 'Feature Requirements',
          body: 'List and describe the key features and functionality.'
        },
        {
          id: 'user-stories',
          title: 'User Stories',
          body: 'Define user stories and acceptance criteria.'
        },
        {
          id: 'technical',
          title: 'Technical Requirements',
          body: 'Outline technical constraints and requirements.'
        }
      ],
      meta: {
        generatedBy: 'fallback',
        timestamp: new Date().toISOString(),
        note: 'This is a template document. AI generation was unavailable.'
      }
    })
  },

  flowGeneration: (name: string) => ({
    asIs: {
      nodes: [
        { id: 'start', label: 'Process Start', kind: 'start', position: { x: 100, y: 100 } },
        { id: 'step1', label: 'Manual Step 1', kind: 'process', position: { x: 300, y: 100 } },
        { id: 'step2', label: 'Manual Step 2', kind: 'process', position: { x: 500, y: 100 } },
        { id: 'end', label: 'Process End', kind: 'end', position: { x: 700, y: 100 } }
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'step1', label: 'Begin' },
        { id: 'e2', from: 'step1', to: 'step2', label: 'Continue' },
        { id: 'e3', from: 'step2', to: 'end', label: 'Complete' }
      ],
      metadata: {
        title: `${name} - Current State`,
        description: 'Template flow - AI generation was unavailable'
      }
    },
    toBe: {
      nodes: [
        { id: 'start', label: 'Process Start', kind: 'start', position: { x: 100, y: 100 } },
        { id: 'automated', label: 'Automated Step', kind: 'process', position: { x: 300, y: 100 } },
        { id: 'review', label: 'Review & Approve', kind: 'decision', position: { x: 500, y: 100 } },
        { id: 'end', label: 'Process End', kind: 'end', position: { x: 700, y: 100 } }
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'automated', label: 'Begin' },
        { id: 'e2', from: 'automated', to: 'review', label: 'Submit' },
        { id: 'e3', from: 'review', to: 'end', label: 'Approved' }
      ],
      metadata: {
        title: `${name} - Future State`,
        description: 'Template improved flow - AI generation was unavailable',
        improvements: ['Automation opportunities', 'Reduced manual steps', 'Improved efficiency']
      }
    },
    meta: {
      generatedBy: 'fallback',
      timestamp: new Date().toISOString(),
      note: 'This is a template flow. AI generation was unavailable.'
    }
  })
};

/**
 * Health check for AI services
 */
export async function performAIHealthCheck(): Promise<void> {
  if (!FLAGS.ENABLE_AI) {
    return;
  }

  // This would typically ping the AI service endpoints
  // For now, we'll just reset any circuits that have been open for too long
  const now = Date.now();
  
  for (const [provider, status] of aiServiceStatus.entries()) {
    if (!status.available) {
      const timeSinceLastCheck = now - status.lastCheck;
      if (timeSinceLastCheck > CIRCUIT_BREAKER_CONFIG.resetTimeout) {
        console.log(`Resetting circuit breaker for AI provider: ${provider}`);
        status.available = true;
        status.errorCount = 0;
        status.lastCheck = now;
      }
    }
  }
}

// Start health check interval
if (FLAGS.ENABLE_AI) {
  setInterval(performAIHealthCheck, CIRCUIT_BREAKER_CONFIG.healthCheckInterval);
}