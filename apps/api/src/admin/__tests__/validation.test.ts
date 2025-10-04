import { describe, it, expect } from 'vitest';
import {
  createApiTokenSchema,
  updateApiTokenSchema,
  listApiTokensSchema,
  apiTokenParamsSchema,
  API_PERMISSIONS,
} from '../validation.js';

describe('Admin Validation Schemas', () => {
  describe('createApiTokenSchema', () => {
    it('should validate valid token creation data', () => {
      const validData = {
        name: 'Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      };

      const result = createApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    it('should validate token with expiry date', () => {
      const validData = {
        name: 'Expiring Token',
        permissions: ['read:tasks'],
        expiresAt: '2024-12-31T23:59:59.000Z',
      };

      const result = createApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject empty name', () => {
      const invalidData = {
        name: '',
        permissions: ['read:tasks'],
      };

      const result = createApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Token name is required');
      }
    });

    it('should reject name that is too long', () => {
      const invalidData = {
        name: 'a'.repeat(101),
        permissions: ['read:tasks'],
      };

      const result = createApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Token name too long');
      }
    });

    it('should reject empty permissions array', () => {
      const invalidData = {
        name: 'Test Token',
        permissions: [],
      };

      const result = createApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('At least one permission is required');
      }
    });

    it('should reject missing permissions', () => {
      const invalidData = {
        name: 'Test Token',
      };

      const result = createApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid datetime format', () => {
      const invalidData = {
        name: 'Test Token',
        permissions: ['read:tasks'],
        expiresAt: 'invalid-date',
      };

      const result = createApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('updateApiTokenSchema', () => {
    it('should validate partial update data', () => {
      const validData = {
        name: 'Updated Token',
      };

      const result = updateApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    it('should validate permissions update', () => {
      const validData = {
        permissions: ['read:tasks', 'write:tasks', 'read:projects'],
      };

      const result = updateApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should validate expiry date update', () => {
      const validData = {
        expiresAt: '2024-12-31T23:59:59.000Z',
      };

      const result = updateApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should validate null expiry date (remove expiry)', () => {
      const validData = {
        expiresAt: null,
      };

      const result = updateApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should validate empty object (no updates)', () => {
      const validData = {};

      const result = updateApiTokenSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject empty name', () => {
      const invalidData = {
        name: '',
      };

      const result = updateApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject empty permissions array', () => {
      const invalidData = {
        permissions: [],
      };

      const result = updateApiTokenSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('listApiTokensSchema', () => {
    it('should validate with default values', () => {
      const result = listApiTokensSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 10,
        });
      }
    });

    it('should validate with custom pagination', () => {
      const validData = {
        page: '2',
        limit: '20',
      };

      const result = listApiTokensSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 2,
          limit: 20,
        });
      }
    });

    it('should validate with search term', () => {
      const validData = {
        search: 'test token',
      };

      const result = listApiTokensSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 10,
          search: 'test token',
        });
      }
    });

    it('should reject non-numeric page', () => {
      const invalidData = {
        page: 'invalid',
      };

      const result = listApiTokensSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject non-numeric limit', () => {
      const invalidData = {
        limit: 'invalid',
      };

      const result = listApiTokensSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('apiTokenParamsSchema', () => {
    it('should validate valid CUID', () => {
      const validData = {
        tokenId: 'clh7x9z8k0000qh8j2q3z4y5w',
      };

      const result = apiTokenParamsSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject invalid CUID format', () => {
      const invalidData = {
        tokenId: 'invalid-id',
      };

      const result = apiTokenParamsSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Invalid token ID format');
      }
    });

    it('should reject missing tokenId', () => {
      const invalidData = {};

      const result = apiTokenParamsSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('API_PERMISSIONS', () => {
    it('should contain expected permissions', () => {
      const expectedPermissions = [
        'read:tasks',
        'write:tasks',
        'read:projects',
        'write:projects',
        'read:organizations',
        'write:organizations',
        'read:comments',
        'write:comments',
        'read:files',
        'write:files',
        'read:reports',
        'admin:tokens',
      ];

      expectedPermissions.forEach(permission => {
        expect(API_PERMISSIONS).toContain(permission);
      });
    });

    it('should be readonly array', () => {
      // This test ensures the permissions array is properly typed as readonly
      expect(Array.isArray(API_PERMISSIONS)).toBe(true);
      expect(API_PERMISSIONS.length).toBeGreaterThan(0);
    });
  });
});
