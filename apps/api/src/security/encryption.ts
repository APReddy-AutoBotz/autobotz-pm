import crypto from 'crypto';
import { logger } from '../middleware/logging';

export interface EncryptedData {
  data: string;
  iv: string;
  tag: string;
  algorithm: string;
}

export interface EncryptionConfig {
  algorithm: string;
  keyDerivation: string;
  iterations: number;
  keyLength: number;
  tagLength: number;
}

export class EncryptionService {
  private readonly config: EncryptionConfig = {
    algorithm: 'aes-256-gcm',
    keyDerivation: 'pbkdf2',
    iterations: 100000,
    keyLength: 32,
    tagLength: 16
  };

  private readonly masterKey: string;

  constructor() {
    this.masterKey = process.env.ENCRYPTION_MASTER_KEY || this.generateMasterKey();
    if (!process.env.ENCRYPTION_MASTER_KEY) {
      logger.warn('No ENCRYPTION_MASTER_KEY found, using generated key. This should not happen in production.');
    }
  }

  private generateMasterKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private deriveKey(orgId: string, salt?: Buffer): Buffer {
    const saltBuffer = salt || crypto.randomBytes(16);
    return crypto.pbkdf2Sync(
      this.masterKey + orgId,
      saltBuffer,
      this.config.iterations,
      this.config.keyLength,
      'sha256'
    );
  }

  async encryptSensitiveData(data: string, orgId: string): Promise<EncryptedData> {
    try {
      const salt = crypto.randomBytes(16);
      const key = this.deriveKey(orgId, salt);
      const iv = crypto.randomBytes(12); // GCM recommends 12 bytes
      
      const cipher = crypto.createCipherGCM(this.config.algorithm, key, iv);
      cipher.setAAD(Buffer.from(orgId)); // Additional authenticated data
      
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const tag = cipher.getAuthTag();
      
      return {
        data: encrypted,
        iv: Buffer.concat([salt, iv]).toString('hex'),
        tag: tag.toString('hex'),
        algorithm: this.config.algorithm
      };
    } catch (error) {
      logger.error('Encryption failed', { error: error.message, orgId });
      throw new Error('Failed to encrypt sensitive data');
    }
  }

  async decryptSensitiveData(encryptedData: EncryptedData, orgId: string): Promise<string> {
    try {
      const ivBuffer = Buffer.from(encryptedData.iv, 'hex');
      const salt = ivBuffer.slice(0, 16);
      const iv = ivBuffer.slice(16);
      
      const key = this.deriveKey(orgId, salt);
      const tag = Buffer.from(encryptedData.tag, 'hex');
      
      const decipher = crypto.createDecipherGCM(this.config.algorithm, key, iv);
      decipher.setAAD(Buffer.from(orgId));
      decipher.setAuthTag(tag);
      
      let decrypted = decipher.update(encryptedData.data, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      logger.error('Decryption failed', { error: error.message, orgId });
      throw new Error('Failed to decrypt sensitive data');
    }
  }

  async rotateEncryption(oldEncryptedData: EncryptedData, orgId: string): Promise<EncryptedData> {
    const decrypted = await this.decryptSensitiveData(oldEncryptedData, orgId);
    return await this.encryptSensitiveData(decrypted, orgId);
  }
}

export const encryptionService = new EncryptionService();