import { describe, it, expect } from 'vitest';
import { 
  createOrganizationSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  getMembersQuerySchema
} from '../validation.js';

describe('Organization Validation', () => {
  describe('createOrganizationSchema', () => {
    it('should validate valid organization data', () => {
      const validData = { name: 'Test Organization' };
      const result = createOrganizationSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject empty name', () => {
      expect(() => createOrganizationSchema.parse({ name: '' }))
        .toThrow();
    });

    it('should reject name that is too long', () => {
      const longName = 'a'.repeat(101);
      expect(() => createOrganizationSchema.parse({ name: longName }))
        .toThrow();
    });

    it('should trim whitespace from name', () => {
      const result = createOrganizationSchema.parse({ name: '  Test Org  ' });
      expect(result.name).toBe('Test Org');
    });
  });

  describe('inviteMemberSchema', () => {
    it('should validate valid member invitation', () => {
      const validData = {
        email: 'test@example.com',
        name: 'Test User',
        role: 'MEMBER' as const
      };
      const result = inviteMemberSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject invalid email', () => {
      expect(() => inviteMemberSchema.parse({
        email: 'invalid-email',
        name: 'Test User',
        role: 'MEMBER'
      })).toThrow();
    });

    it('should default role to MEMBER', () => {
      const data = {
        email: 'test@example.com',
        name: 'Test User'
      };
      const result = inviteMemberSchema.parse(data);
      expect(result.role).toBe('MEMBER');
    });

    it('should convert email to lowercase', () => {
      const data = {
        email: 'TEST@EXAMPLE.COM',
        name: 'Test User',
        role: 'MEMBER' as const
      };
      const result = inviteMemberSchema.parse(data);
      expect(result.email).toBe('test@example.com');
    });
  });

  describe('updateMemberRoleSchema', () => {
    it('should validate valid role', () => {
      const result = updateMemberRoleSchema.parse({ role: 'ADMIN' });
      expect(result.role).toBe('ADMIN');
    });

    it('should reject invalid role', () => {
      expect(() => updateMemberRoleSchema.parse({ role: 'INVALID' }))
        .toThrow();
    });
  });

  describe('getMembersQuerySchema', () => {
    it('should apply defaults', () => {
      const result = getMembersQuerySchema.parse({});
      expect(result).toEqual({
        limit: 20,
        offset: 0
      });
    });

    it('should validate query parameters', () => {
      const result = getMembersQuerySchema.parse({
        limit: '10',
        offset: '5',
        role: 'ADMIN'
      });
      expect(result).toEqual({
        limit: 10,
        offset: 5,
        role: 'ADMIN'
      });
    });

    it('should reject invalid limit', () => {
      expect(() => getMembersQuerySchema.parse({ limit: '0' }))
        .toThrow();
    });

    it('should reject limit over 100', () => {
      expect(() => getMembersQuerySchema.parse({ limit: '101' }))
        .toThrow();
    });
  });
});
