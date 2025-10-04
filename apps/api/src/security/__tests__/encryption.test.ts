import { describe, it, expect, beforeEach } from 'vitest';
import { EncryptionService } from '../encryption';

describe('EncryptionService', () => {
  let encryptionService: EncryptionService;
  const testOrgId = 'test-org-123';
  const testData = 'sensitive-api-key-12345';

  beforeEach(() => {
    // Set test encryption key
    process.env.ENCRYPTION_MASTER_KEY = 'test-master-key-32-chars-long-123456789';
    encryptionService = new EncryptionService();
  });

  describe('encryptSensitiveData', () => {
    it('should encrypt data successfully', async () => {
      const result = await encryptionService.encryptSensitiveData(testData, testOrgId);
      
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('iv');
      expect(result).toHaveProperty('tag');
      expect(result).toHaveProperty('algorithm');
      expect(result.algorithm).toBe('aes-256-gcm');
      expect(result.data).not.toBe(testData);
      expect(result.data.length).toBeGreaterThan(0);
    });

    it('should produce different encrypted data for same input', async () => {
      const result1 = await encryptionService.encryptSensitiveData(testData, testOrgId);
      const result2 = await encryptionService.encryptSensitiveData(testData, testOrgId);
      
      expect(result1.data).not.toBe(result2.data);
      expect(result1.iv).not.toBe(result2.iv);
    });

    it('should produce different encrypted data for different organizations', async () => {
      const result1 = await encryptionService.encryptSensitiveData(testData, 'org-1');
      const result2 = await encryptionService.encryptSensitiveData(testData, 'org-2');
      
      expect(result1.data).not.toBe(result2.data);
    });
  });

  describe('decryptSensitiveData', () => {
    it('should decrypt data successfully', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      const decrypted = await encryptionService.decryptSensitiveData(encrypted, testOrgId);
      
      expect(decrypted).toBe(testData);
    });

    it('should fail to decrypt with wrong organization ID', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      
      await expect(
        encryptionService.decryptSensitiveData(encrypted, 'wrong-org-id')
      ).rejects.toThrow('Failed to decrypt sensitive data');
    });

    it('should fail to decrypt with tampered data', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      encrypted.data = encrypted.data.slice(0, -2) + 'xx'; // Tamper with data
      
      await expect(
        encryptionService.decryptSensitiveData(encrypted, testOrgId)
      ).rejects.toThrow('Failed to decrypt sensitive data');
    });

    it('should fail to decrypt with tampered tag', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      encrypted.tag = encrypted.tag.slice(0, -2) + 'xx'; // Tamper with tag
      
      await expect(
        encryptionService.decryptSensitiveData(encrypted, testOrgId)
      ).rejects.toThrow('Failed to decrypt sensitive data');
    });
  });

  describe('rotateEncryption', () => {
    it('should rotate encryption successfully', async () => {
      const originalEncrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      const rotatedEncrypted = await encryptionService.rotateEncryption(originalEncrypted, testOrgId);
      
      // Should be different encrypted data
      expect(rotatedEncrypted.data).not.toBe(originalEncrypted.data);
      expect(rotatedEncrypted.iv).not.toBe(originalEncrypted.iv);
      
      // But should decrypt to same value
      const decrypted = await encryptionService.decryptSensitiveData(rotatedEncrypted, testOrgId);
      expect(decrypted).toBe(testData);
    });
  });

  describe('security properties', () => {
    it('should use strong encryption algorithm', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      expect(encrypted.algorithm).toBe('aes-256-gcm');
    });

    it('should include authentication tag', async () => {
      const encrypted = await encryptionService.encryptSensitiveData(testData, testOrgId);
      expect(encrypted.tag).toBeDefined();
      expect(encrypted.tag.length).toBeGreaterThan(0);
    });

    it('should use unique IV for each encryption', async () => {
      const results = await Promise.all([
        encryptionService.encryptSensitiveData(testData, testOrgId),
        encryptionService.encryptSensitiveData(testData, testOrgId),
        encryptionService.encryptSensitiveData(testData, testOrgId)
      ]);
      
      const ivs = results.map(r => r.iv);
      const uniqueIvs = new Set(ivs);
      expect(uniqueIvs.size).toBe(ivs.length);
    });
  });
});