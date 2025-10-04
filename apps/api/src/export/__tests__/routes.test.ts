import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createExportRoutes } from '../routes.js';
import { generateToken } from '../../auth/utils.js';

describe('Export Routes', () => {
  let app: express.Application;
  let prisma: PrismaClient;
  let testOrgId: string;
  let testUserId: string;
  let testProjectId: string;
  let authToken: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    app = express();
    app.use(express.json());
    app.use('/export', createExportRoutes(prisma));

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Test Export Org' }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'export@test.com',
        passwordHash: 'hash',
        name: 'Export User',
        role: 'ADMIN',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Create test project with board, list, and task
    const project = await prisma.project.create({
      data: {
        name: 'Test Export Project',
        orgId: testOrgId
      }
    });
    testProjectId = project.id;

    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        type: 'KANBAN',
        projectId: testProjectId
      }
    });

    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId: board.id
      }
    });

    await prisma.task.create({
      data: {
        title: 'Test Task',
        status: 'TODO',
        priority: 'MEDIUM',
        listId: list.id,
        position: 1
      }
    });

    // Generate auth token
    authToken = generateToken({ userId: testUserId, email: 'export@test.com', orgId: testOrgId, role: 'ADMIN' }).token;
  });

  afterEach(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /export', () => {
    it('should export organization data in JSON format', async () => {
      const response = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'json',
            includeProjects: true,
            includeBoards: true,
            includeTasks: true
          }
        });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/json; charset=utf-8');
      expect(response.headers['content-disposition']).toMatch(/attachment; filename="Test_Export_Org_export_\d{4}-\d{2}-\d{2}\.json"/);
      
      const data = JSON.parse(response.text);
      expect(data.organization).toBeDefined();
      expect(data.projects).toHaveLength(1);
    });

    it('should export organization data in CSV format', async () => {
      const response = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'csv',
            includeProjects: true,
            includeBoards: true,
            includeTasks: true
          }
        });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(response.headers['content-disposition']).toMatch(/attachment; filename="Test_Export_Org_tasks_export_\d{4}-\d{2}-\d{2}\.csv"/);
      
      const csvLines = response.text.split('\n');
      expect(csvLines[0]).toContain('taskId,taskTitle');
      expect(csvLines[1]).toContain('Test Task');
    });

    it('should validate project access when projectIds specified', async () => {
      const response = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'json',
            projectIds: ['non-existent-project-id']
          }
        });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
      expect(response.body.error.message).toContain('Access denied to one or more specified projects');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/export')
        .send({
          options: {
            format: 'json'
          }
        });

      expect(response.status).toBe(401);
    });

    it('should validate request body', async () => {
      const response = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'invalid-format'
          }
        });

      expect(response.status).toBe(400);
    });

    it('should create audit log entry', async () => {
      await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'json',
            includeProjects: true
          }
        });

      const auditLogs = await prisma.auditLog.findMany({
        where: {
          action: 'EXPORT_DATA',
          userId: testUserId,
          orgId: testOrgId
        }
      });

      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].entityType).toBe('Organization');
      expect(auditLogs[0].changes).toMatchObject({
        format: 'json',
        includeProjects: true
      });
    });
  });

  describe('POST /export/job', () => {
    it('should create export job', async () => {
      const response = await request(app)
        .post('/export/job')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          options: {
            format: 'json',
            includeProjects: true
          }
        });

      expect(response.status).toBe(202);
      expect(response.body.jobId).toMatch(/^export_\d+_[a-z0-9]+$/);
      expect(response.body.status).toBe('created');
      expect(response.body.statusUrl).toBe(`/export/job/${response.body.jobId}/status`);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/export/job')
        .send({
          options: {
            format: 'json'
          }
        });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /export/job/:jobId/status', () => {
    it('should return job status', async () => {
      const jobId = 'export_1234567890_abcdef';
      
      const response = await request(app)
        .get(`/export/job/${jobId}/status`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.jobId).toBe(jobId);
      expect(response.body.status).toBe('completed');
      expect(response.body.progress).toBe(100);
      expect(response.body.downloadUrl).toBe(`/export/job/${jobId}/download`);
    });

    it('should validate job ID format', async () => {
      const response = await request(app)
        .get('/export/job/invalid-job-id/status')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_JOB_ID');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/export/job/export_1234567890_abcdef/status');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /export/job/:jobId/download', () => {
    it('should return not implemented for job download', async () => {
      const jobId = 'export_1234567890_abcdef';
      
      const response = await request(app)
        .get(`/export/job/${jobId}/download`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(501);
      expect(response.body.error.code).toBe('NOT_IMPLEMENTED');
    });

    it('should validate job ID format', async () => {
      const response = await request(app)
        .get('/export/job/invalid-job-id/download')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_JOB_ID');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/export/job/export_1234567890_abcdef/download');

      expect(response.status).toBe(401);
    });
  });
});
