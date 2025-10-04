import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logSecurityEvent } from './logging';

interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
  };
}

/**
 * Create standardized error response
 */
function createErrorResponse(code: string, message: string, req: Request, details?: any): ApiError {
  return {
    error: {
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || 'unknown'
    }
  };
}

/**
 * Enhanced error handling middleware with comprehensive error types
 */
export function createErrorHandler() {
  return (error: any, req: Request, res: Response, next: NextFunction): void => {
    // If response already sent, delegate to default Express error handler
    if (res.headersSent) {
      return next(error);
    }

    console.error('Error occurred:', {
      requestId: req.headers['x-request-id'],
      url: req.originalUrl,
      method: req.method,
      error: error.message,
      stack: error.stack
    });

    // Zod validation errors
    if (error instanceof ZodError) {
      const details = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
        code: err.code
      }));

      res.status(400).json(createErrorResponse(
        'VALIDATION_ERROR',
        'Invalid request data',
        req,
        details
      ));
      return;
    }

    // Prisma database errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          // Unique constraint violation
          res.status(409).json(createErrorResponse(
            'DUPLICATE_ENTRY',
            'A record with this information already exists',
            req,
            { field: error.meta?.target }
          ));
          return;

        case 'P2025':
          // Record not found
          res.status(404).json(createErrorResponse(
            'NOT_FOUND',
            'The requested resource was not found',
            req
          ));
          return;

        case 'P2003':
          // Foreign key constraint violation
          res.status(400).json(createErrorResponse(
            'INVALID_REFERENCE',
            'Referenced resource does not exist',
            req,
            { field: error.meta?.field_name }
          ));
          return;

        case 'P2014':
          // Required relation violation
          res.status(400).json(createErrorResponse(
            'MISSING_RELATION',
            'Required relationship is missing',
            req
          ));
          return;

        default:
          res.status(500).json(createErrorResponse(
            'DATABASE_ERROR',
            'A database error occurred',
            req
          ));
          return;
      }
    }

    // Prisma validation errors
    if (error instanceof Prisma.PrismaClientValidationError) {
      res.status(400).json(createErrorResponse(
        'INVALID_DATA',
        'Invalid data provided to database',
        req
      ));
      return;
    }

    // JWT errors
    if (error.name === 'JsonWebTokenError') {
      logSecurityEvent('invalid_token', req, { error: error.message });
      res.status(401).json(createErrorResponse(
        'INVALID_TOKEN',
        'Invalid authentication token',
        req
      ));
      return;
    }

    if (error.name === 'TokenExpiredError') {
      res.status(401).json(createErrorResponse(
        'TOKEN_EXPIRED',
        'Authentication token has expired',
        req
      ));
      return;
    }

    // Multer file upload errors
    if (error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json(createErrorResponse(
        'FILE_TOO_LARGE',
        'Uploaded file exceeds size limit',
        req,
        { maxSize: error.limit }
      ));
      return;
    }

    if (error.code === 'LIMIT_FILE_COUNT') {
      res.status(413).json(createErrorResponse(
        'TOO_MANY_FILES',
        'Too many files uploaded',
        req,
        { maxCount: error.limit }
      ));
      return;
    }

    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      res.status(400).json(createErrorResponse(
        'UNEXPECTED_FILE',
        'Unexpected file field',
        req,
        { field: error.field }
      ));
      return;
    }

    // Custom application errors
    if (error.name === 'AuthenticationError') {
      logSecurityEvent('unauthorized_access', req, { error: error.message });
      res.status(401).json(createErrorResponse(
        'AUTHENTICATION_FAILED',
        error.message || 'Authentication failed',
        req
      ));
      return;
    }

    if (error.name === 'AuthorizationError') {
      logSecurityEvent('unauthorized_access', req, { error: error.message });
      res.status(403).json(createErrorResponse(
        'AUTHORIZATION_FAILED',
        error.message || 'Access denied',
        req
      ));
      return;
    }

    if (error.name === 'NotFoundError') {
      res.status(404).json(createErrorResponse(
        'NOT_FOUND',
        error.message || 'Resource not found',
        req
      ));
      return;
    }

    if (error.name === 'ConflictError') {
      res.status(409).json(createErrorResponse(
        'CONFLICT',
        error.message || 'Resource conflict',
        req
      ));
      return;
    }

    // Rate limiting errors
    if (error.status === 429) {
      logSecurityEvent('rate_limit_exceeded', req);
      res.status(429).json(createErrorResponse(
        'RATE_LIMIT_EXCEEDED',
        'Too many requests, please try again later',
        req,
        { retryAfter: error.retryAfter }
      ));
      return;
    }

    // Syntax errors (usually from malformed JSON)
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json(createErrorResponse(
        'INVALID_JSON',
        'Invalid JSON in request body',
        req
      ));
      return;
    }

    // Default server error
    res.status(500).json(createErrorResponse(
      'INTERNAL_SERVER_ERROR',
      process.env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred' 
        : error.message || 'An unexpected error occurred',
      req,
      process.env.NODE_ENV === 'development' ? { stack: error.stack } : undefined
    ));
  };
}

/**
 * Custom error classes for application-specific errors
 */
export class AuthenticationError extends Error {
  constructor(message: string = 'Authentication failed') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends Error {
  constructor(message: string = 'Access denied') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message: string = 'Resource conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}
