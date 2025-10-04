import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import request from 'supertest';
import { createServer } from '../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../apps/api/src/auth/utils';
import fs from 'fs';
import path from 'path';

describe('Final System Integration Validation', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authToken: string;
  let orgId: string;
  let userId: string;

  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-system-validation.db';
    process.env.JWT_SECRET = 'test-secret-key-system-validation';
    process.env.ENABLE_AI = '1';
    process.env.AI_PROVIDER = 'mock';
    process.env.DEMO_MODE = 'false';
    
    // Initialize database and server
    prisma = new PrismaClient();
    execSync('npx prisma migrate deploy', { 
      cwd: './packages/db',
      stdio: 'inherit' 
    });
    
    app = createServer();

    // Create test organization and user
    const org = await prisma.organization.create({
      data: {
        name: 'System Validation Org',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    orgId = org.id;

    const passwordHash = await hashPassword('testpassword123');
    const user = await prisma.user.create({
      data: {
        email: 'system@validation.com',
        passwordHash,
        name: 'System Validator',
        role: 'ADMIN',
        orgId,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    userId = user.id;

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'system@validation.com',
        password: 'testpassword123'
      });
    
    authToken = loginResponse.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. System Health and Readiness', () => {
    it('should pass all health checks', async () => {
      const healthResponse = await request(app)
        .get('/api/health');

      expect(healthResponse.status).toBe(200);
      expect(healthResponse.body.status).toBe('healthy');
      expect(healthResponse.body.timestamp).toBeDefined();
      expect(healthResponse.body.uptime).toBeGreaterThan(0);
      
      if (healthResponse.body.checks) {
        expect(healthResponse.body.checks.database).toBe('healthy');
        expect(healthResponse.body.checks.redis).toBeDefined();
      }
    });

    it('should validate database connectivity and schema', async () => {
      // Test database connection
      const dbTest = await prisma.$queryRaw`SELECT 1 as test`;
      expect(dbTest).toBeDefined();

      // Verify all required tables exist
      const tables = await prisma.$queryRaw`
        SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ` as Array<{ name: string }>;

      const requiredTables = [
        'Organization',
        'User',
        'Project',
        'Board',
        'Task',
        'Comment',
        'Attachment',
        'AuditLog'
      ];

      requiredTables.forEach(table => {
        expect(tables.some(t => t.name === table)).toBe(true);
      });
    });

    it('should validate environment configuration', async () => {
      // Check required environment variables
      expect(process.env.NODE_ENV).toBe('test');
      expect(process.env.DATABASE_URL).toBeDefined();
      expect(process.env.JWT_SECRET).toBeDefined();
      
      // Validate JWT secret strength
      expect(process.env.JWT_SECRET!.length).toBeGreaterThan(16);
    });
  });

  describe('2. Core API Functionality Validation', () => {
    it('should validate complete CRUD operations for all entities', async () => {
      // Project CRUD
      const project = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'CRUD Test Project', description: 'Testing CRUD operations' });
      
      expect(project.status).toBe(201);
      const projectId = project.body.id;

      const getProject = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(getProject.status).toBe(200);
      expect(getProject.body.name).toBe('CRUD Test Project');

      const updateProject = await request(app)
        .put(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated CRUD Test Project' });
      
      expect(updateProject.status).toBe(200);
      expect(updateProject.body.name).toBe('Updated CRUD Test Project');

      // Board CRUD
      const board = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'CRUD Test Board', projectId });
      
      expect(board.status).toBe(201);
      const boardId = board.body.id;

      // Task CRUD
      const task = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'CRUD Test Task',
          description: 'Testing task CRUD',
          priority: 'medium',
          boardId,
          projectId
        });
      
      expect(task.status).toBe(201);
      const taskId = task.body.id;

      const updateTask = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'in_progress' });
      
      expect(updateTask.status).toBe(200);
      expect(updateTask.body.status).toBe('in_progress');

      // Comment CRUD
      const comment = await request(app)
        .post(`/api/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'CRUD test comment' });
      
      expect(comment.status).toBe(201);

      // Cleanup
      await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`);
    });

    it('should validate data relationships and constraints', async () => {
      // Create project
      const project = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Relationship Test Project' });
      
      const projectId = project.body.id;

      // Create board
      const board = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Relationship Test Board', projectId });
      
      const boardId = board.body.id;

      // Create task
      const task = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Relationship Test Task',
          boardId,
          projectId
        });
      
      const taskId = task.body.id;

      // Verify relationships
      const projectWithBoards = await request(app)
        .get(`/api/projects/${projectId}?include=boards`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(projectWithBoards.body.boards).toBeDefined();
      expect(projectWithBoards.body.boards.length).toBe(1);
      expect(projectWithBoards.body.boards[0].id).toBe(boardId);

      const boardWithTasks = await request(app)
        .get(`/api/boards/${boardId}?include=tasks`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(boardWithTasks.body.tasks).toBeDefined();
      expect(boardWithTasks.body.tasks.length).toBe(1);
      expect(boardWithTasks.body.tasks[0].id).toBe(taskId);

      // Test cascade delete
      const deleteProject = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(deleteProject.status).toBe(200);

      // Verify cascaded deletion
      const getDeletedBoard = await request(app)
        .get(`/api/boards/${boardId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(getDeletedBoard.status).toBe(404);

      const getDeletedTask = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(getDeletedTask.status).toBe(404);
    });
  });

  describe('3. Authentication and Authorization System', () => {
    it('should validate complete authentication flow', async () => {
      // Register new user
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'newuser@validation.com',
          password: 'NewUserPassword123!',
          name: 'New User',
          organizationName: 'New User Org'
        });

      expect(registerResponse.status).toBe(201);
      expect(registerResponse.body.token).toBeDefined();
      expect(registerResponse.body.user.email).toBe('newuser@validation.com');

      const newUserToken = registerResponse.body.token;

      // Login with new user
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'newuser@validation.com',
          password: 'NewUserPassword123!'
        });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body.token).toBeDefined();

      // Refresh token
      const refreshResponse = await request(app)
        .post('/api/auth/refresh')
        .set('Authorization', `Bearer ${newUserToken}`);

      expect(refreshResponse.status).toBe(200);
      expect(refreshResponse.body.token).toBeDefined();
      expect(refreshResponse.body.token).not.toBe(newUserToken);

      // Logout
      const logoutResponse = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${newUserToken}`);

      expect(logoutResponse.status).toBe(200);
    });

    it('should validate organization-level data isolation', async () => {
      // Create second organization
      const org2RegisterResponse = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'org2user@validation.com',
          password: 'Org2Password123!',
          name: 'Org2 User',
          organizationName: 'Second Organization'
        });

      const org2Token = org2RegisterResponse.body.token;

      // Create project in first org
      const org1Project = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Org1 Project' });

      const org1ProjectId = org1Project.body.id;

      // Create project in second org
      const org2Project = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${org2Token}`)
        .send({ name: 'Org2 Project' });

      const org2ProjectId = org2Project.body.id;

      // Verify org1 user cannot access org2 project
      const unauthorizedAccess = await request(app)
        .get(`/api/projects/${org2ProjectId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(unauthorizedAccess.status).toBe(404);

      // Verify org2 user cannot access org1 project
      const unauthorizedAccess2 = await request(app)
        .get(`/api/projects/${org1ProjectId}`)
        .set('Authorization', `Bearer ${org2Token}`);

      expect(unauthorizedAccess2.status).toBe(404);

      // Verify each user only sees their own org's projects
      const org1Projects = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`);

      const org2Projects = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${org2Token}`);

      expect(org1Projects.body.some((p: any) => p.id === org1ProjectId)).toBe(true);
      expect(org1Projects.body.some((p: any) => p.id === org2ProjectId)).toBe(false);

      expect(org2Projects.body.some((p: any) => p.id === org2ProjectId)).toBe(true);
      expect(org2Projects.body.some((p: any) => p.id === org1ProjectId)).toBe(false);
    });
  });

  describe('4. AI Integration System Validation', () => {
    it('should validate AI configuration and document generation', async () => {
      // Check AI configuration
      const configResponse = await request(app)
        .get('/api/ai/config')
        .set('Authorization', `Bearer ${authToken}`);

      expect(configResponse.status).toBe(200);
      expect(configResponse.body.provider).toBe('mock');
      expect(configResponse.body.enabled).toBe(true);

      // Test document generation for all types
      const documentTypes = ['BRD', 'PDD', 'PRD'] as const;
      
      for (const type of documentTypes) {
        const docResponse = await request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type,
            notes: `System validation test for ${type} generation with comprehensive requirements and specifications.`
          });

        expect(docResponse.status).toBe(200);
        expect(docResponse.body.type).toBe(type);
        expect(docResponse.body.sections).toBeInstanceOf(Array);
        expect(docResponse.body.sections.length).toBeGreaterThan(0);
        
        // Verify document structure
        docResponse.body.sections.forEach((section: any) => {
          expect(section.title).toBeDefined();
          expect(section.body).toBeDefined();
          expect(section.body.length).toBeGreaterThan(10);
        });
      }
    });

    it('should validate process flow generation', async () => {
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          source: 'notes',
          input: 'System validation process: Requirements gathering → Design → Development → Testing → Deployment → Monitoring'
        });

      expect(flowResponse.status).toBe(200);
      expect(flowResponse.body.asIs).toBeDefined();
      expect(flowResponse.body.toBe).toBeDefined();
      
      // Validate As-Is flow
      expect(flowResponse.body.asIs.nodes).toBeInstanceOf(Array);
      expect(flowResponse.body.asIs.edges).toBeInstanceOf(Array);
      expect(flowResponse.body.asIs.nodes.length).toBeGreaterThan(3);
      
      // Validate To-Be flow
      expect(flowResponse.body.toBe.nodes).toBeInstanceOf(Array);
      expect(flowResponse.body.toBe.edges).toBeInstanceOf(Array);
      expect(flowResponse.body.toBe.metadata.improvements).toBeInstanceOf(Array);
    });

    it('should validate AI rate limiting', async () => {
      // Make multiple rapid requests
      const requests = Array.from({ length: 25 }, () =>
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type: 'BRD',
            notes: 'Rate limiting validation test'
          })
      );

      const responses = await Promise.allSettled(requests);
      const rateLimitedCount = responses.filter(
        r => r.status === 'fulfilled' && r.value.status === 429
      ).length;

      // Should have some rate limited responses
      expect(rateLimitedCount).toBeGreaterThan(0);
    });
  });

  describe('5. File Upload and Management System', () => {
    it('should validate file upload functionality', async () => {
      const testContent = 'This is a test file for system validation';
      
      const uploadResponse = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(testContent), 'test-file.txt');

      expect(uploadResponse.status).toBe(200);
      expect(uploadResponse.body.id).toBeDefined();
      expect(uploadResponse.body.filename).toBe('test-file.txt');
      expect(uploadResponse.body.size).toBe(testContent.length);

      const fileId = uploadResponse.body.id;

      // Verify file can be retrieved
      const getFileResponse = await request(app)
        .get(`/api/files/${fileId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getFileResponse.status).toBe(200);

      // Verify file can be deleted
      const deleteFileResponse = await request(app)
        .delete(`/api/files/${fileId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(deleteFileResponse.status).toBe(200);

      // Verify file is deleted
      const getDeletedFileResponse = await request(app)
        .get(`/api/files/${fileId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getDeletedFileResponse.status).toBe(404);
    });

    it('should validate file security restrictions', async () => {
      // Test malicious file upload
      const maliciousContent = '<?php system($_GET["cmd"]); ?>';
      
      const maliciousUploadResponse = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(maliciousContent), 'malicious.php');

      // Should reject or sanitize malicious files
      expect([400, 415]).toContain(maliciousUploadResponse.status);

      // Test oversized file
      const largeContent = Buffer.alloc(50 * 1024 * 1024); // 50MB
      
      const oversizedUploadResponse = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', largeContent, 'large.txt');

      expect(oversizedUploadResponse.status).toBe(413);
    });
  });

  describe('6. Import/Export System Validation', () => {
    it('should validate CSV import with error handling', async () => {
      const csvData = `title,description,priority,status
"Valid Task 1","Description 1","high","todo"
"Valid Task 2","Description 2","medium","in_progress"
"Invalid Task","","invalid_priority","todo"
"","Missing title","low","todo"`;

      const importResponse = await request(app)
        .post('/api/import/csv')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(csvData), 'tasks.csv');

      expect(importResponse.status).toBe(200);
      expect(importResponse.body.imported).toBe(2);
      expect(importResponse.body.errors.length).toBe(2);
      expect(importResponse.body.errors[0]).toHaveProperty('row');
      expect(importResponse.body.errors[0]).toHaveProperty('error');
    });

    it('should validate data export functionality', async () => {
      // Create test data
      const project = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Export Test Project', description: 'For export testing' });

      // Test CSV export
      const csvExportResponse = await request(app)
        .post('/api/export/csv')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ type: 'projects', filters: {} });

      expect(csvExportResponse.status).toBe(200);
      expect(csvExportResponse.body.downloadUrl).toBeDefined();

      // Test JSON export
      const jsonExportResponse = await request(app)
        .post('/api/export/json')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ type: 'projects', filters: {} });

      expect(jsonExportResponse.status).toBe(200);
      expect(jsonExportResponse.body.downloadUrl).toBeDefined();
    });
  });

  describe('7. Template Management System', () => {
    it('should validate template CRUD operations', async () => {
      // Create template
      const templateResponse = await request(app)
        .post('/api/templates')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'System Validation Template',
          type: 'BRD',
          structure: {
            sections: [
              { id: 'intro', title: 'Introduction', required: true },
              { id: 'requirements', title: 'Requirements', required: true }
            ]
          },
          styling: {
            colors: { primary: '#1f2937', secondary: '#6b7280' },
            fonts: { heading: 'Arial', body: 'Arial' }
          }
        });

      expect(templateResponse.status).toBe(201);
      const templateId = templateResponse.body.id;

      // Get template
      const getTemplateResponse = await request(app)
        .get(`/api/templates/${templateId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getTemplateResponse.status).toBe(200);
      expect(getTemplateResponse.body.name).toBe('System Validation Template');

      // Update template
      const updateTemplateResponse = await request(app)
        .put(`/api/templates/${templateId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated System Validation Template' });

      expect(updateTemplateResponse.status).toBe(200);

      // Use template for document generation
      const docWithTemplateResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'Document using custom template',
          templateId
        });

      expect(docWithTemplateResponse.status).toBe(200);

      // Delete template
      const deleteTemplateResponse = await request(app)
        .delete(`/api/templates/${templateId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(deleteTemplateResponse.status).toBe(200);
    });
  });

  describe('8. Audit Logging System', () => {
    it('should validate comprehensive audit logging', async () => {
      // Perform auditable actions
      const projectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Audit Test Project' });

      const projectId = projectResponse.body.id;

      const updateResponse = await request(app)
        .put(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated Audit Test Project' });

      const deleteResponse = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`);

      // Verify audit logs were created
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          entityType: 'project',
          entityId: projectId,
          orgId
        },
        orderBy: { createdAt: 'asc' }
      });

      expect(auditLogs.length).toBe(3);
      expect(auditLogs[0].action).toBe('create');
      expect(auditLogs[1].action).toBe('update');
      expect(auditLogs[2].action).toBe('delete');

      auditLogs.forEach(log => {
        expect(log.userId).toBe(userId);
        expect(log.orgId).toBe(orgId);
        expect(log.createdAt).toBeDefined();
      });
    });
  });

  describe('9. Error Handling and Resilience', () => {
    it('should validate comprehensive error handling', async () => {
      // Test validation errors
      const validationErrorResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ description: 'Missing name field' });

      expect(validationErrorResponse.status).toBe(400);
      expect(validationErrorResponse.body.error.code).toBe('VALIDATION_ERROR');

      // Test authentication errors
      const authErrorResponse = await request(app)
        .get('/api/projects')
        .set('Authorization', 'Bearer invalid-token');

      expect(authErrorResponse.status).toBe(401);
      expect(authErrorResponse.body.error.code).toBe('AUTHENTICATION_ERROR');

      // Test not found errors
      const notFoundResponse = await request(app)
        .get('/api/projects/nonexistent-id')
        .set('Authorization', `Bearer ${authToken}`);

      expect(notFoundResponse.status).toBe(404);
      expect(notFoundResponse.body.error.code).toBe('NOT_FOUND');

      // All errors should have consistent structure
      const errorResponses = [validationErrorResponse, authErrorResponse, notFoundResponse];
      errorResponses.forEach(response => {
        expect(response.body.error).toHaveProperty('code');
        expect(response.body.error).toHaveProperty('message');
        expect(response.body.error).toHaveProperty('timestamp');
      });
    });

    it('should validate graceful degradation when AI is disabled', async () => {
      // Temporarily disable AI
      process.env.ENABLE_AI = '0';
      const tempApp = createServer();

      const aiDisabledResponse = await request(tempApp)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'Test with AI disabled'
        });

      expect(aiDisabledResponse.status).toBe(501);
      expect(aiDisabledResponse.body.error.code).toBe('AI_NOT_ENABLED');

      // Re-enable AI
      process.env.ENABLE_AI = '1';
    });
  });

  describe('10. Performance and Scalability Validation', () => {
    it('should validate system performance under load', async () => {
      const startTime = Date.now();
      
      // Create multiple concurrent requests
      const concurrentRequests = Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post('/api/projects')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ name: `Performance Test Project ${i}`, description: 'Load testing' })
      );

      const responses = await Promise.all(concurrentRequests);
      const totalTime = Date.now() - startTime;

      // All requests should succeed
      responses.forEach(response => {
        expect(response.status).toBe(201);
      });

      // Should complete within reasonable time
      expect(totalTime).toBeLessThan(10000); // 10 seconds

      console.log(`Created 20 projects concurrently in ${totalTime}ms`);
    });

    it('should validate database query performance', async () => {
      // Create test data
      const project = await prisma.project.create({
        data: {
          name: 'Query Performance Test',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      const board = await prisma.board.create({
        data: {
          name: 'Query Performance Board',
          projectId: project.id,
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Create many tasks
      const tasks = Array.from({ length: 100 }, (_, i) => ({
        title: `Query Performance Task ${i}`,
        description: `Task ${i} for query performance testing`,
        priority: ['low', 'medium', 'high'][i % 3] as 'low' | 'medium' | 'high',
        status: 'todo' as const,
        boardId: board.id,
        projectId: project.id,
        orgId,
        createdAt: new Date(),
        updatedAt: new Date()
      }));

      await prisma.task.createMany({ data: tasks });

      // Test complex query performance
      const queryStartTime = Date.now();
      
      const complexQuery = await request(app)
        .get(`/api/projects/${project.id}?include=boards,tasks,comments`)
        .set('Authorization', `Bearer ${authToken}`);

      const queryTime = Date.now() - queryStartTime;

      expect(complexQuery.status).toBe(200);
      expect(queryTime).toBeLessThan(2000); // Should complete in under 2 seconds

      console.log(`Complex query with 100 tasks completed in ${queryTime}ms`);
    });
  });

  describe('11. Final System Integration Verification', () => {
    it('should validate complete system integration', async () => {
      // This test validates that all systems work together seamlessly
      
      // 1. Authentication and organization setup
      const newOrgResponse = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'integration@test.com',
          password: 'IntegrationTest123!',
          name: 'Integration Tester',
          organizationName: 'Integration Test Org'
        });

      expect(newOrgResponse.status).toBe(201);
      const integrationToken = newOrgResponse.body.token;

      // 2. Project and board creation
      const integrationProject = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({
          name: 'Complete Integration Test',
          description: 'Testing full system integration'
        });

      const integrationProjectId = integrationProject.body.id;

      const integrationBoard = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({
          name: 'Integration Board',
          projectId: integrationProjectId
        });

      const integrationBoardId = integrationBoard.body.id;

      // 3. AI document generation
      const integrationDoc = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({
          type: 'PRD',
          notes: 'Complete system integration test document with comprehensive requirements for a full-featured application.'
        });

      expect(integrationDoc.status).toBe(200);
      const integrationDocId = integrationDoc.body.id;

      // 4. Task extraction and creation
      const taskExtraction = await request(app)
        .post(`/api/documents/${integrationDocId}/extract-tasks`)
        .set('Authorization', `Bearer ${integrationToken}`);

      expect(taskExtraction.status).toBe(200);
      const extractedTasks = taskExtraction.body.tasks.slice(0, 3);

      for (const task of extractedTasks) {
        const taskResponse = await request(app)
          .post('/api/tasks')
          .set('Authorization', `Bearer ${integrationToken}`)
          .send({
            title: task.title,
            description: task.description,
            priority: task.priority || 'medium',
            boardId: integrationBoardId,
            projectId: integrationProjectId
          });

        expect(taskResponse.status).toBe(201);
      }

      // 5. Process flow generation
      const integrationFlow = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({
          source: 'project',
          input: integrationProjectId,
          projectId: integrationProjectId
        });

      expect(integrationFlow.status).toBe(200);

      // 6. File upload
      const integrationFile = await request(app)
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${integrationToken}`)
        .attach('file', Buffer.from('Integration test file'), 'integration.txt');

      expect(integrationFile.status).toBe(200);

      // 7. Template creation and usage
      const integrationTemplate = await request(app)
        .post('/api/templates')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({
          name: 'Integration Template',
          type: 'BRD',
          structure: {
            sections: [
              { id: 'overview', title: 'Overview', required: true }
            ]
          },
          styling: {
            colors: { primary: '#000000', secondary: '#666666' },
            fonts: { heading: 'Arial', body: 'Arial' }
          }
        });

      expect(integrationTemplate.status).toBe(201);

      // 8. Document export
      const integrationExport = await request(app)
        .post(`/api/documents/${integrationDocId}/export`)
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({ format: 'pdf' });

      expect(integrationExport.status).toBe(200);

      // 9. Data export
      const dataExport = await request(app)
        .post('/api/export/json')
        .set('Authorization', `Bearer ${integrationToken}`)
        .send({ type: 'projects', filters: {} });

      expect(dataExport.status).toBe(200);

      // 10. Verify all data is properly isolated and accessible
      const finalProjectCheck = await request(app)
        .get(`/api/projects/${integrationProjectId}`)
        .set('Authorization', `Bearer ${integrationToken}`);

      expect(finalProjectCheck.status).toBe(200);
      expect(finalProjectCheck.body.name).toBe('Complete Integration Test');

      // Verify original user cannot access integration test data
      const isolationCheck = await request(app)
        .get(`/api/projects/${integrationProjectId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(isolationCheck.status).toBe(404);

      console.log('✅ Complete system integration test passed successfully');
    });
  });
});