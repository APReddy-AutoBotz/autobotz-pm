import type { Request, Response, NextFunction } from 'express';
import { DocumentSecurityService } from './security-service';
import { PrismaClient } from '@prisma/client';

export interface SecurityRequest extends Request {
  user?: {
    id: string;
    role: string;
    orgId: string;
  };
  document?: any;
  securityContext?: {
    hasAccess: boolean;
    permissions: string[];
    securityLevel: string;
  };
}

export class DocumentSecurityMiddleware {
  private securityService: DocumentSecurityService;

  constructor(private prisma: PrismaClient) {
    this.securityService = new DocumentSecurityService(prisma);
  }

  /**
   * Middleware to check document access permissions
   */
  checkDocumentAccess(requiredPermission: string = 'READ') {
    return async (req: SecurityRequest, res: Response, next: NextFunction) => {
      try {
        const documentId = req.params.id || req.params.documentId;
        const user = req.user;

        if (!user) {
          return res.status(401).json({
            error: {
              code: 'UNAUTHORIZED',
              message: 'Authentication required',
              timestamp: new Date().toISOString(),
            }
          });
        }

        if (!documentId) {
          return res.status(400).json({
            error: {
              code: 'MISSING_DOCUMENT_ID',
              message: 'Document ID is required',
              timestamp: new Date().toISOString(),
            }
          });
        }

        // Get client IP and user agent for logging
        const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
        const userAgent = req.get('User-Agent') || 'unknown';

        const context = {
          userId: user.id,
          userRole: user.role,
          ipAddress,
          userAgent,
        };

        // Check if user has required permission
        const hasAccess = await this.securityService.checkPermission(
          documentId,
          user.id,
          requiredPermission,
          context
        );

        if (!hasAccess) {
          return res.status(403).json({
            error: {
              code: 'ACCESS_DENIED',
              message: `Insufficient permissions. Required: ${requiredPermission}`,
              timestamp: new Date().toISOString(),
            }
          });
        }

        // Get document for additional context
        const document = await this.prisma.document.findFirst({
          where: { id: documentId, orgId: user.orgId }
        });

        if (!document) {
          return res.status(404).json({
            error: {
              code: 'DOCUMENT_NOT_FOUND',
              message: 'Document not found or access denied',
              timestamp: new Date().toISOString(),
            }
          });
        }

        // Add security context to request
        req.document = document;
        req.securityContext = {
          hasAccess: true,
          permissions: [requiredPermission],
          securityLevel: document.securityLevel,
        };

        next();
      } catch (error) {
        console.error('Document security check failed:', error);
        res.status(500).json({
          error: {
            code: 'SECURITY_CHECK_FAILED',
            message: 'Failed to verify document access',
            timestamp: new Date().toISOString(),
          }
        });
      }
    };
  }

