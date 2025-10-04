import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ApiTokenService } from '../service.js';
import type { CreateApiTokenRequest, UpdateApiTokenRequest } from '../validation.js';

describe('ApiTokenService', () => {
  let prisma: PrismaClient;
  let service: ApiTokenService;
  let testOrgId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    service = new ApiTokenService(prisma);

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      },
    });
    testOrgId = org.id;
  });

  afterEach(async () => {
    await prisma.apiToken.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('createToken', () => {
    it('should create a new API token', async () => {
      const tokenData: CreateApiTokenRequest = {
        name: 'Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      };

      const result = await service.createToken(testOrgId, tokenData);

      expect(result).toMatchObject({
        name: 'Test Token',
        permissions: ['read:tasks', 'write:tasks'],
        orgId: testOrgId,
      });
      expect(result.token).toMatch(/^apm_[a-f0-9]{64}$/);
      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeInstanceOf(Date);
    });

    it('should create token with expiry date', async () => {
      const expiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
      const tokenData: CreateApiTokenRequest = {
        name: 'Expiring Token',
        permissions: ['read:tasks'],
        expiresAt: expiryDate.toISOString(),
      };

      const result = await service.createToken(testOrgId, tokenData);

      expect(result.expiresAt).toEqual(expiryDate);
    });

    it('should generate unique tokens', async () => {
      const tokenData: CreateApiTokenRequest = {
        name: 'Token 1',
        permissions: ['read:tasks'],
      };

      const token1 = await service.createToken(testOrgId, tokenData);
      const token2 = await service.createToken(testOrgId, { ...tokenData, name: 'Token 2' });

      expect(token1.token).not.toBe(token2.token);
    });
  });

  describe('listTokens', () => {
    beforeEach(async () => {
      // Create test tokens
      await service.createToken(testOrgId, {
        name: 'Token 1',
        permissions: ['read:tasks'],
      });
      await service.createToken(testOrgId, {
        name: 'Token 2',
        permissions: ['write:tasks'],
      });
      await service.createToken(testOrgId, {
        name: 'Search Token',
        permissions: ['read:projects'],
      });
    });

    it('should list tokens with pagination', async () => {
      const result = await service.listTokens(testOrgId, {
        page: 1,
        limit: 2,
      });

      expect(result.tokens).toHaveLength(2);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        pages: 2,
      });
    });

    it('should search tokens by name', async () => {
      const result = await service.listTokens(testOrgId, {
        page: 1,
        limit: 10,
        search: 'Search',
      });

      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0].name).toBe('Search Token');
    });

    it('should not return token values in list', async () => {
      const result = await service.listTokens(testOrgId, {
        page: 1,
        limit: 10,
      });

      result.tokens.forEach(token => {
        expect(token).not.toHaveProperty('token');
      });
    });

    it('should only return tokens for the specified organization', async () => {
      // Create another organization with a token
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Org' },
      });
      await service.createToken(otherOrg.id, {
        name: 'Other Token',
        permissions: ['read:tasks'],
      });

      const result = await service.listTokens(testOrgId, {
        page: 1,
        limit: 10,
      });

      expect(result.tokens).toHaveLength(3); // Only tokens from testOrgId
      expect(result.tokens.every(token => !token.name.includes('Other'))).toBe(true);
    });
  });

  describe('getToken', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await service.createToken(testOrgId, {
        name: 'Get Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      });
      tokenId = token.id;
    });

    it('should get token by ID', async () => {
      const result = await service.getToken(testOrgId, tokenId);

      expect(result).toMatchObject({
        id: tokenId,
        name: 'Get Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      });
      expect(result).not.toHaveProperty('token'); // Should not return token value
    });

    it('should return null for non-existent token', async () => {
      const result = await service.getToken(testOrgId, 'non-existent-id');
      expect(result).toBeNull();
    });

    it('should return null for token from different organization', async () => {
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Org' },
      });

      const result = await service.getToken(otherOrg.id, tokenId);
      expect(result).toBeNull();
    });
  });

  describe('updateToken', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await service.createToken(testOrgId, {
        name: 'Update Test Token',
        permissions: ['read:tasks'],
      });
      tokenId = token.id;
    });

    it('should update token name', async () => {
      const updateData: UpdateApiTokenRequest = {
        name: 'Updated Token Name',
      };

      const result = await service.updateToken(testOrgId, tokenId, updateData);

      expect(result?.name).toBe('Updated Token Name');
    });

    it('should update token permissions', async () => {
      const updateData: UpdateApiTokenRequest = {
        permissions: ['read:tasks', 'write:tasks', 'read:projects'],
      };

      const result = await service.updateToken(testOrgId, tokenId, updateData);

      expect(result?.permissions).toEqual(['read:tasks', 'write:tasks', 'read:projects']);
    });

    it('should update token expiry', async () => {
      const expiryDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days
      const updateData: UpdateApiTokenRequest = {
        expiresAt: expiryDate.toISOString(),
      };

      const result = await service.updateToken(testOrgId, tokenId, updateData);

      expect(result?.expiresAt).toEqual(expiryDate);
    });

    it('should remove expiry date when set to null', async () => {
      // First set an expiry date
      await service.updateToken(testOrgId, tokenId, {
        expiresAt: new Date().toISOString(),
      });

      // Then remove it
      const result = await service.updateToken(testOrgId, tokenId, {
        expiresAt: null,
      });

      expect(result?.expiresAt).toBeNull();
    });

    it('should return null for non-existent token', async () => {
      const result = await service.updateToken(testOrgId, 'non-existent-id', {
        name: 'New Name',
      });
      expect(result).toBeNull();
    });
  });

  describe('deleteToken', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await service.createToken(testOrgId, {
        name: 'Delete Test Token',
        permissions: ['read:tasks'],
      });
      tokenId = token.id;
    });

    it('should delete token successfully', async () => {
      const result = await service.deleteToken(testOrgId, tokenId);
      expect(result).toBe(true);

      // Verify token is deleted
      const getResult = await service.getToken(testOrgId, tokenId);
      expect(getResult).toBeNull();
    });

    it('should return false for non-existent token', async () => {
      const result = await service.deleteToken(testOrgId, 'non-existent-id');
      expect(result).toBe(false);
    });

    it('should return false for token from different organization', async () => {
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Org' },
      });

      const result = await service.deleteToken(otherOrg.id, tokenId);
      expect(result).toBe(false);
    });
  });

  describe('validateToken', () => {
    let tokenString: string;
    let tokenId: string;

    beforeEach(async () => {
      const token = await service.createToken(testOrgId, {
        name: 'Validate Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      });
      tokenString = token.token;
      tokenId = token.id;
    });

    it('should validate valid token', async () => {
      const result = await service.validateToken(tokenString);

      expect(result).toMatchObject({
        id: tokenId,
        name: 'Validate Test Token',
        permissions: ['read:tasks', 'write:tasks'],
        orgId: testOrgId,
      });
      expect(result?.organization).toMatchObject({
        id: testOrgId,
        name: 'Test Organization',
      });
    });

    it('should update lastUsed timestamp on validation', async () => {
      const beforeValidation = new Date();
      await service.validateToken(tokenString);

      const token = await service.getToken(testOrgId, tokenId);
      expect(token?.lastUsed).toBeInstanceOf(Date);
      expect(token?.lastUsed!.getTime()).toBeGreaterThanOrEqual(beforeValidation.getTime());
    });

    it('should return null for invalid token', async () => {
      const result = await service.validateToken('invalid-token');
      expect(result).toBeNull();
    });

    it('should return null for expired token', async () => {
      // Create expired token
      const expiredToken = await service.createToken(testOrgId, {
        name: 'Expired Token',
        permissions: ['read:tasks'],
        expiresAt: new Date(Date.now() - 1000).toISOString(), // 1 second ago
      });

      const result = await service.validateToken(expiredToken.token);
      expect(result).toBeNull();
    });
  });

  describe('hasPermission', () => {
    it('should return true for existing permission', () => {
      const permissions = ['read:tasks', 'write:tasks'];
      const result = service.hasPermission(permissions, 'read:tasks');
      expect(result).toBe(true);
    });

    it('should return false for non-existing permission', () => {
      const permissions = ['read:tasks'];
      const result = service.hasPermission(permissions, 'write:tasks');
      expect(result).toBe(false);
    });
  });

  describe('getTokenUsage', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await service.createToken(testOrgId, {
        name: 'Usage Test Token',
        permissions: ['read:tasks'],
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
      });
      tokenId = token.id;
    });

    it('should return usage statistics for unused token', async () => {
      const result = await service.getTokenUsage(testOrgId, tokenId);

      expect(result?.usage).toMatchObject({
        daysSinceCreated: 0,
        daysSinceLastUsed: null,
        isExpired: false,
        hasBeenUsed: false,
      });
      expect(result?.usage.daysUntilExpiry).toBeGreaterThan(25);
    });

    it('should return usage statistics for used token', async () => {
      // Use the token
      const token = await service.getToken(testOrgId, tokenId);
      await service.validateToken((await prisma.apiToken.findUnique({ where: { id: tokenId } }))!.token);

      const result = await service.getTokenUsage(testOrgId, tokenId);

      expect(result?.usage).toMatchObject({
        daysSinceCreated: 0,
        daysSinceLastUsed: 0,
        isExpired: false,
        hasBeenUsed: true,
      });
    });

    it('should return null for non-existent token', async () => {
      const result = await service.getTokenUsage(testOrgId, 'non-existent-id');
      expect(result).toBeNull();
    });
  });
});
