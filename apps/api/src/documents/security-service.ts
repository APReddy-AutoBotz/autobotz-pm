import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

export interface DocumentSecurityConfig {
  securityLevel: 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';
  accessLevel: 'ORGANIZATION' | 'PROJECT' | 'AUTHOR_ONLY' | 'CUSTOM';
  isEncrypted: boolean;
  watermark?: string;
  approvalRequired: boolean;
  complianceFlags?: {
    sox?: boolean;
    gdpr?: boolean;
    hipaa?: boolean;
    iso27001?: boolean;
  };
  retentionPolicy?: {
    retentionPeriodDays: number;
    autoArchive: boolean;
    autoDelete: boolean;
  };
}

export interface DocumentPermission {
  userId?: string;
  role?: string;
  permission: 'READ' | 'WRITE' | 'DELETE' | 'APPROVE' | 'EXPORT';
  expiresAt?: Date;
}

export interface AccessContext {
  userId: string;
  userRole: string;
  ipAddress?: string;
  userAgent?: string;
}

export class DocumentSecurityService {
  private readonly encryptionAlgorithm = 'aes-256-gcm';
  private readonly masterKey: string;

  constructor(private prisma: PrismaClient) {
    // In production, this should come from environment variables or key management service
    this.masterKey = process.env.DOCUMENT_ENCRYPTION_KEY || 'default-key-change-in-production';
  }

  /**
   * Apply security configuration to a document
   */
  async applySecurityConfig(
    documentId: string,
    config: DocumentSecurityConfig,
    userId: string,
    orgId: string
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    let encryptionKey: string | null = null;
    let encryptedContent = document.content;

    // Handle encryption
    if (config.isEncrypted && !document.isEncrypted) {
      const { encryptedData, key } = this.encryptContent(document.content);
      encryptedContent = encryptedData;
      encryptionKey = this.encryptKey(key);
    } else if (!config.isEncrypted && document.isEncrypted) {
      // Decrypt if removing encryption
      if (document.encryptionKey) {
        const key = this.decryptKey(document.encryptionKey);
        encryptedContent = this.decryptContent(document.content, key);
      }
    }

    // Generate watermark for confidential documents
    let watermark = config.watermark;
    if (config.securityLevel === 'CONFIDENTIAL' || config.securityLevel === 'RESTRICTED') {
      if (!watermark) {
        watermark = `CONFIDENTIAL - ${new Date().toISOString()} - User: ${userId}`;
      }
    }

    // Update document with security settings
    const updatedDocument = await this.prisma.document.update({
      where: { id: documentId },
      data: {
        content: encryptedContent,
        securityLevel: config.securityLevel,
        accessLevel: config.accessLevel,
        isEncrypted: config.isEncrypted,
        encryptionKey,
        watermark,
        approvalRequired: config.approvalRequired,
        complianceFlags: config.complianceFlags ? JSON.stringify(config.complianceFlags) : null,
        retentionPolicy: config.retentionPolicy ? JSON.stringify(config.retentionPolicy) : null,
      }
    });

    // Log security configuration change
    await this.logDocumentAccess(documentId, userId, 'SECURITY_CONFIG_CHANGE', {
      securityLevel: config.securityLevel,
      accessLevel: config.accessLevel,
      isEncrypted: config.isEncrypted,
    });

    return updatedDocument;
  }

