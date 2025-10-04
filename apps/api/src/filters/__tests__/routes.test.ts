import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createFilterRoutes } from '../routes.js';
import { generateToken } from '../../auth/utils.js';

const app = express();
const prisma = new PrismaClient();

app.use(express.json());
app.use('/filters', createFilterRoutes(prisma));

describe('Filter Routes', () => {
  let orgId: string;
  let userId: string;
  let authToken: string;
  let projectId: string;
  let boardId: string;
  let listId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org',
      },
    });
    orgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed',
        name: 'Test User',
        orgId,
      },
    });
    userId = user.id;

    // Generate auth token
    authToken = generateToken({ userId, email: user.email, orgId, role: 'MEMBER' }).token;

    // Create test project structure
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        orgId,
      },
    });
    projectId = project.id;

    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId,
      },
    });
    boardId = board.id;

    const list = await prisma.list.create({
      data: {
        name: 'Test List',
        position: 1,
        boardId,
      },
    });
    listId = list.id;

    // Create test tasks
    await Promise.all([
      prisma.task.create({
        data: {
          title: 'Task 1',
          status: 'TODO',
          priority: 'HIGH',
          listId,
          position: 1,
          assigneeId: userId,
        },
      }),
      prisma.task.create({
        data: {
          title: 'Task 2',
          status: 'IN_PROGRESS',
          priority: 'MEDIUM',
          listId,
          position: 2,
        },
      }),
    ]);
  });

  afterEach(async () => {
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.savedView.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('GET /filters/tasks', () => {
    it('should filter tasks successfully', async () => {
      const response = await request(app)
        .get('/filters/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          status: 'TODO',
          priority: 'HIGH',
        });

      expect(response.status).toBe(200);
      expect(response.body.tasks).toHaveLength(1);
      expect(response.body.tasks[0].title).toBe('Task 1');
      expect(response.body.pagination).toBeDefined();
      expect(response.body.pagination.total).toBe(1);
    });

    it('should handle pagination', async () => {
      const response = await request(app)
        .get('/filters/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          page: 1,
          limit: 1,
        });

      expect(response.status).toBe(200);
      expect(response.body.tasks).toHaveLength(1);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(1);
      expect(response.body.pagination.pages).toBe(2);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/filters/tasks');

      expect(response.status).toBe(401);
    });

    it('should validate query parameters', async () => {
      const response = await request(app)
        .get('/filters/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          status: 'INVALID_STATUS',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /filters/views', () => {
    beforeEach(async () => {
      // Create test saved views
      await prisma.savedView.create({
        data: {
          name: 'Personal View',
          filters: JSON.stringify({ status: 'TODO' }),
          isShared: false,
          createdBy: userId,
          orgId,
        },
      });

      await prisma.savedView.create({
        data: {
          name: 'Shared View',
          filters: JSON.stringify({ priority: 'HIGH' }),
          isShared: true,
          createdBy: userId,
          orgId,
        },
      });
    });

    it('should get saved views', async () => {
      const response = await request(app)
        .get('/filters/views')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.views).toHaveLength(2);
      expect(response.body.views[0].creator).toBeDefined();
    });

    it('should filter shared views', async () => {
      const response = await request(app)
        .get('/filters/views')
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          includeShared: false,
        });

      expect(response.status).toBe(200);
      expect(response.body.views).toHaveLength(2); // Both created by same user
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/filters/views');

      expect(response.status).toBe(401);
    });
  });

  describe('POST /filters/views', () => {
    it('should create saved view', async () => {
      const viewData = {
        name: 'My View',
        description: 'Test view',
        filters: {
          status: 'TODO',
          priority: 'HIGH',
        },
        isShared: true,
      };

      const response = await request(app)
        .post('/filters/views')
        .set('Authorization', `Bearer ${authToken}`)
        .send(viewData);

      expect(response.status).toBe(201);
      expect(response.body.name).toBe(viewData.name);
      expect(response.body.description).toBe(viewData.description);
      expect(response.body.isShared).toBe(true);
      expect(response.body.creator).toBeDefined();
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/filters/views')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          description: 'Missing name and filters',
        });

      expect(response.status).toBe(400);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/filters/views')
        .send({
          name: 'Test View',
          filters: {},
        });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /filters/views/:id', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await prisma.savedView.create({
        data: {
          name: 'Test View',
          filters: JSON.stringify({ status: 'TODO', priority: 'HIGH' }),
          isShared: false,
          createdBy: userId,
          orgId,
        },
      });
      viewId = view.id;
    });

    it('should get saved view', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Test View');
      expect(response.body.filters).toEqual({ status: 'TODO', priority: 'HIGH' });
      expect(response.body.creator).toBeDefined();
    });

    it('should return 404 for non-existent view', async () => {
      const response = await request(app)
        .get('/filters/views/non-existent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}`);

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /filters/views/:id', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await prisma.savedView.create({
        data: {
          name: 'Test View',
          filters: JSON.stringify({ status: 'TODO' }),
          isShared: false,
          createdBy: userId,
          orgId,
        },
      });
      viewId = view.id;
    });

    it('should update saved view', async () => {
      const updateData = {
        name: 'Updated View',
        description: 'Updated description',
        isShared: true,
      };

      const response = await request(app)
        .put(`/filters/views/${viewId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Updated View');
      expect(response.body.description).toBe('Updated description');
      expect(response.body.isShared).toBe(true);
    });

    it('should return 404 for non-existent view', async () => {
      const response = await request(app)
        .put('/filters/views/non-existent')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'New Name' });

      expect(response.status).toBe(404);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .put(`/filters/views/${viewId}`)
        .send({ name: 'New Name' });

      expect(response.status).toBe(401);
    });
  });

  describe('DELETE /filters/views/:id', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await prisma.savedView.create({
        data: {
          name: 'Test View',
          filters: JSON.stringify({ status: 'TODO' }),
          isShared: false,
          createdBy: userId,
          orgId,
        },
      });
      viewId = view.id;
    });

    it('should delete saved view', async () => {
      const response = await request(app)
        .delete(`/filters/views/${viewId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(204);

      // Verify deletion
      const getResponse = await request(app)
        .get(`/filters/views/${viewId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getResponse.status).toBe(404);
    });

    it('should return 404 for non-existent view', async () => {
      const response = await request(app)
        .delete('/filters/views/non-existent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .delete(`/filters/views/${viewId}`);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /filters/views/:id/tasks', () => {
    let viewId: string;

    beforeEach(async () => {
      const view = await prisma.savedView.create({
        data: {
          name: 'High Priority View',
          filters: JSON.stringify({ priority: 'HIGH' }),
          isShared: false,
          createdBy: userId,
          orgId,
        },
      });
      viewId = view.id;
    });

    it('should apply saved view to get filtered tasks', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.tasks).toHaveLength(1);
      expect(response.body.tasks[0].priority).toBe('HIGH');
      expect(response.body.pagination).toBeDefined();
    });

    it('should merge additional filters', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          status: 'TODO',
        });

      expect(response.status).toBe(200);
      expect(response.body.tasks).toHaveLength(1);
      expect(response.body.tasks[0].priority).toBe('HIGH');
      expect(response.body.tasks[0].status).toBe('TODO');
    });

    it('should handle pagination', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)
        .query({
          page: 1,
          limit: 1,
        });

      expect(response.status).toBe(200);
      expect(response.body.pagination.limit).toBe(1);
    });

    it('should return 404 for non-existent view', async () => {
      const response = await request(app)
        .get('/filters/views/non-existent/tasks')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get(`/filters/views/${viewId}/tasks`);

      expect(response.status).toBe(401);
    });
  });
});
