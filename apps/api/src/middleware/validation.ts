import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Create standardized error response
 */
function createErrorResponse(code: string, message: string, req: Request, details?: any) {
  return {
    error: {
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    }
  };
}

/**
 * Middleware factory for request validation using Zod schemas
 */
export function validateRequest(schemas: {
  body?: z.ZodSchema;
  query?: z.ZodSchema;
  params?: z.ZodSchema;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Validate request body
      if (schemas.body) {
        const bodyResult = schemas.body.safeParse(req.body);
        if (!bodyResult.success) {
          res.status(400).json(createErrorResponse(
            'VALIDATION_ERROR',
            'Invalid request body',
            req,
            bodyResult.error.errors
          ));
          return;
        }
        req.body = bodyResult.data;
      }

      // Validate query parameters
      if (schemas.query) {
        const queryResult = schemas.query.safeParse(req.query);
        if (!queryResult.success) {
          res.status(400).json(createErrorResponse(
            'VALIDATION_ERROR',
            'Invalid query parameters',
            req,
            queryResult.error.errors
          ));
          return;
        }
        req.query = queryResult.data;
      }

      // Validate path parameters
      if (schemas.params) {
        const paramsResult = schemas.params.safeParse(req.params);
        if (!paramsResult.success) {
          res.status(400).json(createErrorResponse(
            'VALIDATION_ERROR',
            'Invalid path parameters',
            req,
            paramsResult.error.errors
          ));
          return;
        }
        req.params = paramsResult.data;
      }

      next();
    } catch (error) {
      console.error('Validation middleware error:', error);
      res.status(500).json(createErrorResponse(
        'INTERNAL_ERROR',
        'Request validation failed',
        req
      ));
    }
  };
}
