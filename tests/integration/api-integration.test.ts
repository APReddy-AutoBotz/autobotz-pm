import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@autobotz-pm/db';
import { createServer } from '../../apps/api/src/index.js';
import type { Express } from 'express';

describe('API Integration Tests', () => {
  let app: Express;
  let prisma: PrismaClient;

  beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-integration.db';
    process.env.JWT_SECRET = 'test-secret-key-for-integration-testing';
    
    // Initialize database and server
    prisma = new PrismaClient();
    app = createServer();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Health Check Integration', () => {
    it('should return healthy status with database connection', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('database');
      expect(response.body.database).toHaveProperty('status', 'connected');
    });
  });

  describe('Authentication Integration', () => {
    it('should complete full authentication flow', async () => {
      // Register user
      const registerResponse = await request(app)
        .post('/auth/register')
        .send({
          email: 'integration@test.com',
          password: 'SecurePass123!',
          name: 'Integration User',
          organizationName: 'Integration Org'
        })
        .expect(201);

      expect(registerResponse.body).toHaveProperty('token');
      expect(registerResponse.body).toHaveProperty('user');
      expect(registerResponse.body).toHaveProperty('organization');

      const token = registerResponse.body.token;

      // Use token to access protected resource
      const protectedResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(Array.isArray(protectedResponse.body)).toBe(true);

      // Login with same credentials
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'integration@test.com',
          password: 'SecurePass123!'
        })
        .expect(200);

      expect(loginResponse.body).toHaveProperty('token');
      expect(loginResponse.body.user.email).toBe('integration@test.com');
    });
  });

  describe('CRUD Operations Integration', () => {
    let authToken: string;
    let orgId: string;

    beforeAll(async () => {
      const userResponse = await request(app)
        .post('/auth/register')
        .send({
          email: 'crud@test.com',
          password: 'SecurePass123!',
          name: 'CRUD User',
          organizationName: 'CRUD Org'
        });

      authToken = userResponse.body.token;
      orgId = userResponse.body.organization.id;
    });

    it('should complete full project lifecycle', async () => {
      // Create project
      const createResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Integration Project',
          description: 'Project for integration testing'
        })
        .expect(201);

      const projectId = createResponse.body.id;
      expect(createResponse.body.name).toBe('Integration Project');

      // Read project
      const readResponse = await request(app)
        .get(`/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(readResponse.body.id).toBe(projectId);
      expect(readResponse.body.name).toBe('Integration Project');

      // Update project
      const updateResponse = await request(app)
        .patch(`/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Updated Integration Project',
          description: 'Updated description'
        })
        .expect(200);

      expect(updateResponse.body.name).toBe('Updated Integration Project');

      // List projects
      const listResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(listResponse.body.length).toBe(1);
      expect(listResponse.body[0].id).toBe(projectId);

      // Delete project
      await request(app)
        .delete(`/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);

      // Verify deletion
      await request(app)
        .get(`/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });

    it('should handle nested resource relationships', async () => {
      // Create project
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Nested Test Project',
          description: 'Project for testing nested resources'
        });

      const projectId = projectResponse.body.id;

      // Create board
      const boardResponse = await request(app)
        .post(`/projects/${projectId}/boards`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Board',
          type: 'KANBAN'
        })
        .expect(201);

      const boardId = boardResponse.body.id;

      // Get lists (should be created automatically)
      const listsResponse = await request(app)
        .get(`/boards/${boardId}/lists`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(listsResponse.body.length).toBeGreaterThan(0);
      const listId = listsResponse.body[0].id;

      // Create task
      const taskResponse = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Integration Task',
          description: 'Task for integration testing',
          listId: listId,
          priority: 'HIGH'
        })
        .expect(201);

      const taskId = taskResponse.body.id;

      // Add comment to task
      const commentResponse = await request(app)
        .post(`/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          content: 'This is an integration test comment'
        })
        .expect(201);

      expect(commentResponse.body.content).toBe('This is an integration test comment');

      // Verify relationships
      const taskDetailsResponse = await request(app)
        .get(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(taskDetailsResponse.body.comments.length).toBe(1);
      expect(taskDetailsResponse.body.list.board.project.id).toBe(projectId);
    });
  });

  describe('File Upload Integration', () => {
    let authToken: string;
    let taskId: string;

    beforeAll(async () => {
      const userResponse = await request(app)
        .post('/auth/register')
        .send({
          email: 'file@test.com',
          password: 'SecurePass123!',
          name: 'File User',
          organizationName: 'File Org'
        });

      authToken = userResponse.body.token;

      // Create project, board, and task for file upload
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
          title: 'File Task',
          listId: listsResponse.body[0].id
        });

      taskId = taskResponse.body.id;
    });

    it('should handle complete file upload and download flow', async () => {
      const testFileContent = 'This is a test file for integration testing';
      const testFileName = 'integration-test.txt';

      // Upload file
      const uploadResponse = await request(app)
        .post(`/tasks/${taskId}/attachments`)
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(testFileContent), testFileName)
        .expect(201);

      expect(uploadResponse.body).toHaveProperty('id');
      expect(uploadResponse.body).toHaveProperty('filename', testFileName);
      expect(uploadResponse.body).toHaveProperty('size', testFileContent.length);

      const fileId = uploadResponse.body.id;

      // Download file
      const downloadResponse = await request(app)
        .get(`/files/${fileId}/download`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(downloadResponse.text).toBe(testFileContent);

      // Verify file is listed in task attachments
      const taskResponse = await request(app)
        .get(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(taskResponse.body.attachments.length).toBe(1);
      expect(taskResponse.body.attachments[0].id).toBe(fileId);

      // Delete file
      await request(app)
        .delete(`/files/${fileId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);

      // Verify file is removed
      await request(app)
        .get(`/files/${fileId}/download`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('Data Export/Import Integration', () => {
    let authToken: string;
    let projectId: string;

    beforeAll(async () => {
      const userResponse = await request(app)
        .post('/auth/register')
        .send({
          email: 'export@test.com',
          password: 'SecurePass123!',
          name: 'Export User',
          organizationName: 'Export Org'
        });

      authToken = userResponse.body.token;

      // Create test data
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Export Project',
          description: 'Project for export testing'
        });

      projectId = projectResponse.body.id;

      const boardResponse = await request(app)
        .post(`/projects/${projectId}/boards`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Export Board',
          type: 'KANBAN'
        });

      const listsResponse = await request(app)
        .get(`/boards/${boardResponse.body.id}/lists`)
        .set('Authorization', `Bearer ${authToken}`);

      // Create multiple tasks
      for (let i = 1; i <= 3; i++) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: `Export Task ${i}`,
            description: `Description for task ${i}`,
            listId: listsResponse.body[0].id,
            priority: i === 1 ? 'HIGH' : 'MEDIUM'
          });
      }
    });

    it('should export and import data successfully', async () => {
      // Export data as JSON
      const exportResponse = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'JSON',
          includeProjects: true,
          includeTasks: true,
          includeComments: true
        })
        .expect(200);

      expect(exportResponse.body).toHaveProperty('data');
      expect(exportResponse.body.data).toHaveProperty('projects');
      expect(exportResponse.body.data).toHaveProperty('tasks');
      expect(exportResponse.body.data.projects.length).toBe(1);
      expect(exportResponse.body.data.tasks.length).toBe(3);

      // Export as CSV
      const csvExportResponse = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'CSV',
          includeTasks: true
        })
        .expect(200);

      expect(csvExportResponse.headers['content-type']).toContain('text/csv');
      expect(csvExportResponse.text).toContain('Export Task 1');
      expect(csvExportResponse.text).toContain('Export Task 2');
      expect(csvExportResponse.text).toContain('Export Task 3');

      // Test CSV import
      const csvData = `title,description,priority,status
Import Task 1,Imported task description,HIGH,TODO
Import Task 2,Another imported task,MEDIUM,IN_PROGRESS`;

      const importResponse = await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(csvData), 'import.csv')
        .field('projectId', projectId)
        .field('format', 'CSV')
        .expect(200);

      expect(importResponse.body).toHaveProperty('imported');
      expect(importResponse.body.imported).toBe(2);

      // Verify imported tasks
      const tasksResponse = await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(tasksResponse.body.length).toBe(5); // 3 original + 2 imported
      
      const importedTasks = tasksResponse.body.filter((task: any) => 
        task.title.startsWith('Import Task')
      );
      expect(importedTasks.length).toBe(2);
    });
  });

  describe('API Token Integration', () => {
    let authToken: string;
    let apiToken: string;

    beforeAll(async () => {
      const userResponse = await request(app)
        .post('/auth/register')
        .send({
          email: 'api@test.com',
          password: 'SecurePass123!',
          name: 'API User',
          organizationName: 'API Org'
        });

      authToken = userResponse.body.token;
    });

    it('should create and use API tokens', async () => {
      // Create API token
      const tokenResponse = await request(app)
        .post('/admin/api-tokens')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Integration Test Token',
          permissions: ['read:tasks', 'write:tasks', 'read:projects']
        })
        .expect(201);

      expect(tokenResponse.body).toHaveProperty('token');
      expect(tokenResponse.body).toHaveProperty('name', 'Integration Test Token');

      apiToken = tokenResponse.body.token;

      // Use API token to access resources
      const projectsResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${apiToken}`)
        .expect(200);

      expect(Array.isArray(projectsResponse.body)).toBe(true);

      // Create project using API token
      const createProjectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${apiToken}`)
        .send({
          name: 'API Token Project',
          description: 'Project created with API token'
        })
        .expect(201);

      expect(createProjectResponse.body.name).toBe('API Token Project');

      // Test permission restrictions (should fail for admin operations)
      await request(app)
        .post('/admin/api-tokens')
        .set('Authorization', `Bearer ${apiToken}`)
        .send({
          name: 'Another Token',
          permissions: ['read:tasks']
        })
        .expect(403);
    });
  });
});