  /**
   * Middleware to enforce security level restrictions
   */
  enforceSecurityLevel(minimumLevel: string = 'INTERNAL') {
    const securityLevels = {
      'PUBLIC': 0,
      'INTERNAL': 1,
      'CONFIDENTIAL': 2,
      'RESTRICTED': 3,
    };

    return (req: SecurityRequest, res: Response, next: NextFunction) => {
      const document = req.document;
      const user = req.user;

      if (!document || !user) {
        return res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication and document context required',
            timestamp: new Date().toISOString(),
          }
        });
      }

      const documentLevel = securityLevels[document.securityLevel as keyof typeof securityLevels] || 0;
      const requiredLevel = securityLevels[minimumLevel as keyof typeof securityLevels] || 0;

      if (documentLevel < requiredLevel) {
        return res.status(403).json({
          error: {
            code: 'SECURITY_LEVEL_INSUFFICIENT',
            message: `Document security level (${document.securityLevel}) is below required level (${minimumLevel})`,
            timestamp: new Date().toISOString(),
          }
        });
      }

      // Additional restrictions for high-security documents
      if (document.securityLevel === 'RESTRICTED') {
        // Restricted documents require additional verification
        const isAuthor = document.authorId === user.id;
        const isAdmin = user.role === 'ADMIN';

        if (!isAuthor && !isAdmin) {
          return res.status(403).json({
            error: {
              code: 'RESTRICTED_ACCESS_DENIED',
              message: 'Restricted documents can only be accessed by author or administrators',
              timestamp: new Date().toISOString(),
            }
          });
        }
      }

      next();
    };
  }

  /**
   * Middleware to check approval requirements
   */
  checkApprovalRequirement() {
    return async (req: SecurityRequest, res: Response, next: NextFunction) => {
      const document = req.document;
      const user = req.user;

      if (!document || !user) {
        return res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication and document context required',
            timestamp: new Date().toISOString(),
          }
        });
      }

      // Skip approval check for read operations
      if (req.method === 'GET') {
        return next();
      }

      // Skip approval check for document authors and admins
      if (document.authorId === user.id || user.role === 'ADMIN') {
        return next();
      }

      if (document.approvalRequired && document.status === 'PUBLISHED') {
        // Check if document has required approvals
        const approvals = await this.prisma.documentApproval.findMany({
          where: {
            documentId: document.id,
            status: 'APPROVED'
          }
        });

        if (approvals.length === 0) {
          return res.status(403).json({
            error: {
              code: 'APPROVAL_REQUIRED',
              message: 'Document requires approval before modification',
              timestamp: new Date().toISOString(),
            }
          });
        }
      }

      next();
    };
  }

  /**
   * Middleware to log document access
   */
  logDocumentAccess() {
    return async (req: SecurityRequest, res: Response, next: NextFunction) => {
      const document = req.document;
      const user = req.user;

      if (document && user) {
        const action = this.getActionFromRequest(req);
        const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
        const userAgent = req.get('User-Agent') || 'unknown';

        // Log access asynchronously to avoid blocking the request
        setImmediate(async () => {
          try {
            await this.prisma.documentAccessLog.create({
              data: {
                documentId: document.id,
                userId: user.id,
                action,
                ipAddress,
                userAgent,
                metadata: JSON.stringify({
                  method: req.method,
                  path: req.path,
                  securityLevel: document.securityLevel,
                  isEncrypted: document.isEncrypted,
                }),
              }
            });
          } catch (error) {
            console.error('Failed to log document access:', error);
          }
        });
      }

      next();
    };
  }

  /**
   * Middleware to add security headers for document responses
   */
  addSecurityHeaders() {
    return (req: SecurityRequest, res: Response, next: NextFunction) => {
      const document = req.document;

      if (document) {
        // Add security headers based on document security level
        switch (document.securityLevel) {
          case 'CONFIDENTIAL':
          case 'RESTRICTED':
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('X-Frame-Options', 'DENY');
            res.setHeader('X-XSS-Protection', '1; mode=block');
            break;
          case 'INTERNAL':
            res.setHeader('Cache-Control', 'private, max-age=300');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            break;
          default:
            res.setHeader('Cache-Control', 'public, max-age=3600');
            break;
        }

        // Add watermark header for confidential documents
        if (document.watermark) {
          res.setHeader('X-Document-Watermark', document.watermark);
        }
      }

      next();
    };
  }

  /**
   * Middleware to validate compliance requirements
   */
  validateCompliance() {
    return async (req: SecurityRequest, res: Response, next: NextFunction) => {
      const document = req.document;
      const user = req.user;

      if (!document || !user) {
        return next();
      }

      // Skip compliance check for read operations
      if (req.method === 'GET') {
        return next();
      }

      const complianceFlags = document.complianceFlags ? JSON.parse(document.complianceFlags) : {};

      // Check GDPR compliance for data modification
      if (complianceFlags.gdpr && req.method !== 'GET') {
        // Ensure user has explicit consent for data modification
        const hasGDPRPermission = await this.prisma.documentPermission.findFirst({
          where: {
            documentId: document.id,
            userId: user.id,
            permission: 'WRITE'
          }
        });

        if (!hasGDPRPermission && document.authorId !== user.id && user.role !== 'ADMIN') {
          return res.status(403).json({
            error: {
              code: 'GDPR_COMPLIANCE_VIOLATION',
              message: 'Explicit permission required for GDPR-protected document modification',
              timestamp: new Date().toISOString(),
            }
          });
        }
      }

      // Check HIPAA compliance for PHI access
      if (complianceFlags.hipaa) {
        // Ensure access is logged and justified
        const accessReason = req.headers['x-access-reason'] as string;
        if (!accessReason && req.method !== 'GET') {
          return res.status(400).json({
            error: {
              code: 'HIPAA_ACCESS_REASON_REQUIRED',
              message: 'Access reason required for HIPAA-protected documents',
              timestamp: new Date().toISOString(),
            }
          });
        }
      }

      next();
    };
  }

  /**
   * Get action type from HTTP request
   */
  private getActionFromRequest(req: Request): string {
    const method = req.method.toUpperCase();
    const path = req.path.toLowerCase();

    if (method === 'GET') {
      if (path.includes('export')) return 'EXPORT';
      if (path.includes('download')) return 'DOWNLOAD';
      return 'VIEW';
    }

    if (method === 'POST') {
      if (path.includes('approve')) return 'APPROVE';
      if (path.includes('permission')) return 'PERMISSION_CHANGE';
      return 'CREATE';
    }

    if (method === 'PUT' || method === 'PATCH') {
      return 'EDIT';
    }

    if (method === 'DELETE') {
      return 'DELETE';
    }

    return 'UNKNOWN';
  }
}

/**
 * Factory function to create security middleware instance
 */
export function createDocumentSecurityMiddleware(prisma: PrismaClient) {
  return new DocumentSecurityMiddleware(prisma);
}
