import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

export interface DigitalSignatureConfig {
  algorithm: string;
  keySize: number;
  hashAlgorithm: string;
}

export interface SignatureRequest {
  documentId: string;
  userId: string;
  reason: string;
  location?: string;
  contactInfo?: string;
}

export interface SignatureVerification {
  isValid: boolean;
  signedBy: string;
  signedAt: Date;
  reason: string;
  documentHash: string;
  signatureHash: string;
}

export class DigitalSignatureService {
  private readonly defaultConfig: DigitalSignatureConfig = {
    algorithm: 'RSA-SHA256',
    keySize: 2048,
    hashAlgorithm: 'sha256',
  };

  constructor(private prisma: PrismaClient) {}

  /**
   * Generate a digital signature for a document
   */
  async signDocument(request: SignatureRequest): Promise<string> {
    const { documentId, userId, reason, location, contactInfo } = request;

    // Get document content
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

    // Get user information
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Create document hash
    const documentHash = this.createDocumentHash(document.content, document.updatedAt);

    // Create signature data
    const signatureData = {
      documentId,
      documentHash,
      userId,
      userName: user.name,
      userEmail: user.email,
      userRole: user.role,
      reason,
      location: location || 'Digital',
      contactInfo: contactInfo || user.email,
      timestamp: new Date().toISOString(),
      algorithm: this.defaultConfig.algorithm,
    };

    // Generate signature
    const signature = this.generateSignature(signatureData);

    // Store signature in document
    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        digitalSignature: signature,
      }
    });

    // Log signature creation
    await this.prisma.documentAccessLog.create({
      data: {
        documentId,
        userId,
        action: 'DIGITAL_SIGNATURE',
        metadata: JSON.stringify({
          reason,
          location,
          algorithm: this.defaultConfig.algorithm,
        }),
      }
    });

    return signature;
  }

  /**
   * Verify a digital signature
   */
  async verifySignature(documentId: string): Promise<SignatureVerification> {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        author: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    if (!document || !document.digitalSignature) {
      throw new Error('Document or signature not found');
    }

    try {
      // Parse signature
      const signatureData = this.parseSignature(document.digitalSignature);

      // Verify document hasn't been modified since signing
      const currentDocumentHash = this.createDocumentHash(document.content, document.updatedAt);
      const isDocumentUnmodified = currentDocumentHash === signatureData.documentHash;

      // Verify signature integrity
      const isSignatureValid = this.verifySignatureIntegrity(document.digitalSignature, signatureData);

      return {
        isValid: isDocumentUnmodified && isSignatureValid,
        signedBy: signatureData.userName,
        signedAt: new Date(signatureData.timestamp),
        reason: signatureData.reason,
        documentHash: signatureData.documentHash,
        signatureHash: this.createSignatureHash(document.digitalSignature),
      };
    } catch (error) {
      return {
        isValid: false,
        signedBy: 'Unknown',
        signedAt: new Date(),
        reason: 'Signature verification failed',
        documentHash: '',
        signatureHash: '',
      };
    }
  }

  /**
   * Create a timestamped signature for compliance
   */
  async createTimestampedSignature(documentId: string, userId: string, reason: string): Promise<string> {
    const timestamp = new Date().toISOString();
    const timestampSignature = await this.signDocument({
      documentId,
      userId,
      reason: `${reason} - Timestamped: ${timestamp}`,
      location: 'Compliance System',
    });

    // Store additional timestamp verification
    await this.prisma.documentAccessLog.create({
      data: {
        documentId,
        userId,
        action: 'TIMESTAMP_SIGNATURE',
        metadata: JSON.stringify({
          timestamp,
          reason,
          signatureHash: this.createSignatureHash(timestampSignature),
        }),
      }
    });

    return timestampSignature;
  }

  /**
   * Batch sign multiple documents
   */
  async batchSignDocuments(
    documentIds: string[],
    userId: string,
    reason: string
  ): Promise<Array<{ documentId: string; signature: string; success: boolean; error?: string }>> {
    const results = [];

    for (const documentId of documentIds) {
      try {
        const signature = await this.signDocument({
          documentId,
          userId,
          reason: `Batch signature: ${reason}`,
        });

        results.push({
          documentId,
          signature,
          success: true,
        });
      } catch (error) {
        results.push({
          documentId,
          signature: '',
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  /**
   * Get signature history for a document
   */
  async getSignatureHistory(documentId: string): Promise<Array<{
    action: string;
    userId: string;
    userName: string;
    timestamp: Date;
    metadata: any;
  }>> {
    const logs = await this.prisma.documentAccessLog.findMany({
      where: {
        documentId,
        action: {
          in: ['DIGITAL_SIGNATURE', 'TIMESTAMP_SIGNATURE', 'SIGNATURE_VERIFICATION']
        }
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { timestamp: 'desc' }
    });

    return logs.map(log => ({
      action: log.action,
      userId: log.userId,
      userName: log.user.name,
      timestamp: log.timestamp,
      metadata: log.metadata ? JSON.parse(log.metadata) : {},
    }));
  }

  /**
   * Validate signature compliance with regulations
   */
  async validateSignatureCompliance(
    documentId: string,
    complianceType: 'SOX' | 'GDPR' | 'HIPAA' | 'FDA'
  ): Promise<{
    isCompliant: boolean;
    violations: string[];
    recommendations: string[];
  }> {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    const violations: string[] = [];
    const recommendations: string[] = [];

    // Check if document has digital signature
    if (!document.digitalSignature) {
      violations.push('Document lacks required digital signature');
      recommendations.push('Add digital signature to document');
    } else {
      // Verify signature
      const verification = await this.verifySignature(documentId);
      if (!verification.isValid) {
        violations.push('Digital signature is invalid or document has been modified');
        recommendations.push('Re-sign document with valid digital signature');
      }
    }

    // Compliance-specific checks
    switch (complianceType) {
      case 'SOX':
        if (!document.approvalRequired) {
          violations.push('SOX compliance requires approval workflow');
          recommendations.push('Enable approval requirement for financial documents');
        }
        break;

      case 'GDPR':
        if (!document.isEncrypted) {
          violations.push('GDPR requires encryption for personal data');
          recommendations.push('Enable document encryption');
        }
        break;

      case 'HIPAA':
        if (!document.isEncrypted) {
          violations.push('HIPAA requires encryption for PHI');
          recommendations.push('Enable document encryption for PHI protection');
        }
        if (document.securityLevel !== 'RESTRICTED' && document.securityLevel !== 'CONFIDENTIAL') {
          violations.push('HIPAA requires restricted access for PHI documents');
          recommendations.push('Set document security level to RESTRICTED or CONFIDENTIAL');
        }
        break;

      case 'FDA':
        // FDA 21 CFR Part 11 requirements
        const signatureHistory = await this.getSignatureHistory(documentId);
        if (signatureHistory.length === 0) {
          violations.push('FDA 21 CFR Part 11 requires electronic signatures');
          recommendations.push('Add electronic signature with timestamp');
        }
        break;
    }

    return {
      isCompliant: violations.length === 0,
      violations,
      recommendations,
    };
  }

  /**
   * Create document hash for integrity verification
   */
  private createDocumentHash(content: string, updatedAt: Date): string {
    const data = content + updatedAt.toISOString();
    return crypto.createHash(this.defaultConfig.hashAlgorithm).update(data).digest('hex');
  }

  /**
   * Generate digital signature
   */
  private generateSignature(signatureData: any): string {
    const dataString = JSON.stringify(signatureData);
    const hash = crypto.createHash(this.defaultConfig.hashAlgorithm).update(dataString).digest('hex');
    
    // In a real implementation, this would use proper PKI
    // For now, we'll create a deterministic signature based on the data
    const signature = crypto.createHmac('sha256', 'signature-key').update(hash).digest('hex');
    
    return Buffer.from(JSON.stringify({
      ...signatureData,
      signature,
    })).toString('base64');
  }

  /**
   * Parse signature data
   */
  private parseSignature(signature: string): any {
    try {
      const decoded = Buffer.from(signature, 'base64').toString('utf8');
      return JSON.parse(decoded);
    } catch (error) {
      throw new Error('Invalid signature format');
    }
  }

  /**
   * Verify signature integrity
   */
  private verifySignatureIntegrity(signature: string, signatureData: any): boolean {
    try {
      // Recreate signature with same data
      const { signature: originalSignature, ...dataWithoutSignature } = signatureData;
      const dataString = JSON.stringify(dataWithoutSignature);
      const hash = crypto.createHash(this.defaultConfig.hashAlgorithm).update(dataString).digest('hex');
      const expectedSignature = crypto.createHmac('sha256', 'signature-key').update(hash).digest('hex');
      
      return originalSignature === expectedSignature;
    } catch (error) {
      return false;
    }
  }

  /**
   * Create signature hash for tracking
   */
  private createSignatureHash(signature: string): string {
    return crypto.createHash('sha256').update(signature).digest('hex');
  }
}
