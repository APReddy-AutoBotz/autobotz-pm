import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logSecurityEvent } from './logging';

// Enhanced error types
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
    userId?: string;
    orgId?: string;
    retryable?: boolean;
    retryAfter?: number;
    supportActions?: string[];
  };
}

export interface NetworkError extends Error {
  code?: string;
  status?: number;
  retryable?: boolean;
  retryAfter?: number;
}

export interface AIServiceError extends Error {
  provider?: string;
  tokenUsage?: number;
  fallbackAvailable?: boolean;
}

export interface FileUploadError extends Error {
  filename?: string;
  fileSize?: number;
  preservedData?: any;
}

/**
 * Enhanced error response creator with user-friendly messages
 */
function createErrorResponse(
  code: string, 
  message: string, 
  req: Request, 
  details?: any,
  retryable: boolean = false,
  retryAfter?: number,
  supportActions?: string[]
): ApiError {
  return {
    error: {
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || generateRequestId(),
      userId: (req as any).user?.id,
      orgId: (req as any).user?.orgId,
      retryable,
      retryAfter,
      supportActions
    }
  };
}

/**
 * Generate unique request ID for error tracking
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get user-friendly error message based on error type and context
 */
function getUserFriendlyMessage(error: any, req: Request): { message: string; supportActions: string[] } {
  const supportActions: string[] = [];
  let message = 'An unexpected error occurred';

  // Network and connectivity errors
  if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
    message = 'Unable to connect to external service. Please try again in a moment.';
    supportActions.push('Check your internet connection', 'Try again in a few minutes');
  }

  // Database connection errors
  if (error instanceof Prisma.PrismaClientInitializationError) {
    message = 'Database connection issue. Our team has been notified.';
    supportActions.push('Please try again in a few minutes', 'Contact support if the issue persists');
  }

  // AI service errors
  if (error.name === 'AIServiceError') {
    message = 'AI service is temporarily unavailable. You can continue working manually.';
    supportActions.push('Try the manual workflow instead', 'Check back in a few minutes for AI features');
  }

  // File upload errors
  if (error.code?.startsWith('LIMIT_')) {
    message = 'File upload failed due to size or format restrictions.';
    supportActions.push('Check file size and format requirements', 'Try uploading a smaller file');
  }

  // Rate limiting
  if (error.status === 429) {
    message = 'You\'re making requests too quickly. Please slow down.';
    supportActions.push('Wait a moment before trying again', 'Consider upgrading your plan for higher limits');
  }

  // Authentication issues
  if (error.name === 'AuthenticationError') {
    message = 'Your session has expired. Please log in again.';
    supportActions.push('Log in again', 'Clear your browser cache if issues persist');
  }

  // Authorization issues
  if (error.name === 'AuthorizationError') {
    message = 'You don\'t have permission to perform this action.';
    supportActions.push('Contact your administrator for access', 'Check if you\'re in the right organization');
  }

  return { message, supportActions };
}

/**
 * Enhanced error handling middleware with comprehensive error types and user-friendly messages
 */
