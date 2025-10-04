import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAdminRoutes } from '../routes.js';
import type { UserRole } from '@autobotz-pm/types';

// Mock middleware
vi.mock('../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = {
      userId: 'user-123',
      orgId: 'org-123',
      role: UserRole.ADMIN,
    };
    next();
  },
  requireAdmin: (req: any, res: any, next: any) => next(),
}));

// Mock validation middleware
vi.mock('../middleware/validation.js', () => ({
  validateRequest: () => (req: any, res: any, next: any) => next(),
}));

describe('Admin Routes', () => {
  let app: express.Application;
  let prisma: PrismaClient;

  beforeEach(async () => {
    prisma = new PrismaClient();
    app = express();
    app.use(express.json());
    app.use('/admin', createAdminRoutes(prisma));

    // Clean up database
    await prisma.apiToken.deleteMany();
    await prisma.organization.deleteMany();

    // Create test organization
    await prisma.organization.create({
      data: {
        id: 'org-123',
        name: 'Test Organization',
      },
    });
  });

  afterEach(async () => {
    await prisma.apiToken.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /admin/tokens', () => {
    it('should create a new API token', async () => {
      const tokenData = {
        name: 'Test Token',
        permissions: ['read:tasks', 'write:tasks'],
      };

      const response = await request(app)
        .post('/admin/tokens')
        .send(tokenData)
        .expect(201);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          name: 'Test Token',
          permissions: ['read:tasks', 'write:tasks'],
        },
        message: expect.stringContaining('created successfully'),
      });

      expect(response.body.data.token).toMatch(/^apm_[a-f0-9]{64}$/);
      expect(response.body.data.id).toBeDefined();
    });

    it('should create token with expiry date', async () => {
      const expiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const tokenData = {
        name: 'Expiring Token',
        permissions: ['read:tasks'],
        expiresAt: expiryDate.toISOString(),
      };

      const response = await request(app)
        .post('/admin/tokens')
        .send(tokenData)
        .expect(201);

      expect(response.body.data.expiresAt).toBe(expiryDate.toISOString());
    });

    it('should reject invalid permissions', async () => {
      const tokenData = {
        name: 'Invalid Token',
        permissions: ['invalid:permission'],
      };

      const response = await request(app)
        .post('/admin/tokens')
        .send(tokenData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_PERMISSIONS');
    });
  });

  describe('GET /admin/tokens', () => {
    beforeEach(async () => {
      // Create test tokens
      await prisma.apiToken.createMany({
        data: [
          {
            name: 'Token 1',
            token: 'apm_token1',
            permissions: JSON.stringify(['read:tasks']),
            orgId: 'org-123',
          },
          {
            name: 'Token 2',
            token: 'apm_token2',
            permissions: JSON.stringify(['write:tasks']),
            orgId: 'org-123',
          },
          {
            name: 'Search Token',
            token: 'apm_search',
            permissions: JSON.stringify(['read:projects']),
            orgId: 'org-123',
          },
        ],
      });
    });

    it('should list tokens with pagination', async () => {
      const response = await request(app)
        .get('/admin/tokens?page=1&limit=2')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          tokens: expect.arrayContaining([
            expect.objectContaining({
              name: expect.any(String),
              permissions: expect.any(Array),
            }),
          ]),
          pagination: {
            page: 1,
            limit: 2,
            total: 3,
            pages: 2,
          },
        },
      });

      expect(response.body.data.tokens).toHaveLength(2);
      
      // Should not include token values
      response.body.data.tokens.forEach((token: any) => {
        expect(token).not.toHaveProperty('token');
      });
    });

    it('should search tokens by name', async () => {
      const response = await request(app)
        .get('/admin/tokens?search=Search')
        .expect(200);

      expect(response.body.data.tokens).toHaveLength(1);
      expect(response.body.data.tokens[0].name).toBe('Search Token');
    });
  });

  describe('GET /admin/tokens/:tokenId', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await prisma.apiToken.create({
        data: {
          name: 'Get Test Token',
          token: 'apm_gettest',
          permissions: JSON.stringify(['read:tasks', 'write:tasks']),
          orgId: 'org-123',
        },
      });
      tokenId = token.id;
    });

    it('should get token by ID', async () => {
      const response = await request(app)
        .get(`/admin/tokens/${tokenId}`)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          id: tokenId,
          name: 'Get Test Token',
          permissions: ['read:tasks', 'write:tasks'],
        },
      });

      expect(response.body.data).not.toHaveProperty('token');
    });

    it('should return 404 for non-existent token', async () => {
      const response = await request(app)
        .get('/admin/tokens/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('TOKEN_NOT_FOUND');
    });
  });

  describe('PUT /admin/tokens/:tokenId', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await prisma.apiToken.create({
        data: {
          name: 'Update Test Token',
          token: 'apm_updatetest',
          permissions: JSON.stringify(['read:tasks']),
          orgId: 'org-123',
        },
      });
      tokenId = token.id;
    });

    it('should update token name', async () => {
      const updateData = {
        name: 'Updated Token Name',
      };

      const response = await request(app)
        .put(`/admin/tokens/${tokenId}`)
        .send(updateData)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          name: 'Updated Token Name',
        },
        message: expect.stringContaining('updated successfully'),
      });
    });

    it('should update token permissions', async () => {
      const updateData = {
        permissions: ['read:tasks', 'write:tasks', 'read:projects'],
      };

      const response = await request(app)
        .put(`/admin/tokens/${tokenId}`)
        .send(updateData)
        .expect(200);

      expect(response.body.data.permissions).toEqual([
        'read:tasks',
        'write:tasks',
        'read:projects',
      ]);
    });

    it('should reject invalid permissions', async () => {
      const updateData = {
        permissions: ['invalid:permission'],
      };

      const response = await request(app)
        .put(`/admin/tokens/${tokenId}`)
        .send(updateData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_PERMISSIONS');
    });

    it('should return 404 for non-existent token', async () => {
      const response = await request(app)
        .put('/admin/tokens/non-existent-id')
        .send({ name: 'New Name' })
        .expect(404);

      expect(response.body.error.code).toBe('TOKEN_NOT_FOUND');
    });
  });

  describe('DELETE /admin/tokens/:tokenId', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await prisma.apiToken.create({
        data: {
          name: 'Delete Test Token',
          token: 'apm_deletetest',
          permissions: JSON.stringify(['read:tasks']),
          orgId: 'org-123',
        },
      });
      tokenId = token.id;
    });

    it('should delete token successfully', async () => {
      const response = await request(app)
        .delete(`/admin/tokens/${tokenId}`)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('deleted successfully'),
      });

      // Verify token is deleted
      const getResponse = await request(app)
        .get(`/admin/tokens/${tokenId}`)
        .expect(404);
    });

    it('should return 404 for non-existent token', async () => {
      const response = await request(app)
        .delete('/admin/tokens/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('TOKEN_NOT_FOUND');
    });
  });

  describe('GET /admin/tokens/:tokenId/usage', () => {
    let tokenId: string;

    beforeEach(async () => {
      const token = await prisma.apiToken.create({
        data: {
          name: 'Usage Test Token',
          token: 'apm_usagetest',
          permissions: JSON.stringify(['read:tasks']),
          orgId: 'org-123',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        },
      });
      tokenId = token.id;
    });

    it('should return usage statistics', async () => {
      const response = await request(app)
        .get(`/admin/tokens/${tokenId}/usage`)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          id: tokenId,
          name: 'Usage Test Token',
          usage: {
            daysSinceCreated: 0,
            daysSinceLastUsed: null,
            isExpired: false,
            hasBeenUsed: false,
            daysUntilExpiry: expect.any(Number),
          },
        },
      });

      expect(response.body.data.usage.daysUntilExpiry).toBeGreaterThan(25);
    });

    it('should return 404 for non-existent token', async () => {
      const response = await request(app)
        .get('/admin/tokens/non-existent-id/usage')
        .expect(404);

      expect(response.body.error.code).toBe('TOKEN_NOT_FOUND');
    });
  });

  describe('GET /admin/permissions', () => {
    it('should return available permissions', async () => {
      const response = await request(app)
        .get('/admin/permissions')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          permissions: expect.arrayContaining([
            'read:tasks',
            'write:tasks',
            'read:projects',
            'write:projects',
            'admin:tokens',
          ]),
          descriptions: expect.objectContaining({
            'read:tasks': expect.any(String),
            'write:tasks': expect.any(String),
            'admin:tokens': expect.any(String),
          }),
        },
      });
    });
  });
});
