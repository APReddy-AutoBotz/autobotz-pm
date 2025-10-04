import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { 
  requireAuth, 
  requireOrgAccess, 
  requireAdmin, 
  requireMember,
  requireRole,
  requireSelfAccess,
  requireAuthAndOrg
} from '../middleware.js';
import { generateToken } from '../utils.js';
import type { UserRole } from '@autobotz-pm/types';

describe('Middleware Integration Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
  });

  describe('requireAuth integration', () => {
    it('should protect routes with authentication', async () => {
      app.get('/protected', requireAuth, (req, res) => {
        res.json({ message: 'Access granted', user: req.user });
      });

      // Test without token
      const response1 = await request(app)
        .get('/protected');

      expect(response1.status).toBe(401);
      expect(response1.body.error.code).toBe('UNAUTHORIZED');

      // Test with valid token
      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token } = generateToken(mockUser);

      const response2 = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);

      expect(response2.status).toBe(200);
      expect(response2.body.message).toBe('Access granted');
      expect(response2.body.user).toEqual(mockUser);
    });
  });

  describe('requireOrgAccess integration', () => {
    it('should enforce organization scoping', async () => {
      app.get('/org/:orgId/data', requireAuth, requireOrgAccess, (req, res) => {
        res.json({ message: 'Organization data', orgId: req.params.orgId });
      });

      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token } = generateToken(mockUser);

      // Test access to own organization
      const response1 = await request(app)
        .get('/org/org123/data')
        .set('Authorization', `Bearer ${token}`);

      expect(response1.status).toBe(200);
      expect(response1.body.message).toBe('Organization data');

      // Test access to different organization
      const response2 = await request(app)
        .get('/org/different-org/data')
        .set('Authorization', `Bearer ${token}`);

      expect(response2.status).toBe(403);
      expect(response2.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('requireAdmin integration', () => {
    it('should enforce admin role requirement', async () => {
      app.get('/admin/settings', requireAuth, requireAdmin, (_req, res) => {
        res.json({ message: 'Admin settings' });
      });

      // Test with member user
      const memberUser = {
        userId: 'user123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token: memberToken } = generateToken(memberUser);

      const response1 = await request(app)
        .get('/admin/settings')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response1.status).toBe(403);
      expect(response1.body.error.code).toBe('FORBIDDEN');

      // Test with admin user
      const adminUser = {
        userId: 'admin123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      const { token: adminToken } = generateToken(adminUser);

      const response2 = await request(app)
        .get('/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response2.status).toBe(200);
      expect(response2.body.message).toBe('Admin settings');
    });
  });

  describe('requireMember integration', () => {
    it('should allow admin and member access', async () => {
      app.post('/projects', requireAuth, requireMember, (_req, res) => {
        res.json({ message: 'Project created' });
      });

      // Test with viewer user (should fail)
      const viewerUser = {
        userId: 'viewer123',
        email: 'viewer@example.com',
        orgId: 'org123',
        role: UserRole.VIEWER
      };

      const { token: viewerToken } = generateToken(viewerUser);

      const response1 = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ name: 'Test Project' });

      expect(response1.status).toBe(403);
      expect(response1.body.error.code).toBe('FORBIDDEN');

      // Test with member user (should succeed)
      const memberUser = {
        userId: 'member123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token: memberToken } = generateToken(memberUser);

      const response2 = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Test Project' });

      expect(response2.status).toBe(200);
      expect(response2.body.message).toBe('Project created');

      // Test with admin user (should succeed)
      const adminUser = {
        userId: 'admin123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      const { token: adminToken } = generateToken(adminUser);

      const response3 = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test Project' });

      expect(response3.status).toBe(200);
      expect(response3.body.message).toBe('Project created');
    });
  });

  describe('requireRole integration', () => {
    it('should enforce specific role requirements', async () => {
      app.get('/reports', requireAuth, requireRole(UserRole.ADMIN, UserRole.MEMBER), (_req, res) => {
        res.json({ message: 'Reports data' });
      });

      // Test with viewer user (should fail)
      const viewerUser = {
        userId: 'viewer123',
        email: 'viewer@example.com',
        orgId: 'org123',
        role: UserRole.VIEWER
      };

      const { token: viewerToken } = generateToken(viewerUser);

      const response1 = await request(app)
        .get('/reports')
        .set('Authorization', `Bearer ${viewerToken}`);

      expect(response1.status).toBe(403);
      expect(response1.body.error.code).toBe('FORBIDDEN');
      expect(response1.body.error.message).toContain('Required roles: ADMIN, MEMBER');

      // Test with member user (should succeed)
      const memberUser = {
        userId: 'member123',
        email: 'member@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token: memberToken } = generateToken(memberUser);

      const response2 = await request(app)
        .get('/reports')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(response2.status).toBe(200);
      expect(response2.body.message).toBe('Reports data');
    });
  });

  describe('requireSelfAccess integration', () => {
    it('should enforce user resource access control', async () => {
      app.get('/users/:userId/profile', requireAuth, requireSelfAccess, (req, res) => {
        res.json({ message: 'User profile', userId: req.params.userId });
      });

      const user1 = {
        userId: 'user123',
        email: 'user1@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token: user1Token } = generateToken(user1);

      // Test access to own profile (should succeed)
      const response1 = await request(app)
        .get('/users/user123/profile')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response1.status).toBe(200);
      expect(response1.body.message).toBe('User profile');

      // Test access to different user's profile (should fail)
      const response2 = await request(app)
        .get('/users/different-user/profile')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response2.status).toBe(403);
      expect(response2.body.error.code).toBe('FORBIDDEN');

      // Test admin access to any user's profile (should succeed)
      const adminUser = {
        userId: 'admin123',
        email: 'admin@example.com',
        orgId: 'org123',
        role: UserRole.ADMIN
      };

      const { token: adminToken } = generateToken(adminUser);

      const response3 = await request(app)
        .get('/users/different-user/profile')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response3.status).toBe(200);
      expect(response3.body.message).toBe('User profile');
    });
  });

  describe('requireAuthAndOrg integration', () => {
    it('should combine authentication and organization scoping', async () => {
      app.get('/org-data/:orgId', requireAuthAndOrg, (req, res) => {
        res.json({ message: 'Organization data', orgId: req.params.orgId });
      });

      const mockUser = {
        userId: 'user123',
        email: 'test@example.com',
        orgId: 'org123',
        role: UserRole.MEMBER
      };

      const { token } = generateToken(mockUser);

      // Test without token (should fail at auth step)
      const response1 = await request(app)
        .get('/org-data/org123');

      expect(response1.status).toBe(401);
      expect(response1.body.error.code).toBe('UNAUTHORIZED');

      // Test with token but wrong org (should fail at org step)
      const response2 = await request(app)
        .get('/org-data/different-org')
        .set('Authorization', `Bearer ${token}`);

      expect(response2.status).toBe(403);
      expect(response2.body.error.code).toBe('FORBIDDEN');

      // Test with token and correct org (should succeed)
      const response3 = await request(app)
        .get('/org-data/org123')
        .set('Authorization', `Bearer ${token}`);

      expect(response3.status).toBe(200);
      expect(response3.body.message).toBe('Organization data');
    });
  });
});
