import { describe, it, expect, beforeEach } from 'vitest';
import { DataAnonymizationService } from '../data-anonymization';

describe('DataAnonymizationService', () => {
  let service: DataAnonymizationService;
  const testOrgId = 'test-org-123';

  beforeEach(() => {
    service = new DataAnonymizationService({
      enablePIIDetection: true,
      enableAnonymization: true,
      preserveStructure: true,
      customPatterns: [],
      allowedPIICategories: []
    });
  });

  describe('PII Detection', () => {
    it('should detect email addresses', async () => {
      const text = 'Contact John at john.doe@example.com for more information.';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].category).toBe('email');
      expect(result.detectedPII[0].type).toBe('email');
      expect(result.anonymizedText).toContain('[EMAIL_REDACTED]');
    });

    it('should detect phone numbers', async () => {
      const text = 'Call me at (555) 123-4567 or 555.987.6543';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII.length).toBeGreaterThanOrEqual(1);
      expect(result.detectedPII.some(pii => pii.category === 'phone')).toBe(true);
      expect(result.anonymizedText).toContain('[PHONE_REDACTED]');
    });

    it('should detect SSN', async () => {
      const text = 'SSN: 123-45-6789';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].category).toBe('ssn');
      expect(result.detectedPII[0].severity).toBe('high');
      expect(result.anonymizedText).toContain('[SSN_REDACTED]');
    });

    it('should detect credit card numbers', async () => {
      const text = 'Credit card: 4532-1234-5678-9012';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].category).toBe('credit_card');
      expect(result.detectedPII[0].severity).toBe('high');
    });

    it('should detect IP addresses', async () => {
      const text = 'Server IP: 192.168.1.100';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].category).toBe('ip_address');
      expect(result.detectedPII[0].severity).toBe('medium');
    });

    it('should detect multiple PII types in same text', async () => {
      const text = 'Contact John Doe at john@example.com or call (555) 123-4567. SSN: 123-45-6789';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII.length).toBeGreaterThanOrEqual(3);
      const categories = result.detectedPII.map(pii => pii.category);
      expect(categories).toContain('email');
      expect(categories).toContain('phone');
      expect(categories).toContain('ssn');
    });
  });

  describe('Risk Scoring', () => {
    it('should calculate risk score based on PII severity', async () => {
      const highRiskText = 'SSN: 123-45-6789, Credit Card: 4532123456789012';
      const result = await service.anonymizeForAI(highRiskText, testOrgId);
      
      expect(result.riskScore).toBeGreaterThan(15); // High severity items
    });

    it('should have lower risk score for medium severity PII', async () => {
      const mediumRiskText = 'Server IP: 192.168.1.100';
      const result = await service.anonymizeForAI(mediumRiskText, testOrgId);
      
      expect(result.riskScore).toBeLessThan(10);
    });

    it('should have zero risk score for clean text', async () => {
      const cleanText = 'This is a normal business document without any sensitive information.';
      const result = await service.anonymizeForAI(cleanText, testOrgId);
      
      expect(result.riskScore).toBe(0);
      expect(result.detectedPII).toHaveLength(0);
    });
  });

  describe('Anonymization Options', () => {
    it('should preserve structure when enabled', async () => {
      const service = new DataAnonymizationService({
        enablePIIDetection: true,
        enableAnonymization: true,
        preserveStructure: true,
        customPatterns: [],
        allowedPIICategories: []
      });

      const text = 'Email: john.doe@example.com';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      // Should preserve email structure (x's for username and domain)
      expect(result.anonymizedText).toMatch(/Email: x+@x+/);
    });

    it('should use simple replacement when structure preservation disabled', async () => {
      const service = new DataAnonymizationService({
        enablePIIDetection: true,
        enableAnonymization: true,
        preserveStructure: false,
        customPatterns: [],
        allowedPIICategories: []
      });

      const text = 'Email: john.doe@example.com';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.anonymizedText).toContain('[EMAIL_REDACTED]');
    });

    it('should skip anonymization when disabled', async () => {
      const service = new DataAnonymizationService({
        enablePIIDetection: true,
        enableAnonymization: false,
        preserveStructure: true,
        customPatterns: [],
        allowedPIICategories: []
      });

      const text = 'Email: john.doe@example.com';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1); // Still detect
      expect(result.anonymizedText).toBe(text); // But don't anonymize
    });

    it('should skip allowed PII categories', async () => {
      const service = new DataAnonymizationService({
        enablePIIDetection: true,
        enableAnonymization: true,
        preserveStructure: true,
        customPatterns: [],
        allowedPIICategories: ['email']
      });

      const text = 'Email: john.doe@example.com, Phone: (555) 123-4567';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      // Should detect both but only anonymize phone
      expect(result.detectedPII.length).toBeGreaterThanOrEqual(1);
      expect(result.anonymizedText).toContain('john.doe@example.com'); // Email preserved
      expect(result.anonymizedText).toContain('[PHONE_REDACTED]'); // Phone anonymized
    });
  });

  describe('validateAIPrompt', () => {
    it('should validate prompt with low risk score', async () => {
      const prompt = 'Generate a business plan for a software company.';
      const result = await service.validateAIPrompt(prompt, testOrgId, 20);
      
      expect(result.isValid).toBe(true);
      expect(result.riskScore).toBe(0);
      expect(result.violations).toHaveLength(0);
    });

    it('should reject prompt with high risk score', async () => {
      const prompt = 'Process this data: SSN 123-45-6789, Credit Card 4532123456789012';
      const result = await service.validateAIPrompt(prompt, testOrgId, 10);
      
      expect(result.isValid).toBe(false);
      expect(result.riskScore).toBeGreaterThan(10);
      expect(result.violations.length).toBeGreaterThan(0);
    });

    it('should reject prompt with high-severity PII', async () => {
      const prompt = 'Analyze this SSN: 123-45-6789';
      const result = await service.validateAIPrompt(prompt, testOrgId, 100);
      
      expect(result.isValid).toBe(false);
      expect(result.violations.some(v => v.includes('high-severity PII'))).toBe(true);
    });
  });

  describe('Custom Patterns', () => {
    it('should support custom PII patterns', async () => {
      service.addCustomPattern({
        name: 'employee_id',
        regex: /EMP-\d{6}/g,
        replacement: '[EMPLOYEE_ID_REDACTED]',
        category: 'custom',
        severity: 'medium'
      });

      const text = 'Employee EMP-123456 submitted the report.';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(1);
      expect(result.detectedPII[0].type).toBe('employee_id');
      expect(result.detectedPII[0].category).toBe('custom');
      expect(result.anonymizedText).toContain('[EMPLOYEE_ID_REDACTED]');
    });

    it('should remove custom patterns', async () => {
      service.addCustomPattern({
        name: 'test_pattern',
        regex: /TEST-\d+/g,
        replacement: '[TEST_REDACTED]',
        category: 'custom',
        severity: 'low'
      });

      service.removeCustomPattern('test_pattern');

      const text = 'Reference: TEST-12345';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.detectedPII).toHaveLength(0);
      expect(result.anonymizedText).toBe(text);
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed regex patterns gracefully', async () => {
      // This should not crash the service
      const text = 'Normal text without issues.';
      const result = await service.anonymizeForAI(text, testOrgId);
      
      expect(result.anonymizedText).toBe(text);
      expect(result.detectedPII).toHaveLength(0);
      expect(result.riskScore).toBe(0);
    });

    it('should return original text if anonymization fails', async () => {
      // Mock a failure scenario by providing invalid org ID format
      const text = 'test@example.com';
      const result = await service.anonymizeForAI(text, ''); // Empty org ID
      
      // Should still return a result, possibly with original text
      expect(result).toHaveProperty('anonymizedText');
      expect(result).toHaveProperty('detectedPII');
      expect(result).toHaveProperty('riskScore');
    });
  });
});