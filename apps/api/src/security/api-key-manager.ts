import { encryptionService, EncryptedData } from './encryption';
import { db } from '../lib/db';
import { logger } from '../middleware/logging';

export interface APIKeyConfig {
  id: string;
  organizationId: string;
  provider: 'openai' | 'azure' | 'anthropic';
  keyName: string;
  encryptedKey: EncryptedData;
  baseUrl?: string;
  model?: string;
  isActive: boolean;
  createdAt: Date;
  lastUsed?: Date;
  usageCount: number;
  restrictions: {
    allowedModels?: string[];
    maxTokensPerRequest?: number;
    maxRequestsPerDay?: number;
  };
}

export interface APIKeyAccess {
  userId: string;
  organizationId: string;
  role: 'owner' | 'admin' | 'manager';
  permissions: string[];
}

export class APIKeyManager {
  async storeAPIKey(
    organizationId: string,
    provider: string,
    keyName: string,
    apiKey: string,
    config: Partial<APIKeyConfig> = {},
    userId: string
  ): Promise<string> {
    try {
      // Validate access permissions
      await this.validateKeyManagementAccess(userId, organizationId);
      
      // Encrypt the API key
      const encryptedKey = await encryptionService.encryptSensitiveData(apiKey, organizationId);
      
      // Store in database
      const keyConfig = await db.apiKey.create({
        data: {
          organizationId,
          provider,
          keyName,
          encryptedKey: JSON.stringify(encryptedKey),
          baseUrl: config.baseUrl,
          model: config.model,
          isActive: true,
          restrictions: JSON.stringify(config.restrictions || {}),
          createdBy: userId
        }
      });

      // Log the action
      await this.logKeyAction('store', keyConfig.id, userId, organizationId);
      
      logger.info('API key stored successfully', {
        keyId: keyConfig.id,
        organizationId,
        provider,
        userId
      });

      return keyConfig.id;
    } catch (error) {
      logger.error('Failed to store API key', {
        error: error.message,
        organizationId,
        provider,
        userId
      });
      throw new Error('Failed to store API key');
    }
  }

  async retrieveAPIKey(keyId: string, userId: string): Promise<string> {
    try {
      const keyConfig = await db.apiKey.findFirst({
        where: {
          id: keyId,
          isActive: true
        },
        include: {
          organization: true
        }
      });

      if (!keyConfig) {
        throw new Error('API key not found');
      }

      // Validate access permissions
      await this.validateKeyAccess(userId, keyConfig.organizationId);

      // Decrypt the API key
      const encryptedData: EncryptedData = JSON.parse(keyConfig.encryptedKey);
      const decryptedKey = await encryptionService.decryptSensitiveData(
        encryptedData,
        keyConfig.organizationId
      );

      // Update usage tracking
      await db.apiKey.update({
        where: { id: keyId },
        data: {
          lastUsed: new Date(),
          usageCount: { increment: 1 }
        }
      });

      // Log the access
      await this.logKeyAction('access', keyId, userId, keyConfig.organizationId);

      return decryptedKey;
    } catch (error) {
      logger.error('Failed to retrieve API key', {
        error: error.message,
        keyId,
        userId
      });
      throw new Error('Failed to retrieve API key');
    }
  }

  async rotateAPIKey(keyId: string, newApiKey: string, userId: string): Promise<void> {
    try {
      const keyConfig = await db.apiKey.findFirst({
        where: { id: keyId },
        include: { organization: true }
      });

      if (!keyConfig) {
        throw new Error('API key not found');
      }

      // Validate access permissions
      await this.validateKeyManagementAccess(userId, keyConfig.organizationId);

      // Encrypt the new API key
      const encryptedKey = await encryptionService.encryptSensitiveData(
        newApiKey,
        keyConfig.organizationId
      );

      // Update in database
      await db.apiKey.update({
        where: { id: keyId },
        data: {
          encryptedKey: JSON.stringify(encryptedKey),
          updatedAt: new Date(),
          usageCount: 0 // Reset usage count on rotation
        }
      });

      // Log the rotation
      await this.logKeyAction('rotate', keyId, userId, keyConfig.organizationId);

      logger.info('API key rotated successfully', {
        keyId,
        organizationId: keyConfig.organizationId,
        userId
      });
    } catch (error) {
      logger.error('Failed to rotate API key', {
        error: error.message,
        keyId,
        userId
      });
      throw new Error('Failed to rotate API key');
    }
  }

  async revokeAPIKey(keyId: string, userId: string): Promise<void> {
    try {
      const keyConfig = await db.apiKey.findFirst({
        where: { id: keyId },
        include: { organization: true }
      });

      if (!keyConfig) {
        throw new Error('API key not found');
      }

      // Validate access permissions
      await this.validateKeyManagementAccess(userId, keyConfig.organizationId);

      // Deactivate the key
      await db.apiKey.update({
        where: { id: keyId },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedBy: userId
        }
      });

      // Log the revocation
      await this.logKeyAction('revoke', keyId, userId, keyConfig.organizationId);

      logger.info('API key revoked successfully', {
        keyId,
        organizationId: keyConfig.organizationId,
        userId
      });
    } catch (error) {
      logger.error('Failed to revoke API key', {
        error: error.message,
        keyId,
        userId
      });
      throw new Error('Failed to revoke API key');
    }
  }

  async listAPIKeys(organizationId: string, userId: string): Promise<Partial<APIKeyConfig>[]> {
    try {
      // Validate access permissions
      await this.validateKeyAccess(userId, organizationId);

      const keys = await db.apiKey.findMany({
        where: {
          organizationId,
          isActive: true
        },
        select: {
          id: true,
          provider: true,
          keyName: true,
          baseUrl: true,
          model: true,
          createdAt: true,
          lastUsed: true,
          usageCount: true,
          restrictions: true
        },
        orderBy: { createdAt: 'desc' }
      });

      return keys.map(key => ({
        ...key,
        restrictions: JSON.parse(key.restrictions || '{}')
      }));
    } catch (error) {
      logger.error('Failed to list API keys', {
        error: error.message,
        organizationId,
        userId
      });
      throw new Error('Failed to list API keys');
    }
  }

  private async validateKeyManagementAccess(userId: string, organizationId: string): Promise<void> {
    const user = await db.user.findFirst({
      where: {
        id: userId,
        organizationId,
        role: { in: ['owner', 'admin'] }
      }
    });

    if (!user) {
      throw new Error('Insufficient permissions for API key management');
    }
  }

  private async validateKeyAccess(userId: string, organizationId: string): Promise<void> {
    const user = await db.user.findFirst({
      where: {
        id: userId,
        organizationId
      }
    });

    if (!user) {
      throw new Error('Insufficient permissions for API key access');
    }
  }

  private async logKeyAction(
    action: string,
    keyId: string,
    userId: string,
    organizationId: string
  ): Promise<void> {
    await db.auditLog.create({
      data: {
        action: `api_key_${action}`,
        entityType: 'api_key',
        entityId: keyId,
        userId,
        organizationId,
        metadata: JSON.stringify({
          timestamp: new Date().toISOString(),
          action
        })
      }
    });
  }
}

export const apiKeyManager = new APIKeyManager();