import { createCipher, createDecipher, randomBytes, createHash } from 'crypto';

export interface KMSConfig {
  provider: 'aws' | 'azure' | 'gcp' | 'vault' | 'local';
  keyId?: string;
  region?: string;
  vaultUrl?: string;
  vaultToken?: string;
  localMasterKey?: string;
}

export interface EncryptedData {
  ciphertext: string;
  keyId: string;
  algorithm: string;
  iv: string;
  tag?: string;
}

export interface KeyRotationPolicy {
  rotationInterval: number; // days
  maxKeyAge: number; // days
  autoRotate: boolean;
}

export class KMSIntegration {
  private config: KMSConfig;
  private keyCache = new Map<string, { key: Buffer; createdAt: Date }>();

  constructor(config: KMSConfig) {
    this.config = config;
  }

  async encrypt(plaintext: string, keyId?: string): Promise<EncryptedData> {
    const dataKey = await this.getDataEncryptionKey(keyId);
    const algorithm = 'aes-256-gcm';
    const iv = randomBytes(16);
    
    const cipher = createCipher(algorithm, dataKey.key);
    cipher.setAAD(Buffer.from(keyId || 'default'));
    
    let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    
    const tag = cipher.getAuthTag();

    return {
      ciphertext,
      keyId: keyId || 'default',
      algorithm,
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  }

  async decrypt(encryptedData: EncryptedData): Promise<string> {
    const dataKey = await this.getDataEncryptionKey(encryptedData.keyId);
    
    const decipher = createDecipher(encryptedData.algorithm, dataKey.key);
    decipher.setAAD(Buffer.from(encryptedData.keyId));
    
    if (encryptedData.tag) {
      decipher.setAuthTag(Buffer.from(encryptedData.tag, 'hex'));
    }

    let plaintext = decipher.update(encryptedData.ciphertext, 'hex', 'utf8');
    plaintext += decipher.final('utf8');

    return plaintext;
  }

  async rotateKey(keyId: string): Promise<string> {
    const newKeyId = `${keyId}-${Date.now()}`;
    
    switch (this.config.provider) {
      case 'aws':
        return this.rotateAWSKey(keyId, newKeyId);
      case 'azure':
        return this.rotateAzureKey(keyId, newKeyId);
      case 'vault':
        return this.rotateVaultKey(keyId, newKeyId);
      case 'local':
        return this.rotateLocalKey(keyId, newKeyId);
      default:
        throw new Error(`Unsupported KMS provider: ${this.config.provider}`);
    }
  }

  async getDataEncryptionKey(keyId?: string): Promise<{ key: Buffer; createdAt: Date }> {
    const id = keyId || 'default';
    
    // Check cache first
    const cached = this.keyCache.get(id);
    if (cached && this.isKeyValid(cached.createdAt)) {
      return cached;
    }

    // Generate or retrieve new key
    const key = await this.generateDataKey(id);
    this.keyCache.set(id, key);
    
    return key;
  }

  private async generateDataKey(keyId: string): Promise<{ key: Buffer; createdAt: Date }> {
    switch (this.config.provider) {
      case 'aws':
        return this.generateAWSDataKey(keyId);
      case 'azure':
        return this.generateAzureDataKey(keyId);
      case 'vault':
        return this.generateVaultDataKey(keyId);
      case 'local':
        return this.generateLocalDataKey(keyId);
      default:
        throw new Error(`Unsupported KMS provider: ${this.config.provider}`);
    }
  }

  private async generateLocalDataKey(keyId: string): Promise<{ key: Buffer; createdAt: Date }> {
    // For local development only - NOT for production
    const masterKey = this.config.localMasterKey || 'local-master-key-change-in-production';
    const keyMaterial = createHash('sha256')
      .update(masterKey + keyId + Date.now().toString())
      .digest();

    return {
      key: keyMaterial,
      createdAt: new Date()
    };
  }

  private async generateAWSDataKey(keyId: string): Promise<{ key: Buffer; createdAt: Date }> {
    // AWS KMS integration
    try {
      // const kms = new AWS.KMS({ region: this.config.region });
      // const result = await kms.generateDataKey({
      //   KeyId: this.config.keyId,
      //   KeySpec: 'AES_256'
      // }).promise();
      
      // return {
      //   key: Buffer.from(result.Plaintext),
      //   createdAt: new Date()
      // };
      
      // Fallback for demo
      return this.generateLocalDataKey(keyId);
    } catch (error) {
      console.error('AWS KMS error:', error);
      throw new Error('Failed to generate AWS data key');
    }
  }

  private async generateAzureDataKey(keyId: string): Promise<{ key: Buffer; createdAt: Date }> {
    // Azure Key Vault integration
    try {
      // const credential = new DefaultAzureCredential();
      // const client = new KeyClient(this.config.vaultUrl, credential);
      // const key = await client.createKey(keyId, 'AES', { keySize: 256 });
      
      // return {
      //   key: Buffer.from(key.key.k, 'base64'),
      //   createdAt: new Date()
      // };
      
      // Fallback for demo
      return this.generateLocalDataKey(keyId);
    } catch (error) {
      console.error('Azure Key Vault error:', error);
      throw new Error('Failed to generate Azure data key');
    }
  }

  private async generateVaultDataKey(keyId: string): Promise<{ key: Buffer; createdAt: Date }> {
    // HashiCorp Vault integration
    try {
      // const vault = require('node-vault')({
      //   apiVersion: 'v1',
      //   endpoint: this.config.vaultUrl,
      //   token: this.config.vaultToken
      // });
      
      // const result = await vault.write('transit/datakey/plaintext/' + keyId, {
      //   bits: 256
      // });
      
      // return {
      //   key: Buffer.from(result.data.plaintext, 'base64'),
      //   createdAt: new Date()
      // };
      
      // Fallback for demo
      return this.generateLocalDataKey(keyId);
    } catch (error) {
      console.error('Vault error:', error);
      throw new Error('Failed to generate Vault data key');
    }
  }

  private async rotateAWSKey(oldKeyId: string, newKeyId: string): Promise<string> {
    // AWS key rotation logic
    return newKeyId;
  }

  private async rotateAzureKey(oldKeyId: string, newKeyId: string): Promise<string> {
    // Azure key rotation logic
    return newKeyId;
  }

  private async rotateVaultKey(oldKeyId: string, newKeyId: string): Promise<string> {
    // Vault key rotation logic
    return newKeyId;
  }

  private async rotateLocalKey(oldKeyId: string, newKeyId: string): Promise<string> {
    // Remove old key from cache
    this.keyCache.delete(oldKeyId);
    return newKeyId;
  }

  private isKeyValid(createdAt: Date): boolean {
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    return Date.now() - createdAt.getTime() < maxAge;
  }

  // Cleanup expired keys
  cleanup(): void {
    const now = Date.now();
    for (const [keyId, keyData] of this.keyCache.entries()) {
      if (!this.isKeyValid(keyData.createdAt)) {
        this.keyCache.delete(keyId);
      }
    }
  }
}