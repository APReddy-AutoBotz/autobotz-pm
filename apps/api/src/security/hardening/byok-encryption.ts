import { KMSIntegration, EncryptedData } from './kms-integration';
import { createHash, randomBytes } from 'crypto';

export interface BYOKConfig {
  organizationId: string;
  keyId: string;
  rotationPolicy: {
    enabled: boolean;
    intervalDays: number;
    maxKeyAge: number;
  };
  encryptionAlgorithm: 'aes-256-gcm' | 'aes-256-cbc';
}

export interface EncryptedDocument {
  id: string;
  organizationId: string;
  encryptedContent: EncryptedData;
  keyVersion: string;
  createdAt: Date;
  lastRotated?: Date;
}

export class BYOKEncryptionService {
  private kms: KMSIntegration;
  private orgConfigs = new Map<string, BYOKConfig>();

  constructor(kms: KMSIntegration) {
    this.kms = kms;
  }

  async configureBYOK(config: BYOKConfig): Promise<void> {
    // Validate key access
    try {
      const testData = 'test-encryption';
      const encrypted = await this.kms.encrypt(testData, config.keyId);
      const decrypted = await this.kms.decrypt(encrypted);
      
      if (decrypted !== testData) {
        throw new Error('Key validation failed');
      }
    } catch (error) {
      throw new Error(`BYOK configuration failed: ${error.message}`);
    }

    this.orgConfigs.set(config.organizationId, config);
    
    // Store configuration in database
    // await this.storeOrgConfig(config);
  }

  async encryptDocument(
    organizationId: string,
    content: string,
    documentId?: string
  ): Promise<EncryptedDocument> {
    const config = this.orgConfigs.get(organizationId);
    if (!config) {
      throw new Error(`No BYOK configuration found for organization: ${organizationId}`);
    }

    // Add document metadata to content for integrity
    const metadata = {
      documentId: documentId || randomBytes(16).toString('hex'),
      organizationId,
      timestamp: new Date().toISOString(),
      version: '1.0'
    };

    const contentWithMetadata = JSON.stringify({
      metadata,
      content
    });

    const encryptedContent = await this.kms.encrypt(contentWithMetadata, config.keyId);

    return {
      id: metadata.documentId,
      organizationId,
      encryptedContent,
      keyVersion: config.keyId,
      createdAt: new Date()
    };
  }

  async decryptDocument(encryptedDoc: EncryptedDocument): Promise<string> {
    const config = this.orgConfigs.get(encryptedDoc.organizationId);
    if (!config) {
      throw new Error(`No BYOK configuration found for organization: ${encryptedDoc.organizationId}`);
    }

    try {
      const decryptedContent = await this.kms.decrypt(encryptedDoc.encryptedContent);
      const parsed = JSON.parse(decryptedContent);

      // Verify metadata integrity
      if (parsed.metadata.organizationId !== encryptedDoc.organizationId) {
        throw new Error('Document integrity check failed');
      }

      return parsed.content;
    } catch (error) {
      throw new Error(`Document decryption failed: ${error.message}`);
    }
  }

  async rotateDocumentKey(
    encryptedDoc: EncryptedDocument,
    newKeyId?: string
  ): Promise<EncryptedDocument> {
    // Decrypt with old key
    const content = await this.decryptDocument(encryptedDoc);
    
    // Update key configuration
    const config = this.orgConfigs.get(encryptedDoc.organizationId);
    if (!config) {
      throw new Error(`No BYOK configuration found for organization: ${encryptedDoc.organizationId}`);
    }

    const rotatedKeyId = newKeyId || await this.kms.rotateKey(config.keyId);
    config.keyId = rotatedKeyId;
    this.orgConfigs.set(encryptedDoc.organizationId, config);

    // Re-encrypt with new key
    const reencrypted = await this.encryptDocument(
      encryptedDoc.organizationId,
      content,
      encryptedDoc.id
    );

    return {
      ...reencrypted,
      lastRotated: new Date()
    };
  }

  async checkKeyRotationNeeded(organizationId: string): Promise<boolean> {
    const config = this.orgConfigs.get(organizationId);
    if (!config || !config.rotationPolicy.enabled) {
      return false;
    }

    // Check if key rotation is due
    // This would typically check the key creation date from KMS
    // For now, return false as a placeholder
    return false;
  }

  async bulkRotateKeys(organizationId: string): Promise<{
    rotated: number;
    failed: number;
    errors: string[];
  }> {
    const results = {
      rotated: 0,
      failed: 0,
      errors: [] as string[]
    };

    try {
      // Get all encrypted documents for organization
      // const documents = await this.getEncryptedDocuments(organizationId);
      
      // For demo, simulate rotation
      const documents: EncryptedDocument[] = [];
      
      for (const doc of documents) {
        try {
          await this.rotateDocumentKey(doc);
          results.rotated++;
        } catch (error) {
          results.failed++;
          results.errors.push(`Document ${doc.id}: ${error.message}`);
        }
      }
    } catch (error) {
      results.errors.push(`Bulk rotation failed: ${error.message}`);
    }

    return results;
  }

  async validateKeyAccess(organizationId: string): Promise<boolean> {
    const config = this.orgConfigs.get(organizationId);
    if (!config) {
      return false;
    }

    try {
      const testData = `test-${Date.now()}`;
      const encrypted = await this.kms.encrypt(testData, config.keyId);
      const decrypted = await this.kms.decrypt(encrypted);
      return decrypted === testData;
    } catch (error) {
      console.error(`Key validation failed for org ${organizationId}:`, error);
      return false;
    }
  }

  async getEncryptionMetrics(organizationId: string): Promise<{
    totalDocuments: number;
    encryptedDocuments: number;
    keyRotations: number;
    lastRotation?: Date;
  }> {
    // This would query the database for actual metrics
    return {
      totalDocuments: 0,
      encryptedDocuments: 0,
      keyRotations: 0
    };
  }

  // Cleanup and maintenance
  async performMaintenance(): Promise<void> {
    // Check for keys that need rotation
    for (const [orgId, config] of this.orgConfigs.entries()) {
      if (await this.checkKeyRotationNeeded(orgId)) {
        console.log(`Scheduling key rotation for organization: ${orgId}`);
        // Schedule background job for key rotation
      }
    }

    // Cleanup KMS cache
    this.kms.cleanup();
  }
}