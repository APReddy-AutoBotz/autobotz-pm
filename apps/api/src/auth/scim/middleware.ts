import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { SCIM_SCHEMAS } from './types';
import { logger } from '../../lib/logger';

interface SCIMRequest extends Request {
  scimOrg?: {
    id: string;
    name: string;
  };
}

export function requireSCIMAuth(prisma: PrismaClient) {
  return async (req: SCIMRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          schemas: [SCIM_SCHEMAS.ERROR],
          status: '401',
          detail: 'Authentication required'
        });
      }

      const token = authHeader.substring(7);
      
      // Find organization by SCIM token
      const organization = await prisma.organization.findFirst({
        where: {
          scimConfig: {
            path: ['bearerToken'],
            equals: token
          }
        }
      });

      if (!organization) {
        return res.status(401).json({
          schemas: [SCIM_SCHEMAS.ERROR],
          status: '401',
          detail: 'Invalid authentication token'
        });
      }

      // Check if SCIM is enabled for this organization
      const scimConfig = organization.scimConfig as any;
      if (!scimConfig?.enabled) {
        return res.status(403).json({
          schemas: [SCIM_SCHEMAS.ERROR],
          status: '403',
          detail: 'SCIM is not enabled for this organization'
        });
      }

      req.scimOrg = {
        id: organization.id,
        name: organization.name
      };

      next();
    } catch (error) {
      logger.error('SCIM authentication failed', { error: error.message });
      res.status(500).json({
        schemas: [SCIM_SCHEMAS.ERROR],
        status: '500',
        detail: 'Internal server error'
      });
    }
  };
}

export function validateSCIMContentType(req: Request, res: Response, next: NextFunction) {
  const contentType = req.headers['content-type'];
  
  if (req.method !== 'GET' && (!contentType || !contentType.includes('application/scim+json'))) {
    return res.status(400).json({
      schemas: [SCIM_SCHEMAS.ERROR],
      status: '400',
      detail: 'Content-Type must be application/scim+json'
    });
  }

  // Set SCIM response headers
  res.setHeader('Content-Type', 'application/scim+json');
  
  next();
}

export function handleSCIMErrors(error: Error, req: Request, res: Response, next: NextFunction) {
  logger.error('SCIM operation failed', { 
    error: error.message,
    path: req.path,
    method: req.method 
  });

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      schemas: [SCIM_SCHEMAS.ERROR],
      status: '400',
      detail: error.message,
      scimType: 'invalidValue'
    });
  }

  if (error.message.includes('not found')) {
    return res.status(404).json({
      schemas: [SCIM_SCHEMAS.ERROR],
      status: '404',
      detail: 'Resource not found'
    });
  }

  if (error.message.includes('already exists')) {
    return res.status(409).json({
      schemas: [SCIM_SCHEMAS.ERROR],
      status: '409',
      detail: 'Resource already exists',
      scimType: 'uniqueness'
    });
  }

  res.status(500).json({
    schemas: [SCIM_SCHEMAS.ERROR],
    status: '500',
    detail: 'Internal server error'
  });
}