  /**
   * Grant permission to a user or role for a document
   */
  async grantPermission(
    documentId: string,
    permission: DocumentPermission,
    grantedBy: string,
    orgId: string
  ) {
    // Verify document exists and belongs to organization
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Verify user exists if userId provided
    if (permission.userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: permission.userId, orgId }
      });
      if (!user) {
        throw new Error('User not found');
      }
    }

    // Create or update permission
    const documentPermission = await this.prisma.documentPermission.upsert({
      where: {
        documentId_userId_permission: {
          documentId,
          userId: permission.userId || '',
          permission: permission.permission
        }
      },
      update: {
        expiresAt: permission.expiresAt,
        grantedBy,
        grantedAt: new Date(),
      },
      create: {
        documentId,
        userId: permission.userId,
        role: permission.role,
        permission: permission.permission,
        grantedBy,
        expiresAt: permission.expiresAt,
      }
    });

    // Log permission grant
    await this.logDocumentAccess(documentId, grantedBy, 'PERMISSION_GRANTED', {
      targetUserId: permission.userId,
      targetRole: permission.role,
      permission: permission.permission,
    });

    return documentPermission;
  }

  /**
   * Revoke permission from a user or role for a document
   */
  async revokePermission(
    documentId: string,
    userId: string | undefined,
    role: string | undefined,
    permission: string,
    revokedBy: string,
    orgId: string
  ) {
    const result = await this.prisma.documentPermission.deleteMany({
      where: {
        documentId,
        userId: userId || undefined,
        role: role || undefined,
        permission,
        document: { orgId }
      }
    });

    if (result.count > 0) {
      await this.logDocumentAccess(documentId, revokedBy, 'PERMISSION_REVOKED', {
        targetUserId: userId,
        targetRole: role,
        permission,
      });
    }

    return { success: true, revokedCount: result.count };
  }

  /**
   * Check if user has permission to access document
   */
  async checkPermission(
    documentId: string,
    userId: string,
    requiredPermission: string,
    context: AccessContext
  ): Promise<boolean> {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId },
      include: {
        author: true,
        permissions: {
          where: {
            OR: [
              { userId },
              { role: context.userRole }
            ],
            expiresAt: {
              OR: [
                { gt: new Date() },
                { equals: null }
              ]
            }
          }
        }
      }
    });

    if (!document) {
      return false;
    }

    // Document author always has full access
    if (document.authorId === userId) {
      return true;
    }

    // Organization admins have full access
    if (context.userRole === 'ADMIN') {
      return true;
    }

    // Check access level
    switch (document.accessLevel) {
      case 'AUTHOR_ONLY':
        return document.authorId === userId;
      
      case 'ORGANIZATION':
        // All organization members have read access by default
        if (requiredPermission === 'READ') {
          return true;
        }
        break;
      
      case 'PROJECT':
        // Check if user has access to the project
        if (document.projectId) {
          const projectAccess = await this.prisma.project.findFirst({
            where: {
              id: document.projectId,
              orgId: document.orgId
            }
          });
          if (projectAccess && requiredPermission === 'READ') {
            return true;
          }
        }
        break;
      
      case 'CUSTOM':
        // Check explicit permissions
        break;
    }

    // Check explicit permissions
    const hasPermission = document.permissions.some(perm => 
      perm.permission === requiredPermission || perm.permission === 'WRITE' // WRITE includes READ
    );

    // Log access attempt
    await this.logDocumentAccess(documentId, userId, 'ACCESS_CHECK', {
      requiredPermission,
      granted: hasPermission,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return hasPermission;
  }

  /**
   * Get document content with security checks and decryption
   */
  async getSecureDocumentContent(
    documentId: string,
    userId: string,
    context: AccessContext
  ) {
    // Check read permission
    const hasAccess = await this.checkPermission(documentId, userId, 'READ', context);
    if (!hasAccess) {
      throw new Error('Access denied');
    }

    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        author: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    let content = document.content;

    // Decrypt content if encrypted
    if (document.isEncrypted && document.encryptionKey) {
      try {
        const key = this.decryptKey(document.encryptionKey);
        content = this.decryptContent(document.content, key);
      } catch (error) {
        throw new Error('Failed to decrypt document content');
      }
    }

    // Apply watermark if document is confidential
    let watermarkedContent = content;
    if (document.watermark && (document.securityLevel === 'CONFIDENTIAL' || document.securityLevel === 'RESTRICTED')) {
      const parsedContent = JSON.parse(content);
      parsedContent.watermark = document.watermark;
      watermarkedContent = JSON.stringify(parsedContent);
    }

    // Log document access
    await this.logDocumentAccess(documentId, userId, 'VIEW', {
      securityLevel: document.securityLevel,
      isEncrypted: document.isEncrypted,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      ...document,
      content: JSON.parse(watermarkedContent),
    };
  }

  /**
   * Create approval workflow for document
   */
  async createApprovalWorkflow(
    documentId: string,
    approverIds: string[],
    requiredBy: string,
    orgId: string
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Create approval records for each approver
    const approvals = await Promise.all(
      approverIds.map(approverId =>
        this.prisma.documentApproval.create({
          data: {
            documentId,
            approverId,
            status: 'PENDING',
          },
          include: {
            approver: {
              select: { id: true, name: true, email: true }
            }
          }
        })
      )
    );

    // Log approval workflow creation
    await this.logDocumentAccess(documentId, requiredBy, 'APPROVAL_WORKFLOW_CREATED', {
      approverIds,
      approvalCount: approvals.length,
    });

    return approvals;
  }

  /**
   * Process document approval
   */
  async processApproval(
    documentId: string,
    approverId: string,
    status: 'APPROVED' | 'REJECTED',
    comments?: string,
    signature?: string,
    orgId?: string
  ) {
    const approval = await this.prisma.documentApproval.findFirst({
      where: {
        documentId,
        approverId,
        document: orgId ? { orgId } : undefined
      }
    });

    if (!approval) {
      throw new Error('Approval record not found');
    }

    if (approval.status !== 'PENDING') {
      throw new Error('Approval already processed');
    }

    // Update approval record
    const updatedApproval = await this.prisma.documentApproval.update({
      where: { id: approval.id },
      data: {
        status,
        comments,
        signature,
        approvedAt: new Date(),
      },
      include: {
        approver: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    // Check if all approvals are complete
    const allApprovals = await this.prisma.documentApproval.findMany({
      where: { documentId }
    });

    const pendingApprovals = allApprovals.filter(a => a.status === 'PENDING');
    const rejectedApprovals = allApprovals.filter(a => a.status === 'REJECTED');

    // Update document status based on approval results
    if (rejectedApprovals.length > 0) {
      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'DRAFT' } // Reset to draft if rejected
      });
    } else if (pendingApprovals.length === 0) {
      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'APPROVED' }
      });
    }

    // Log approval action
    await this.logDocumentAccess(documentId, approverId, 'APPROVAL_PROCESSED', {
      approvalStatus: status,
      hasComments: !!comments,
      hasSignature: !!signature,
      remainingApprovals: pendingApprovals.length,
    });

    return updatedApproval;
  }

  /**
   * Get document permissions
   */
  async getDocumentPermissions(documentId: string, orgId: string) {
    const permissions = await this.prisma.documentPermission.findMany({
      where: {
        documentId,
        document: { orgId }
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        grantor: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { grantedAt: 'desc' }
    });

    return permissions;
  }

  /**
   * Get document access logs
   */
  async getDocumentAccessLogs(
    documentId: string,
    orgId: string,
    limit: number = 50,
    offset: number = 0
  ) {
    const logs = await this.prisma.documentAccessLog.findMany({
      where: {
        documentId,
        document: { orgId }
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
      skip: offset
    });

    const total = await this.prisma.documentAccessLog.count({
      where: {
        documentId,
        document: { orgId }
      }
    });

    return {
      logs,
      total,
      hasMore: offset + logs.length < total
    };
  }

  /**
   * Log document access
   */
  private async logDocumentAccess(
    documentId: string,
    userId: string,
    action: string,
    metadata?: any
  ) {
    try {
      await this.prisma.documentAccessLog.create({
        data: {
          documentId,
          userId,
          action,
          metadata: metadata ? JSON.stringify(metadata) : null,
        }
      });
    } catch (error) {
      // Log errors but don't fail the main operation
      console.error('Failed to log document access:', error);
    }
  }

  /**
   * Encrypt document content
   */
  private encryptContent(content: string): { encryptedData: string; key: string } {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(this.encryptionAlgorithm, key);
    
    let encrypted = cipher.update(content, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encryptedData: JSON.stringify({
        encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
      }),
      key: key.toString('hex')
    };
  }

  /**
   * Decrypt document content
   */
  private decryptContent(encryptedData: string, key: string): string {
    try {
      const data = JSON.parse(encryptedData);
      const keyBuffer = Buffer.from(key, 'hex');
      const iv = Buffer.from(data.iv, 'hex');
      const authTag = Buffer.from(data.authTag, 'hex');
      
      const decipher = crypto.createDecipher(this.encryptionAlgorithm, keyBuffer);
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(data.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      throw new Error('Failed to decrypt content');
    }
  }

  /**
   * Encrypt encryption key with master key
   */
  private encryptKey(key: string): string {
    const cipher = crypto.createCipher('aes-256-cbc', this.masterKey);
    let encrypted = cipher.update(key, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  /**
   * Decrypt encryption key with master key
   */
  private decryptKey(encryptedKey: string): string {
    const decipher = crypto.createDecipher('aes-256-cbc', this.masterKey);
    let decrypted = decipher.update(encryptedKey, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}
