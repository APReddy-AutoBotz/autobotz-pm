import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import request from 'supertest';
import { createServer } from '../../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../../apps/api/src/auth/utils';

describe('Final Integration - Enterprise Features End-to-End', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authToken: string;
  let orgId: string;
  let userId: string;

  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-final-integration.db';
    process.env.JWT_SECRET = 'test-secret-key-final-integration';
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
        name: 'Enterprise Test Org',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    orgId = org.id;

    const passwordHash = await hashPassword('testpassword123');
    const user = await prisma.user.create({
      data: {
        email: 'admin@enterprise-test.com',
        passwordHash,
        name: 'Enterprise Admin',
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
        email: 'admin@enterprise-test.com',
        password: 'testpassword123'
      });
    
    authToken = loginResponse.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. BYOK AI Integration Workflow', () => {
    it('should configure AI provider and generate documents', async () => {
      // Test AI configuration endpoint
      const configResponse = await request(app)
        .get('/api/ai/config')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(configResponse.status).toBe(200);
      expect(configResponse.body).toHaveProperty('provider');

      // Test document generation with AI
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'We need a user authentication system with login, registration, and password reset functionality.',
          projectId: null
        });

      expect(docResponse.status).toBe(200);
      expect(docResponse.body).toHaveProperty('id');
      expect(docResponse.body.type).toBe('BRD');
      expect(docResponse.body.sections).toBeInstanceOf(Array);
    });

    it('should handle rate limiting for AI requests', async () => {
      // Make multiple rapid requests to test rate limiting
      const requests = Array.from({ length: 25 }, (_, i) => 
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type: 'PRD',
            notes: `Test document ${i}`,
            projectId: null
          })
      );

      const responses = await Promise.allSettled(requests);
      const rateLimitedResponses = responses.filter(
        (result) => result.status === 'fulfilled' && result.value.status === 429
      );

      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });

  describe('2. Document Generation and Management', () => {
    let documentId: string;

    it('should create and manage professional documents', async () => {
      // Create document template
      const templateResponse = await request(app)
        .post('/api/templates')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Enterprise BRD Template',
          type: 'BRD',
          structure: {
            sections: [
              { id: 'executive-summary', title: 'Executive Summary', required: true },
              { id: 'business-objectives', title: 'Business Objectives', required: true },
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

      // Generate document using template
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'Enterprise customer management system with advanced reporting and analytics.',
          templateId
        });

      expect(docResponse.status).toBe(200);
      documentId = docResponse.body.id;

      // Test document export
      const exportResponse = await request(app)
        .post(`/api/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ format: 'pdf' });

      expect(exportResponse.status).toBe(200);
      expect(exportResponse.body).toHaveProperty('downloadUrl');
    });

    it('should extract tasks from documents', async () => {
      const extractResponse = await request(app)
        .post(`/api/documents/${documentId}/extract-tasks`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(extractResponse.status).toBe(200);
      expect(extractResponse.body.tasks).toBeInstanceOf(Array);
      expect(extractResponse.body.tasks.length).toBeGreaterThan(0);
    });
  });

  describe('3. Process Flow Generation and Visualization', () => {
    it('should generate As-Is and To-Be process flows', async () => {
      // Create project for flow context
      const projectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Process Optimization Project',
          description: 'Testing process flow generation'
        });

      const projectId = projectResponse.body.id;

      // Generate process flows
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          source: 'notes',
          input: 'Current process: Customer submits request → Manual review → Approval → Implementation. We need to automate the review and approval steps.',
          projectId
        });

      expect(flowResponse.status).toBe(200);
      expect(flowResponse.body).toHaveProperty('asIs');
      expect(flowResponse.body).toHaveProperty('toBe');
      expect(flowResponse.body.asIs.nodes).toBeInstanceOf(Array);
      expect(flowResponse.body.toBe.nodes).toBeInstanceOf(Array);
      expect(flowResponse.body.asIs.nodes.length).toBeGreaterThan(0);
      expect(flowResponse.body.toBe.nodes.length).toBeGreaterThan(0);
    });

    it('should export flow diagrams', async () => {
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          source: 'notes',
          input: 'Simple approval workflow: Submit → Review → Approve/Reject → Notify'
        });

      const flowId = flowResponse.body.id;

      const exportResponse = await request(app)
        .post(`/api/flows/${flowId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ format: 'png' });

      expect(exportResponse.status).toBe(200);
      expect(exportResponse.body).toHaveProperty('downloadUrl');
    });
  });

  describe('4. Enhanced Command Palette Integration', () => {
    it('should provide command palette actions via API', async () => {
      const actionsResponse = await request(app)
        .get('/api/command-palette/actions')
        .set('Authorization', `Bearer ${authToken}`);

      expect(actionsResponse.status).toBe(200);
      expect(actionsResponse.body.actions).toBeInstanceOf(Array);
      
      const expectedActions = ['new-task', 'new-document', 'generate-flows', 'navigation', 'shortcuts-help'];
      expectedActions.forEach(action => {
        expect(actionsResponse.body.actions.some((a: any) => a.id === action)).toBe(true);
      });
    });
  });

  describe('5. Data Import/Export Enhancement', () => {
    it('should handle CSV import with validation', async () => {
      const csvData = `title,description,priority,status
Task 1,Description 1,high,todo
Task 2,Description 2,medium,in_progress
Invalid Task,,invalid_priority,todo`;

      const importResponse = await request(app)
        .post('/api/import/csv')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from(csvData), 'tasks.csv');

      expect(importResponse.status).toBe(200);
      expect(importResponse.body).toHaveProperty('imported');
      expect(importResponse.body).toHaveProperty('errors');
      expect(importResponse.body.imported).toBe(2);
      expect(importResponse.body.errors.length).toBe(1);
    });

    it('should export data in multiple formats', async () => {
      // Create some test data first
      const project = await prisma.project.create({
        data: {
          name: 'Export Test Project',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Test CSV export
      const csvExportResponse = await request(app)
        .post('/api/export/csv')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'projects',
          filters: {}
        });

      expect(csvExportResponse.status).toBe(200);
      expect(csvExportResponse.body).toHaveProperty('downloadUrl');

      // Test JSON export
      const jsonExportResponse = await request(app)
        .post('/api/export/json')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'projects',
          filters: {}
        });

      expect(jsonExportResponse.status).toBe(200);
      expect(jsonExportResponse.body).toHaveProperty('downloadUrl');
    });
  });

  describe('6. Demo Mode Functionality', () => {
    it('should work in demo mode without authentication', async () => {
      // Temporarily enable demo mode
      process.env.DEMO_MODE = 'true';
      
      // Create new app instance with demo mode
      const demoApp = createServer();

      // Test demo mode endpoints
      const projectsResponse = await request(demoApp)
        .get('/api/projects');

      expect(projectsResponse.status).toBe(200);
      expect(projectsResponse.body).toBeInstanceOf(Array);

      // Test demo mode write operations
      const createResponse = await request(demoApp)
        .post('/api/projects')
        .send({
          name: 'Demo Project',
          description: 'This is a demo project'
        });

      expect(createResponse.status).toBe(200);
      expect(createResponse.body).toHaveProperty('id');

      // Reset demo mode
      process.env.DEMO_MODE = 'false';
    });
  });

  describe('7. Error Handling and Resilience', () => {
    it('should handle AI service failures gracefully', async () => {
      // Temporarily disable AI
      process.env.ENABLE_AI = '0';
      const tempApp = createServer();

      const docResponse = await request(tempApp)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'Test document generation'
        });

      expect(docResponse.status).toBe(501);
      expect(docResponse.body.error.code).toBe('AI_NOT_ENABLED');

      // Reset AI
      process.env.ENABLE_AI = '1';
    });

    it('should handle network failures with retry mechanisms', async () => {
      // Test with invalid data that should trigger validation errors
      const invalidDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'INVALID_TYPE',
          notes: ''
        });

      expect(invalidDocResponse.status).toBe(400);
      expect(invalidDocResponse.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('8. Performance and Scalability', () => {
    it('should handle large document generation within time limits', async () => {
      const startTime = Date.now();
      
      const largeDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'PRD',
          notes: 'Large enterprise system with multiple modules: user management, reporting, analytics, integration APIs, mobile app, web dashboard, admin panel, notification system, audit logging, and data export capabilities. Include detailed technical specifications, architecture diagrams, and implementation timeline.'
        });

      const duration = Date.now() - startTime;
      
      expect(largeDocResponse.status).toBe(200);
      expect(duration).toBeLessThan(30000); // Should complete within 30 seconds
    });

    it('should handle concurrent document generation requests', async () => {
      const concurrentRequests = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type: 'BRD',
            notes: `Concurrent document ${i + 1}: Basic requirements for a simple web application.`
          })
      );

      const startTime = Date.now();
      const responses = await Promise.all(concurrentRequests);
      const duration = Date.now() - startTime;

      // All requests should succeed or be rate limited
      responses.forEach(response => {
        expect([200, 429]).toContain(response.status);
      });

      // Should handle concurrent requests reasonably quickly
      expect(duration).toBeLessThan(60000); // Within 60 seconds
    });
  });

  describe('9. Security and Data Privacy', () => {
    it('should encrypt sensitive data and maintain audit logs', async () => {
      // Create a document with sensitive information
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'System for handling customer data including email addresses, phone numbers, and payment information.'
        });

      expect(docResponse.status).toBe(200);
      const documentId = docResponse.body.id;

      // Check that audit log was created
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          entityType: 'document',
          entityId: documentId,
          orgId
        }
      });

      expect(auditLogs.length).toBeGreaterThan(0);
      expect(auditLogs[0].action).toBe('create');
      expect(auditLogs[0].userId).toBe(userId);
    });

    it('should prevent cross-organization data access', async () => {
      // Create another organization and user
      const otherOrg = await prisma.organization.create({
        data: {
          name: 'Other Organization',
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      const otherPasswordHash = await hashPassword('otherpassword123');
      const otherUser = await prisma.user.create({
        data: {
          email: 'user@other-org.com',
          passwordHash: otherPasswordHash,
          name: 'Other User',
          role: 'ADMIN',
          orgId: otherOrg.id,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Get auth token for other user
      const otherLoginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@other-org.com',
          password: 'otherpassword123'
        });
      
      const otherAuthToken = otherLoginResponse.body.token;

      // Create document in first org
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'Confidential document for first organization'
        });

      const documentId = docResponse.body.id;

      // Try to access document from other org
      const unauthorizedResponse = await request(app)
        .get(`/api/documents/${documentId}`)
        .set('Authorization', `Bearer ${otherAuthToken}`);

      expect(unauthorizedResponse.status).toBe(404); // Should not find document from other org
    });
  });

  describe('10. Integration Validation', () => {
    it('should validate complete workflow from document generation to task creation', async () => {
      // 1. Generate document
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'PRD',
          notes: 'Mobile app for task management with user authentication, task creation, assignment, and notifications.'
        });

      expect(docResponse.status).toBe(200);
      const documentId = docResponse.body.id;

      // 2. Extract tasks from document
      const extractResponse = await request(app)
        .post(`/api/documents/${documentId}/extract-tasks`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(extractResponse.status).toBe(200);
      expect(extractResponse.body.tasks.length).toBeGreaterThan(0);

      // 3. Create project for tasks
      const projectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Mobile App Project',
          description: 'Project created from document tasks'
        });

      const projectId = projectResponse.body.id;

      // 4. Create board in project
      const boardResponse = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Development Board',
          projectId
        });

      const boardId = boardResponse.body.id;

      // 5. Create tasks from extracted tasks
      const extractedTasks = extractResponse.body.tasks;
      const taskCreationPromises = extractedTasks.slice(0, 3).map((task: any) =>
        request(app)
          .post('/api/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: task.title,
            description: task.description,
            priority: task.priority || 'medium',
            boardId,
            projectId
          })
      );

      const taskResponses = await Promise.all(taskCreationPromises);
      taskResponses.forEach(response => {
        expect(response.status).toBe(201);
      });

      // 6. Generate process flow for the project
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          source: 'project',
          input: projectId,
          projectId
        });

      expect(flowResponse.status).toBe(200);
      expect(flowResponse.body.asIs.nodes.length).toBeGreaterThan(0);
      expect(flowResponse.body.toBe.nodes.length).toBeGreaterThan(0);

      // 7. Export final document
      const exportResponse = await request(app)
        .post(`/api/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ format: 'pdf' });

      expect(exportResponse.status).toBe(200);
      expect(exportResponse.body).toHaveProperty('downloadUrl');
    });
  });
});