import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
  isAIServiceAvailable,
  recordAIServiceFailure,
  recordAIServiceSuccess,
  getAIServiceStatus,
  createAIGracefulDegradationMiddleware,
  withAIGracefulDegradation,
  AIFallbacks,
  performAIHealthCheck
} from '../ai-graceful-degradation';
import { EnhancedAIServiceError } from '../enhanced-error';

// Mock FLAGS
vi.mock('../../config/flags', () => ({
  FLAGS: {
    ENABLE_AI: true
  }
}));

describe('AI Graceful Degradation', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = {
      path: '/ai/documents/generate',
      headers: { 'x-request-id': 'test-request-id' },
      body: { provider: 'openai' }
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis()
    };

    next = vi.fn();

    // Reset service status
    recordAIServiceSuccess('openai');
    recordAIServiceSuccess('default');
  });

  describe('Service Availability Tracking', () => {
    it('should initially report service as available', () => {
      expect(isAIServiceAvailable('openai')).toBe(true);
    });

    it('should track service failures', () => {
      recordAIServiceFailure('openai', 'Rate limit exceeded');
      
      const status = getAIServiceStatus('openai');
      expect(status.errorCount).toBe(1);
      expect(status.lastError).toBe('Rate limit exceeded');
      expect(status.available).toBe(true); // Still available until threshold
    });

    it('should open circuit breaker after threshold failures', () => {
      // Record failures up to threshold
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', `Error ${i + 1}`);
      }

      expect(isAIServiceAvailable('openai')).toBe(false);
      
      const status = getAIServiceStatus('openai');
      expect(status.available).toBe(false);
      expect(status.errorCount).toBe(5);
    });

    it('should reset circuit breaker after timeout', () => {
      // Open circuit breaker
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', `Error ${i + 1}`);
      }
      expect(isAIServiceAvailable('openai')).toBe(false);

      // Mock time passage
      vi.useFakeTimers();
      vi.advanceTimersByTime(61000); // 61 seconds

      expect(isAIServiceAvailable('openai')).toBe(true);
      
      vi.useRealTimers();
    });

    it('should record service success and reset error count', () => {
      recordAIServiceFailure('openai', 'Error 1');
      recordAIServiceFailure('openai', 'Error 2');
      
      expect(getAIServiceStatus('openai').errorCount).toBe(2);

      recordAIServiceSuccess('openai');
      
      const status = getAIServiceStatus('openai');
      expect(status.available).toBe(true);
      expect(status.errorCount).toBe(0);
      expect(status.lastError).toBeUndefined();
    });
  });

  describe('Middleware', () => {
    let middleware: ReturnType<typeof createAIGracefulDegradationMiddleware>;

    beforeEach(() => {
      middleware = createAIGracefulDegradationMiddleware();
    });

    it('should pass through non-AI endpoints', () => {
      req.path = '/projects';
      
      middleware(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 501 when AI is globally disabled', () => {
      vi.doMock('../config/flags', () => ({
        FLAGS: {
          ENABLE_AI: false
        }
      }));

      middleware(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(501);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'AI_DISABLED',
          message: 'AI features are currently disabled. Please use manual workflows instead.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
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
    });

    it('should return 503 when AI service is unavailable', () => {
      // Make service unavailable
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', 'Service error');
      }

      middleware(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'AI_SERVICE_UNAVAILABLE',
          message: 'AI service is temporarily unavailable. You can continue with manual workflows.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          retryable: true,
          retryAfter: 60,
          details: {
            provider: 'openai',
            errorCount: 5,
            lastError: 'Service error',
            nextRetryAt: expect.any(String)
          },
          supportActions: [
            'Try again in 1 minutes',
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
    });

    it('should add AI service monitor to request when service is available', () => {
      middleware(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith();
      expect((req as any).aiServiceMonitor).toBeDefined();
      expect((req as any).aiServiceMonitor.provider).toBe('openai');
      expect(typeof (req as any).aiServiceMonitor.recordSuccess).toBe('function');
      expect(typeof (req as any).aiServiceMonitor.recordFailure).toBe('function');
    });
  });

  describe('withAIGracefulDegradation', () => {
    it('should execute AI call successfully and record success', async () => {
      const aiCall = vi.fn().mockResolvedValue({ result: 'success' });
      
      const result = await withAIGracefulDegradation('openai', aiCall);
      
      expect(result).toEqual({ result: 'success' });
      expect(aiCall).toHaveBeenCalledTimes(1);
      expect(getAIServiceStatus('openai').errorCount).toBe(0);
    });

    it('should record failure and throw enhanced error', async () => {
      const aiCall = vi.fn().mockRejectedValue(new Error('AI service error'));
      
      try {
        await withAIGracefulDegradation('openai', aiCall);
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeInstanceOf(EnhancedAIServiceError);
        expect((error as EnhancedAIServiceError).provider).toBe('openai');
        expect((error as EnhancedAIServiceError).fallbackAvailable).toBe(false);
      }

      expect(getAIServiceStatus('openai').errorCount).toBe(1);
      expect(getAIServiceStatus('openai').lastError).toBe('AI service error');
    });

    it('should use fallback when AI call fails', async () => {
      const aiCall = vi.fn().mockRejectedValue(new Error('AI service error'));
      const fallback = vi.fn().mockResolvedValue({ result: 'fallback' });
      
      const result = await withAIGracefulDegradation('openai', aiCall, fallback);
      
      expect(result).toEqual({ result: 'fallback' });
      expect(aiCall).toHaveBeenCalledTimes(1);
      expect(fallback).toHaveBeenCalledTimes(1);
    });

    it('should use fallback when service is unavailable', async () => {
      // Make service unavailable
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', 'Service error');
      }

      const aiCall = vi.fn();
      const fallback = vi.fn().mockResolvedValue({ result: 'fallback' });
      
      const result = await withAIGracefulDegradation('openai', aiCall, fallback);
      
      expect(result).toEqual({ result: 'fallback' });
      expect(aiCall).not.toHaveBeenCalled();
      expect(fallback).toHaveBeenCalledTimes(1);
    });

    it('should throw enhanced error when service unavailable and no fallback', async () => {
      // Make service unavailable
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', 'Service error');
      }

      const aiCall = vi.fn();
      
      try {
        await withAIGracefulDegradation('openai', aiCall);
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeInstanceOf(EnhancedAIServiceError);
        expect((error as EnhancedAIServiceError).message).toBe('AI service is temporarily unavailable');
        expect((error as EnhancedAIServiceError).provider).toBe('openai');
        expect((error as EnhancedAIServiceError).fallbackAvailable).toBe(false);
      }

      expect(aiCall).not.toHaveBeenCalled();
    });
  });

  describe('AI Fallbacks', () => {
    it('should generate BRD fallback document', () => {
      const brd = AIFallbacks.documentGeneration.BRD('Test Project BRD');
      
      expect(brd.type).toBe('BRD');
      expect(brd.title).toBe('Test Project BRD');
      expect(brd.sections).toHaveLength(4);
      expect(brd.sections[0].title).toBe('Introduction');
      expect(brd.meta.generatedBy).toBe('fallback');
      expect(brd.meta.note).toContain('AI generation was unavailable');
    });

    it('should generate PDD fallback document', () => {
      const pdd = AIFallbacks.documentGeneration.PDD('Test Process');
      
      expect(pdd.type).toBe('PDD');
      expect(pdd.title).toBe('Test Process');
      expect(pdd.sections).toHaveLength(4);
      expect(pdd.sections[1].title).toBe('Process Steps');
      expect(pdd.meta.generatedBy).toBe('fallback');
    });

    it('should generate PRD fallback document', () => {
      const prd = AIFallbacks.documentGeneration.PRD('Test Product');
      
      expect(prd.type).toBe('PRD');
      expect(prd.title).toBe('Test Product');
      expect(prd.sections).toHaveLength(4);
      expect(prd.sections[2].title).toBe('User Stories');
      expect(prd.meta.generatedBy).toBe('fallback');
    });

    it('should generate fallback flow', () => {
      const flow = AIFallbacks.flowGeneration('User Registration');
      
      expect(flow.asIs.nodes).toHaveLength(4);
      expect(flow.toBe.nodes).toHaveLength(4);
      expect(flow.asIs.metadata.title).toBe('User Registration - Current State');
      expect(flow.toBe.metadata.title).toBe('User Registration - Future State');
      expect(flow.toBe.metadata.improvements).toContain('Automation opportunities');
      expect(flow.meta.generatedBy).toBe('fallback');
    });
  });

  describe('Health Check', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should reset circuit breakers after timeout', async () => {
      // Make service unavailable
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', 'Service error');
      }
      expect(isAIServiceAvailable('openai')).toBe(false);

      // Advance time past reset timeout
      vi.advanceTimersByTime(61000); // 61 seconds

      await performAIHealthCheck();

      expect(isAIServiceAvailable('openai')).toBe(true);
      expect(getAIServiceStatus('openai').errorCount).toBe(0);
    });

    it('should not reset circuit breakers before timeout', async () => {
      // Make service unavailable
      for (let i = 0; i < 5; i++) {
        recordAIServiceFailure('openai', 'Service error');
      }
      expect(isAIServiceAvailable('openai')).toBe(false);

      // Advance time but not past reset timeout
      vi.advanceTimersByTime(30000); // 30 seconds

      await performAIHealthCheck();

      expect(isAIServiceAvailable('openai')).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined provider gracefully', () => {
      expect(isAIServiceAvailable()).toBe(true);
      
      recordAIServiceFailure(undefined as any, 'Error');
      expect(getAIServiceStatus('default').errorCount).toBe(1);
    });

    it('should handle empty error message', () => {
      recordAIServiceFailure('openai', '');
      
      const status = getAIServiceStatus('openai');
      expect(status.lastError).toBe('');
      expect(status.errorCount).toBe(1);
    });

    it('should handle multiple providers independently', () => {
      recordAIServiceFailure('openai', 'OpenAI error');
      recordAIServiceFailure('azure', 'Azure error');
      
      expect(getAIServiceStatus('openai').errorCount).toBe(1);
      expect(getAIServiceStatus('azure').errorCount).toBe(1);
      expect(getAIServiceStatus('openai').lastError).toBe('OpenAI error');
      expect(getAIServiceStatus('azure').lastError).toBe('Azure error');
    });
  });
});