export function createEnhancedErrorHandler() {
  return (error: any, req: Request, res: Response, next: NextFunction): void => {
    // If response already sent, delegate to default Express error handler
    if (res.headersSent) {
      return next(error);
    }

    const { message: userMessage, supportActions } = getUserFriendlyMessage(error, req);

    // Enhanced error logging with context
    console.error('Enhanced Error Handler:', {
      requestId: req.headers['x-request-id'] || generateRequestId(),
      url: req.originalUrl,
      method: req.method,
      userId: (req as any).user?.id,
      orgId: (req as any).user?.orgId,
      userAgent: req.headers['user-agent'],
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        code: error.code,
        status: error.status
      }
    });

    // Zod validation errors with detailed field information
    if (error instanceof ZodError) {
      const details = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
        code: err.code,
        received: err.received
      }));

      res.status(400).json(createErrorResponse(
        'VALIDATION_ERROR',
        'The information you provided is invalid. Please check the highlighted fields.',
        req,
        { fields: details },
        true,
        undefined,
        ['Check the form for validation errors', 'Ensure all required fields are filled']
      ));
      return;
    }

    // Enhanced Prisma database errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          res.status(409).json(createErrorResponse(
            'DUPLICATE_ENTRY',
            'This information already exists in our system.',
            req,
            { field: error.meta?.target },
            true,
            undefined,
            ['Try using different information', 'Check if the record already exists']
          ));
          return;

        case 'P2025':
          res.status(404).json(createErrorResponse(
            'NOT_FOUND',
            'The item you\'re looking for doesn\'t exist or has been removed.',
            req,
            undefined,
            false,
            undefined,
            ['Check the URL or ID', 'Refresh the page', 'Contact support if you believe this is an error']
          ));
          return;

        case 'P2003':
          res.status(400).json(createErrorResponse(
            'INVALID_REFERENCE',
            'This action references something that doesn\'t exist.',
            req,
            { field: error.meta?.field_name },
            true,
            undefined,
            ['Check that all referenced items exist', 'Refresh the page and try again']
          ));
          return;

        case 'P2014':
          res.status(400).json(createErrorResponse(
            'MISSING_RELATION',
            'This action requires additional information that\'s missing.',
            req,
            undefined,
            true,
            undefined,
            ['Ensure all required relationships are established', 'Check the form for missing fields']
          ));
          return;

        default:
          res.status(500).json(createErrorResponse(
            'DATABASE_ERROR',
            'We\'re experiencing database issues. Our team has been notified.',
            req,
            undefined,
            true,
            60,
            ['Try again in a minute', 'Contact support if the issue persists']
          ));
          return;
      }
    }

    // Database connection errors
    if (error instanceof Prisma.PrismaClientInitializationError) {
      res.status(503).json(createErrorResponse(
        'DATABASE_UNAVAILABLE',
        'Our database is temporarily unavailable. Please try again shortly.',
        req,
        undefined,
        true,
        120,
        ['Try again in a few minutes', 'Check our status page for updates']
      ));
      return;
    }

    // Network and external service errors
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
      res.status(503).json(createErrorResponse(
        'SERVICE_UNAVAILABLE',
        'An external service is temporarily unavailable.',
        req,
        { service: error.hostname || 'unknown' },
        true,
        30,
        ['Try again in a moment', 'Check your internet connection']
      ));
      return;
    }

    // AI service specific errors
    if (error.name === 'AIServiceError') {
      res.status(503).json(createErrorResponse(
        'AI_SERVICE_UNAVAILABLE',
        'AI features are temporarily unavailable. You can continue with manual workflows.',
        req,
        { 
          provider: error.provider,
          fallbackAvailable: error.fallbackAvailable 
        },
        true,
        60,
        ['Use manual workflows instead', 'Try AI features again in a few minutes']
      ));
      return;
    }

    // File upload errors with enhanced details
    if (error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json(createErrorResponse(
        'FILE_TOO_LARGE',
        `File is too large. Maximum size is ${Math.round(error.limit / 1024 / 1024)}MB.`,
        req,
        { 
          maxSize: error.limit,
          maxSizeMB: Math.round(error.limit / 1024 / 1024),
          filename: error.filename
        },
        true,
        undefined,
        ['Compress your file or choose a smaller one', 'Split large files into smaller parts']
      ));
      return;
    }

    if (error.code === 'LIMIT_FILE_COUNT') {
      res.status(413).json(createErrorResponse(
        'TOO_MANY_FILES',
        `Too many files. Maximum is ${error.limit} files at once.`,
        req,
        { maxCount: error.limit },
        true,
        undefined,
        ['Upload fewer files at once', 'Try uploading in batches']
      ));
      return;
    }

    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      res.status(400).json(createErrorResponse(
        'UNEXPECTED_FILE',
        'Unexpected file field in upload.',
        req,
        { field: error.field },
        true,
        undefined,
        ['Check the file upload form', 'Ensure you\'re using the correct file field']
      ));
      return;
    }

    // Enhanced authentication errors
    if (error.name === 'AuthenticationError') {
      logSecurityEvent('unauthorized_access', req, { error: error.message });
      res.status(401).json(createErrorResponse(
        'AUTHENTICATION_FAILED',
        'Your session has expired or is invalid. Please log in again.',
        req,
        undefined,
        false,
        undefined,
        ['Log in again', 'Clear browser cache if issues persist', 'Check if cookies are enabled']
      ));
      return;
    }

    // Enhanced authorization errors
    if (error.name === 'AuthorizationError') {
      logSecurityEvent('unauthorized_access', req, { error: error.message });
      res.status(403).json(createErrorResponse(
        'AUTHORIZATION_FAILED',
        'You don\'t have permission to perform this action.',
        req,
        undefined,
        false,
        undefined,
        ['Contact your administrator for access', 'Check if you\'re in the right organization', 'Verify your role permissions']
      ));
      return;
    }

    // Enhanced rate limiting with retry information
    if (error.status === 429) {
      logSecurityEvent('rate_limit_exceeded', req);
      const retryAfter = error.retryAfter || 60;
      res.status(429).json(createErrorResponse(
        'RATE_LIMIT_EXCEEDED',
        `You're making requests too quickly. Please wait ${retryAfter} seconds before trying again.`,
        req,
        { retryAfter, limit: error.limit, remaining: error.remaining },
        true,
        retryAfter,
        [`Wait ${retryAfter} seconds before trying again`, 'Consider upgrading your plan for higher limits']
      ));
      return;
    }

    // JSON parsing errors
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json(createErrorResponse(
        'INVALID_JSON',
        'The request contains invalid data format.',
        req,
        undefined,
        true,
        undefined,
        ['Check the request format', 'Ensure all data is properly formatted']
      ));
      return;
    }

    // Custom application errors
    if (error.name === 'NotFoundError') {
      res.status(404).json(createErrorResponse(
        'NOT_FOUND',
        error.message || 'The requested resource was not found.',
        req,
        undefined,
        false,
        undefined,
        ['Check the URL or ID', 'Refresh the page', 'Contact support if you believe this is an error']
      ));
      return;
    }

    if (error.name === 'ConflictError') {
      res.status(409).json(createErrorResponse(
        'CONFLICT',
        error.message || 'This action conflicts with the current state.',
        req,
        undefined,
        true,
        undefined,
        ['Refresh the page to see current state', 'Try the action again']
      ));
      return;
    }

    // Default server error with enhanced information
    const isDevelopment = process.env.NODE_ENV === 'development';
    res.status(500).json(createErrorResponse(
      'INTERNAL_SERVER_ERROR',
      'We\'re experiencing technical difficulties. Our team has been notified and is working on a fix.',
      req,
      isDevelopment ? { 
        stack: error.stack,
        originalMessage: error.message 
      } : undefined,
      true,
      60,
      ['Try again in a few minutes', 'Contact support if the issue persists', 'Check our status page for updates']
    ));
  };
}

/**
 * Custom error classes with enhanced information
 */
export class EnhancedAuthenticationError extends Error {
  constructor(message: string = 'Authentication failed', public retryable: boolean = false) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class EnhancedAuthorizationError extends Error {
  constructor(message: string = 'Access denied', public requiredRole?: string) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class EnhancedNotFoundError extends Error {
  constructor(message: string = 'Resource not found', public resourceType?: string, public resourceId?: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class EnhancedConflictError extends Error {
  constructor(message: string = 'Resource conflict', public conflictType?: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class EnhancedAIServiceError extends Error implements AIServiceError {
  constructor(
    message: string,
    public provider?: string,
    public tokenUsage?: number,
    public fallbackAvailable: boolean = false
  ) {
    super(message);
    this.name = 'AIServiceError';
  }
}

export class EnhancedFileUploadError extends Error implements FileUploadError {
  constructor(
    message: string,
    public filename?: string,
    public fileSize?: number,
    public preservedData?: any
  ) {
    super(message);
    this.name = 'FileUploadError';
  }
}