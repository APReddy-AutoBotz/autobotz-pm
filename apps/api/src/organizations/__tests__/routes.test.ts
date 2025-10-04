import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import organizationRoutes from '../routes.js';
import { organizationService } from '../service.js';

// Mock the service
vi.mock('../service.js');

// Mock auth middleware
vi.mock('../../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { userId: 'user1', orgId: 'org1', role: 'ADMIN' };
    next();
  },
  requireAdmin: (req: any, res: any, next: any) => next(),
  requireOrgAccess: (req: any, res: any, next: any) => next(),
}));

const app = express();
app.use(express.json());
app.use('/organizations', organizationRoutes);

describe('Organization Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('POST /organizations', () => {
    it('should create organization successfully', async () => {
      const orgData = { name: 'Test Org' };
      const mockOrg = { id: 'org1', name: 'Test Org', createdAt: new Date(), updatedAt: new Date() };

      vi.mocked(organizationService.createOrganization).mockResolvedValue(mockOrg);

      const response = await request(app)
        .post('/organizations')
        .send(orgData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual(mockOrg);
      expect(organizationService.createOrganization).toHaveBeenCalledWith(orgData, 'user1');
    });

    it('should return 400 for invalid data', async () => {
      const response = await request(app)
        .post('/organizations')
        .send({ name: '' }); // Invalid empty name

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /organizations/:orgId', () => {
    it('should get organization successfully', async () => {
      const mockOrg = {
        id: 'org1',
        name: 'Test Org',
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { users: 5, projects: 3 }
      };

      vi.mocked(organizationService.getOrganization).mockResolvedValue(mockOrg);

      const response = await request(app)
        .get('/organizations/org1');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockOrg);
      expect(organizationService.getOrganization).toHaveBeenCalledWith('org1', 'org1');
    });

    it('should return 404 when organization not found', async () => {
      vi.mocked(organizationService.getOrganization).mockRejectedValue(new Error('Organization not found'));

      const response = await request(app)
        .get('/organizations/org1');

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 403 when access denied', async () => {
      vi.mocked(organizationService.getOrganization).mockRejectedValue(new Error('Access denied to this organization'));

      const response = await request(app)
        .get('/organizations/org1');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('PUT /organizations/:orgId', () => {
    it('should update organization successfully', async () => {
      const updateData = { name: 'Updated Org' };
      const mockOrg = { id: 'org1', name: 'Updated Org', createdAt: new Date(), updatedAt: new Date() };

      vi.mocked(organizationService.updateOrganization).mockResolvedValue(mockOrg);

      const response = await request(app)
        .put('/organizations/org1')
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockOrg);
      expect(organizationService.updateOrganization).toHaveBeenCalledWith('org1', updateData, 'org1');
    });

    it('should return 403 when access denied', async () => {
      vi.mocked(organizationService.updateOrganization).mockRejectedValue(new Error('Access denied to this organization'));

      const response = await request(app)
        .put('/organizations/org1')
        .send({ name: 'Updated Org' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('DELETE /organizations/:orgId', () => {
    it('should delete organization successfully', async () => {
      vi.mocked(organizationService.deleteOrganization).mockResolvedValue({ success: true });

      const response = await request(app)
        .delete('/organizations/org1');

      expect(response.status).toBe(204);
      expect(organizationService.deleteOrganization).toHaveBeenCalledWith('org1', 'org1');
    });

    it('should return 409 when organization has projects', async () => {
      vi.mocked(organizationService.deleteOrganization).mockRejectedValue(new Error('Cannot delete organization with existing projects'));

      const response = await request(app)
        .delete('/organizations/org1');

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('GET /organizations/:orgId/members', () => {
    it('should get members successfully', async () => {
      const mockResult = {
        members: [
          { id: 'user1', email: 'user1@test.com', name: 'User 1', role: 'ADMIN', createdAt: new Date(), updatedAt: new Date() }
        ],
        pagination: { total: 1, limit: 20, offset: 0, hasMore: false }
      };

      vi.mocked(organizationService.getMembers).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/organizations/org1/members');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockResult);
      expect(organizationService.getMembers).toHaveBeenCalledWith('org1', { limit: 20, offset: 0 }, 'org1');
    });

    it('should handle query parameters', async () => {
      const mockResult = {
        members: [],
        pagination: { total: 0, limit: 10, offset: 5, hasMore: false }
      };

      vi.mocked(organizationService.getMembers).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/organizations/org1/members?limit=10&offset=5&role=ADMIN');

      expect(response.status).toBe(200);
      expect(organizationService.getMembers).toHaveBeenCalledWith('org1', { limit: 10, offset: 5, role: 'ADMIN' }, 'org1');
    });
  });

  describe('POST /organizations/:orgId/members', () => {
    it('should invite member successfully', async () => {
      const inviteData = { email: 'new@test.com', name: 'New User', role: 'MEMBER' };
      const mockResult = {
        user: { id: 'user2', email: 'new@test.com', name: 'New User', role: 'MEMBER', createdAt: new Date(), updatedAt: new Date() },
        tempPassword: 'temp123'
      };

      vi.mocked(organizationService.inviteMember).mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/organizations/org1/members')
        .send(inviteData);

      expect(response.status).toBe(201);
      expect(response.body).toEqual(mockResult);
      expect(organizationService.inviteMember).toHaveBeenCalledWith('org1', inviteData, 'org1');
    });

    it('should return 409 when user already exists', async () => {
      vi.mocked(organizationService.inviteMember).mockRejectedValue(new Error('User with this email already exists'));

      const response = await request(app)
        .post('/organizations/org1/members')
        .send({ email: 'existing@test.com', name: 'Existing User', role: 'MEMBER' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('should return 400 for invalid email', async () => {
      const response = await request(app)
        .post('/organizations/org1/members')
        .send({ email: 'invalid-email', name: 'User', role: 'MEMBER' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /organizations/:orgId/members/:userId', () => {
    it('should update member role successfully', async () => {
      const mockUser = { id: 'user2', email: 'user2@test.com', name: 'User 2', role: 'ADMIN', createdAt: new Date(), updatedAt: new Date() };

      vi.mocked(organizationService.updateMemberRole).mockResolvedValue(mockUser);

      const response = await request(app)
        .put('/organizations/org1/members/user2')
        .send({ role: 'ADMIN' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockUser);
      expect(organizationService.updateMemberRole).toHaveBeenCalledWith('org1', 'user2', { role: 'ADMIN' }, 'org1');
    });

    it('should return 403 when trying to change own role', async () => {
      const response = await request(app)
        .put('/organizations/org1/members/user1') // Same as authenticated user
        .send({ role: 'MEMBER' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
      expect(response.body.error.message).toBe('Cannot change your own role');
    });

    it('should return 404 when user not found', async () => {
      vi.mocked(organizationService.updateMemberRole).mockRejectedValue(new Error('User not found in this organization'));

      const response = await request(app)
        .put('/organizations/org1/members/user2')
        .send({ role: 'ADMIN' });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /organizations/:orgId/members/:userId', () => {
    it('should remove member successfully', async () => {
      vi.mocked(organizationService.removeMember).mockResolvedValue({ success: true });

      const response = await request(app)
        .delete('/organizations/org1/members/user2');

      expect(response.status).toBe(204);
      expect(organizationService.removeMember).toHaveBeenCalledWith('org1', 'user2', 'org1');
    });

    it('should return 403 when trying to remove self', async () => {
      const response = await request(app)
        .delete('/organizations/org1/members/user1'); // Same as authenticated user

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
      expect(response.body.error.message).toBe('Cannot remove yourself from the organization');
    });

    it('should return 409 when trying to remove last admin', async () => {
      vi.mocked(organizationService.removeMember).mockRejectedValue(new Error('Cannot remove the last admin from the organization'));

      const response = await request(app)
        .delete('/organizations/org1/members/user2');

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('PUT /organizations/:orgId/settings', () => {
    it('should update settings successfully', async () => {
      const settingsData = { name: 'Updated Org Name' };
      const mockOrg = { id: 'org1', name: 'Updated Org Name', createdAt: new Date(), updatedAt: new Date() };

      vi.mocked(organizationService.updateSettings).mockResolvedValue(mockOrg);

      const response = await request(app)
        .put('/organizations/org1/settings')
        .send(settingsData);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockOrg);
      expect(organizationService.updateSettings).toHaveBeenCalledWith('org1', settingsData, 'org1');
    });

    it('should return 403 when access denied', async () => {
      vi.mocked(organizationService.updateSettings).mockRejectedValue(new Error('Access denied to this organization'));

      const response = await request(app)
        .put('/organizations/org1/settings')
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });
});
