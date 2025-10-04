import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import {
  createEnhancedErrorHandler,
  EnhancedAuthenticationError,
  EnhancedAuthorizationError,
  EnhancedNotFoundError,
  EnhancedConflictError,
  EnhancedAIServiceError,
  EnhancedFileUploadError
} from '../enhanced-error';

// Mock logging middleware
vi.mock('../logging', () => ({
  logSecurityEvent: vi.fn()
}));

describe('Enhanced Error Handler', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;
  let errorHandler: ReturnType<typeof createEnhancedErrorHandler>;

  beforeEach(() => {
    req = {
      headers: { 'x-request-id': 'test-request-id' },
      originalUrl: '/test',
      method: 'GET',
      user: { id: 'user-123', orgId: 'org-456' }
    } as any;

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      headersSent: false
    };

    next = vi.fn();
    errorHandler = createEnhancedErrorHandler();

    // Mock console.error to avoid noise in tests
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe('Zod Validation Errors', () => {
    it('should handle ZodError with detailed field information', () => {
      const zodError = new ZodError([
        {
          code: 'invalid_type',
          expected: 'string',
          received: 'number',
          path: ['name'],
          message: 'Expected string, received number'
        },
        {
          code: 'too_small',
          minimum: 1,
          type: 'string',
          inclusive: true,
          path: ['email'],
          message: 'String must contain at least 1 character(s)'
        }
      ]);

      errorHandler(zodError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The information you provided is invalid. Please check the highlighted fields.',
          details: {
            fields: [
              {
                field: 'name',
                message: 'Expected string, received number',
                code: 'invalid_type',
                received: 'number'
              },
              {
                field: 'email',
                message: 'String must contain at least 1 character(s)',
                code: 'too_small',
                received: undefined
              }
            ]
          },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          supportActions: ['Check the form for validation errors', 'Ensure all required fields are filled']
        }
      });
    });
  });

  describe('Prisma Database Errors', () => {
    it('should handle unique constraint violation (P2002)', () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: '4.0.0',
          meta: { target: ['email'] }
        }
      );

      errorHandler(prismaError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'DUPLICATE_ENTRY',
          message: 'This information already exists in our system.',
          details: { field: ['email'] },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          supportActions: ['Try using different information', 'Check if the record already exists']
        }
      });
    });

    it('should handle record not found (P2025)', () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Record not found',
        {
          code: 'P2025',
          clientVersion: '4.0.0'
        }
      );

      errorHandler(prismaError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'NOT_FOUND',
          message: 'The item you\'re looking for doesn\'t exist or has been removed.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: false,
          supportActions: ['Check the URL or ID', 'Refresh the page', 'Contact support if you believe this is an error']
        }
      });
    });

    it('should handle database initialization error', () => {
      const prismaError = new Prisma.PrismaClientInitializationError(
        'Database connection failed',
        '4.0.0'
      );

      errorHandler(prismaError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Our database is temporarily unavailable. Please try again shortly.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 120,
          supportActions: ['Try again in a few minutes', 'Check our status page for updates']
        }
      });
    });
  });

  describe('Network and External Service Errors', () => {
    it('should handle connection refused error', () => {
      const networkError = new Error('Connection refused') as any;
      networkError.code = 'ECONNREFUSED';
      networkError.hostname = 'api.example.com';

      errorHandler(networkError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'An external service is temporarily unavailable.',
          details: { service: 'api.example.com' },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 30,
          supportActions: ['Try again in a moment', 'Check your internet connection']
        }
      });
    });

    it('should handle timeout error', () => {
      const timeoutError = new Error('Request timeout') as any;
      timeoutError.code = 'ETIMEDOUT';

      errorHandler(timeoutError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'An external service is temporarily unavailable.',
          details: { service: 'unknown' },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 30,
          supportActions: ['Try again in a moment', 'Check your internet connection']
        }
      });
    });
  });

  describe('AI Service Errors', () => {
    it('should handle AI service error with fallback available', () => {
      const aiError = new EnhancedAIServiceError(
        'OpenAI API rate limit exceeded',
        'openai',
        1500,
        true
      );

      errorHandler(aiError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'AI_SERVICE_UNAVAILABLE',
          message: 'AI features are temporarily unavailable. You can continue with manual workflows.',
          details: {
            provider: 'openai',
            fallbackAvailable: true
          },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 60,
          supportActions: ['Use manual workflows instead', 'Try AI features again in a few minutes']
        }
      });
    });
  });

  describe('File Upload Errors', () => {
    it('should handle file size limit error', () => {
      const fileSizeError = new Error('File too large') as any;
      fileSizeError.code = 'LIMIT_FILE_SIZE';
      fileSizeError.limit = 10 * 1024 * 1024; // 10MB
      fileSizeError.filename = 'large-file.pdf';

      errorHandler(fileSizeError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(413);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'File is too large. Maximum size is 10MB.',
          details: {
            maxSize: 10 * 1024 * 1024,
            maxSizeMB: 10,
            filename: 'large-file.pdf'
          },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          supportActions: ['Compress your file or choose a smaller one', 'Split large files into smaller parts']
        }
      });
    });

    it('should handle too many files error', () => {
      const tooManyFilesError = new Error('Too many files') as any;
      tooManyFilesError.code = 'LIMIT_FILE_COUNT';
      tooManyFilesError.limit = 5;

      errorHandler(tooManyFilesError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(413);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'TOO_MANY_FILES',
          message: 'Too many files. Maximum is 5 files at once.',
          details: { maxCount: 5 },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          supportActions: ['Upload fewer files at once', 'Try uploading in batches']
        }
      });
    });
  });

  describe('Authentication and Authorization Errors', () => {
    it('should handle authentication error', () => {
      const authError = new EnhancedAuthenticationError('Invalid token');

      errorHandler(authError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'AUTHENTICATION_FAILED',
          message: 'Your session has expired or is invalid. Please log in again.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: false,
          supportActions: ['Log in again', 'Clear browser cache if issues persist', 'Check if cookies are enabled']
        }
      });
    });

    it('should handle authorization error', () => {
      const authzError = new EnhancedAuthorizationError('Insufficient permissions', 'admin');

      errorHandler(authzError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'AUTHORIZATION_FAILED',
          message: 'You don\'t have permission to perform this action.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: false,
          supportActions: ['Contact your administrator for access', 'Check if you\'re in the right organization', 'Verify your role permissions']
        }
      });
    });
  });

  describe('Rate Limiting Errors', () => {
    it('should handle rate limit exceeded error', () => {
      const rateLimitError = new Error('Rate limit exceeded') as any;
      rateLimitError.status = 429;
      rateLimitError.retryAfter = 120;
      rateLimitError.limit = 100;
      rateLimitError.remaining = 0;

      errorHandler(rateLimitError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'You\'re making requests too quickly. Please wait 120 seconds before trying again.',
          details: { retryAfter: 120, limit: 100, remaining: 0 },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 120,
          supportActions: ['Wait 120 seconds before trying again', 'Consider upgrading your plan for higher limits']
        }
      });
    });
  });

  describe('Default Error Handling', () => {
    it('should handle unknown errors in development', () => {
      process.env.NODE_ENV = 'development';
      const unknownError = new Error('Something went wrong');
      unknownError.stack = 'Error: Something went wrong\n    at test';

      errorHandler(unknownError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Something went wrong',
          details: {
            stack: 'Error: Something went wrong\n    at test',
            originalMessage: 'Something went wrong'
          },
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 60,
          supportActions: ['Try again in a few minutes', 'Contact support if the issue persists', 'Check our status page for updates']
        }
      });
    });

    it('should handle unknown errors in production', () => {
      process.env.NODE_ENV = 'production';
      const unknownError = new Error('Something went wrong');

      errorHandler(unknownError, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'We\'re experiencing technical difficulties. Our team has been notified and is working on a fix.',
          timestamp: expect.any(String),
          requestId: 'test-request-id',
          userId: 'user-123',
          orgId: 'org-456',
          retryable: true,
          retryAfter: 60,
          supportActions: ['Try again in a few minutes', 'Contact support if the issue persists', 'Check our status page for updates']
        }
      });
    });
  });

  describe('Response Already Sent', () => {
    it('should delegate to next if response already sent', () => {
      res.headersSent = true;
      const error = new Error('Test error');

      errorHandler(error, req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });
});