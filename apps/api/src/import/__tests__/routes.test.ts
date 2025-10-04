import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createImportRoutes } from '../routes.js';
import { generateToken } from '../../auth/utils.js';

describe('Import Routes', () => {
  let app: express.Application;
  let prisma: PrismaClient;
  let testOrgId: string;
  let testUserId: string;
  let authToken: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    app = express();
    app.use(express.json());
    app.use('/import', createImportRoutes(prisma));

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Test Import Org' }
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'import@test.com',
        passwordHash: 'hash',
        name: 'Import User',
        role: 'ADMIN',
        orgId: testOrgId
      }
    });
    testUserId = user.id;

    // Generate auth token
    authToken = generateToken({ userId: testUserId, email: 'import@test.com', orgId: testOrgId, role: 'ADMIN' }).token;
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

  describe('POST /import', () => {
    it('should import CSV data successfully', async () => {
      const csvData = `title,description,projectName
Task 1,Description 1,Test Project
Task 2,Description 2,Test Project`;

      const response = await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv',
            createMissingProjects: true,
            createMissingBoards: true,
            createMissingLists: true
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.result.imported.tasks).toBe(2);
      expect(response.body.result.imported.projects).toBe(1);
    });

    it('should import Trello JSON data successfully', async () => {
      const trelloData = {
        id: 'board1',
        name: 'Test Board',
        lists: [
          { id: 'list1', name: 'To Do', pos: 1, closed: false }
        ],
        cards: [
          { id: 'card1', name: 'Test Card', idList: 'list1', pos: 1, closed: false }
        ]
      };

      const response = await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: JSON.stringify(trelloData),
          options: {
            format: 'trello-json',
            createMissingProjects: true
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.result.imported.tasks).toBe(1);
      expect(response.body.result.imported.projects).toBe(1);
    });

    it('should handle import errors gracefully', async () => {
      const invalidCsv = `title
Task without project`; // Missing required projectName

      const response = await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: invalidCsv,
          options: {
            format: 'csv',
            createMissingProjects: false
          }
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.result.errors.length).toBeGreaterThan(0);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/import')
        .send({
          data: 'test data',
          options: { format: 'csv' }
        });

      expect(response.status).toBe(401);
    });

    it('should validate request body', async () => {
      const response = await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: '', // Empty data
          options: { format: 'csv' }
        });

      expect(response.status).toBe(400);
    });

    it('should create audit log entry', async () => {
      const csvData = `title,projectName
Task 1,Test Project`;

      await request(app)
        .post('/import')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv',
            createMissingProjects: true
          }
        });

      const auditLogs = await prisma.auditLog.findMany({
        where: {
          action: 'IMPORT_DATA',
          userId: testUserId,
          orgId: testOrgId
        }
      });

      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].entityType).toBe('Organization');
      const changes = JSON.parse(auditLogs[0].changes!);
      expect(changes.format).toBe('csv');
    });
  });

  describe('POST /import/preview', () => {
    it('should preview CSV data without importing', async () => {
      const csvData = `title,description,projectName
Task 1,Description 1,Test Project
Task 2,Description 2,Test Project`;

      const response = await request(app)
        .post('/import/preview')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv'
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.preview).toHaveLength(2);
      expect(response.body.preview[0]).toMatchObject({
        title: 'Task 1',
        description: 'Description 1',
        projectName: 'Test Project'
      });

      // Verify no actual data was imported
      const projects = await prisma.project.findMany({ where: { orgId: testOrgId } });
      expect(projects).toHaveLength(0);
    });

    it('should preview Trello JSON data', async () => {
      const trelloData = {
        id: 'board1',
        name: 'Test Board',
        lists: [
          { id: 'list1', name: 'To Do', pos: 1, closed: false }
        ],
        cards: [
          { id: 'card1', name: 'Test Card', idList: 'list1', pos: 1, closed: false }
        ]
      };

      const response = await request(app)
        .post('/import/preview')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: JSON.stringify(trelloData),
          options: {
            format: 'trello-json'
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.preview.boardName).toBe('Test Board');
      expect(response.body.preview.cardsCount).toBe(1);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/import/preview')
        .send({
          data: 'test data',
          options: { format: 'csv' }
        });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /import/job', () => {
    it('should create import job', async () => {
      const csvData = `title,projectName
Task 1,Test Project`;

      const response = await request(app)
        .post('/import/job')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          data: csvData,
          options: {
            format: 'csv',
            createMissingProjects: true
          }
        });

      expect(response.status).toBe(202);
      expect(response.body.jobId).toMatch(/^import_\d+_[a-z0-9]+$/);
      expect(response.body.status).toBe('created');
      expect(response.body.statusUrl).toBe(`/import/job/${response.body.jobId}/status`);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/import/job')
        .send({
          data: 'test data',
          options: { format: 'csv' }
        });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /import/job/:jobId/status', () => {
    it('should return job status', async () => {
      const jobId = 'import_1234567890_abcdef';
      
      const response = await request(app)
        .get(`/import/job/${jobId}/status`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.jobId).toBe(jobId);
      expect(response.body.status).toBe('completed');
      expect(response.body.progress).toBe(100);
    });

    it('should validate job ID format', async () => {
      const response = await request(app)
        .get('/import/job/invalid-job-id/status')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_JOB_ID');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/import/job/import_1234567890_abcdef/status');

      expect(response.status).toBe(401);
    });
  });

  describe('POST /import/field-mapping', () => {
    it('should return suggested field mapping', async () => {
      const headers = ['Task Title', 'Task Description', 'Project Name', 'Status'];

      const response = await request(app)
        .post('/import/field-mapping')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ headers });

      expect(response.status).toBe(200);
      expect(response.body.suggestedMapping).toBeDefined();
      expect(response.body.suggestedMapping['Task Title']).toBe('title');
      expect(response.body.suggestedMapping['Task Description']).toBe('description');
      expect(response.body.suggestedMapping['Project Name']).toBe('projectName');
      expect(response.body.availableFields).toContain('title');
      expect(response.body.availableFields).toContain('description');
    });

    it('should validate headers format', async () => {
      const response = await request(app)
        .post('/import/field-mapping')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ headers: 'not an array' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_HEADERS');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/import/field-mapping')
        .send({ headers: ['title'] });

      expect(response.status).toBe(401);
    });
  });
});
