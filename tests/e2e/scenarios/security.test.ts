import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app, prisma } from '../setup.js';

describe('Security E2E Tests', () => {
  let authToken: string;
  let orgId: string;
  let userId: string;
  let otherOrgToken: string;
  let otherOrgId: string;

  beforeEach(async () => {
    // Create first organization and user
    const user1Response = await request(app)
      .post('/auth/register')
      .send({
        email: 'user1@example.com',
        password: 'SecurePass123!',
        name: 'User One',
        organizationName: 'Organization One'
      });

    authToken = user1Response.body.token;
    orgId = user1Response.body.organization.id;
    userId = user1Response.body.user.id;

    // Create second organization and user
    const user2Response = await request(app)
      .post('/auth/register')
      .send({
        email: 'user2@example.com',
        password: 'SecurePass123!',
        name: 'User Two',
        organizationName: 'Organization Two'
      });

    otherOrgToken = user2Response.body.token;
    otherOrgId = user2Response.body.organization.id;
  });

  describe('Authentication Security', () => {
    it('should reject requests without authentication token', async () => {
      await request(app)
        .get('/projects')
        .expect(401);

      await request(app)
        .post('/tasks')
        .send({ title: 'Test Task' })
        .expect(401);
    });

    it('should reject requests with invalid JWT token', async () => {
      await request(app)
        .get('/projects')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      await request(app)
        .get('/projects')
        .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid')
        .expect(401);
    });

    it('should reject weak passwords during registration', async () => {
      await request(app)
        .post('/auth/register')
        .send({
          email: 'weak@example.com',
          password: '123',
          name: 'Weak User',
          organizationName: 'Weak Org'
        })
        .expect(400);

      await request(app)
        .post('/auth/register')
        .send({
          email: 'weak2@example.com',
          password: 'password',
          name: 'Weak User 2',
          organizationName: 'Weak Org 2'
        })
        .expect(400);
    });

    it('should prevent SQL injection in login attempts', async () => {
      await request(app)
        .post('/auth/login')
        .send({
          email: "admin@example.com'; DROP TABLE users; --",
          password: 'anything'
        })
        .expect(401);

      // Verify users table still exists
      const users = await prisma.user.findMany();
      expect(Array.isArray(users)).toBe(true);
    });
  });

  describe('Authorization Security', () => {
    it('should enforce organization data isolation', async () => {
      // Create project in first organization
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Org 1 Project',
          description: 'Project for organization 1'
        })
        .expect(201);

      const projectId = projectResponse.body.id;

      // User from second organization should not see first org's project
      const unauthorizedResponse = await request(app)
        .get(`/projects/${projectId}`)
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .expect(404);

      // User from second organization should not see first org's projects in list
      const projectsResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .expect(200);

      expect(projectsResponse.body).toHaveLength(0);
    });

    it('should prevent cross-organization task access', async () => {
      // Create project and task in first organization
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Secure Project',
          description: 'Project with secure tasks'
        });

      const boardResponse = await request(app)
        .post(`/projects/${projectResponse.body.id}/boards`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Secure Board',
          type: 'KANBAN'
        });

      const listsResponse = await request(app)
        .get(`/boards/${boardResponse.body.id}/lists`)
        .set('Authorization', `Bearer ${authToken}`);

      const taskResponse = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Secure Task',
          description: 'This task should not be accessible cross-org',
          listId: listsResponse.body[0].id
        });

      const taskId = taskResponse.body.id;

      // User from other organization should not access this task
      await request(app)
        .get(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .expect(404);

      await request(app)
        .patch(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .send({ title: 'Hacked Task' })
        .expect(404);

      await request(app)
        .delete(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .expect(404);
    });

    it('should prevent unauthorized file access', async () => {
      // Create task and upload file in first organization
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'File Project',
          description: 'Project for file testing'
        });

      const boardResponse = await request(app)
        .post(`/projects/${projectResponse.body.id}/boards`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'File Board',
          type: 'KANBAN'
        });

      const listsResponse = await request(app)
        .get(`/boards/${boardResponse.body.id}/lists`)
        .set('Authorization', `Bearer ${authToken}`);

      const taskResponse = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Task with File',
          listId: listsResponse.body[0].id
        });

      // Upload file
      const uploadResponse = await request(app)
        .post(`/tasks/${taskResponse.body.id}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('test file content'), 'test.txt')
        .expect(201);

      const fileId = uploadResponse.body.id;

      // User from other organization should not access this file
      await request(app)
        .get(`/files/${fileId}/download`)
        .set('Authorization', `Bearer ${otherOrgToken}`)
        .expect(404);
    });
  });

  describe('Input Validation Security', () => {
    it('should sanitize and validate all inputs', async () => {
      // Test XSS prevention in task creation
      const xssPayload = '<script>alert("xss")</script>';
      const taskResponse = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: xssPayload,
          description: `<img src="x" onerror="alert('xss')">`,
          listId: 'invalid-list-id'
        })
        .expect(400);

      // Test oversized input rejection
      const oversizedTitle = 'a'.repeat(1000);
      await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: oversizedTitle,
          listId: 'some-list-id'
        })
        .expect(400);

      // Test invalid email format
      await request(app)
        .post('/auth/register')
        .send({
          email: 'not-an-email',
          password: 'SecurePass123!',
          name: 'Test User',
          organizationName: 'Test Org'
        })
        .expect(400);
    });

    it('should prevent file upload vulnerabilities', async () => {
      // Create a task first
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Upload Project',
          description: 'Project for upload testing'
        });

      const boardResponse = await request(app)
        .post(`/projects/${projectResponse.body.id}/boards`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Upload Board',
          type: 'KANBAN'
        });

      const listsResponse = await request(app)
        .get(`/boards/${boardResponse.body.id}/lists`)
        .set('Authorization', `Bearer ${authToken}`);

      const taskResponse = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Upload Task',
          listId: listsResponse.body[0].id
        });

      // Test oversized file rejection
      const largeFile = Buffer.alloc(50 * 1024 * 1024); // 50MB
      await request(app)
        .post(`/tasks/${taskResponse.body.id}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', largeFile, 'large.txt')
        .expect(400);

      // Test executable file rejection
      const executableContent = Buffer.from('#!/bin/bash\necho "malicious"');
      await request(app)
        .post(`/tasks/${taskResponse.body.id}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', executableContent, 'malicious.sh')
        .expect(400);
    });
  });

  describe('Rate Limiting Security', () => {
    it('should rate limit authentication attempts', async () => {
      const attempts = [];
      
      // Make multiple failed login attempts
      for (let i = 0; i < 10; i++) {
        attempts.push(
          request(app)
            .post('/auth/login')
            .send({
              email: 'nonexistent@example.com',
              password: 'wrongpassword'
            })
        );
      }

      const responses = await Promise.all(attempts);
      
      // Should start getting rate limited after several attempts
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });

  describe('API Token Security', () => {
    it('should validate API token permissions', async () => {
      // Create API token with limited permissions
      const tokenResponse = await request(app)
        .post('/admin/api-tokens')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Read Only Token',
          permissions: ['read:tasks']
        })
        .expect(201);

      const apiToken = tokenResponse.body.token;

      // Should allow reading tasks
      await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${apiToken}`)
        .expect(200);

      // Should deny creating tasks
      await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${apiToken}`)
        .send({
          title: 'Unauthorized Task',
          listId: 'some-list-id'
        })
        .expect(403);
    });

    it('should handle API token revocation', async () => {
      // Create API token
      const tokenResponse = await request(app)
        .post('/admin/api-tokens')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Temporary Token',
          permissions: ['read:tasks', 'write:tasks']
        })
        .expect(201);

      const apiToken = tokenResponse.body.token;
      const tokenId = tokenResponse.body.id;

      // Token should work initially
      await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${apiToken}`)
        .expect(200);

      // Revoke token
      await request(app)
        .delete(`/admin/api-tokens/${tokenId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);

      // Token should no longer work
      await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${apiToken}`)
        .expect(401);
    });
  });
});