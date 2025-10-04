import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { createTestApp } from '../../test-utils/app';
import { createTestUser, createTestOrg, createTestProject } from '../../test-utils/factories';

const prisma = new PrismaClient();

describe('PM Routes', () => {
  let app: Express;
  let authToken: string;
  let userId: string;
  let orgId: string;
  let projectId: string;

  beforeAll(async () => {
    app = createTestApp();
    
    // Create test organization and user
    const org = await createTestOrg();
    orgId = org.id;
    
    const user = await createTestUser({ orgId });
    userId = user.id;
    authToken = user.token;

    // Create test project
    const project = await createTestProject({ orgId });
    projectId = project.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { orgId } });
    await prisma.task.deleteMany({
      where: {
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });
    await prisma.list.deleteMany({
      where: {
        board: {
          project: { orgId }
        }
      }
    });
    await prisma.board.deleteMany({
      where: { project: { orgId } }
    });
    await prisma.project.deleteMany({ where: { orgId } });
    await prisma.user.deleteMany({ where: { orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.$disconnect();
  });

  describe('GET /pm/metrics', () => {
    it('should return product metrics', async () => {
      const response = await request(app)
        .get('/pm/metrics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const metric = response.body[0];
      expect(metric).toHaveProperty('id');
      expect(metric).toHaveProperty('name');
      expect(metric).toHaveProperty('value');
      expect(metric).toHaveProperty('change');
      expect(metric).toHaveProperty('trend');
      expect(['up', 'down', 'stable']).toContain(metric.trend);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/pm/metrics')
        .expect(401);
    });
  });

  describe('GET /pm/epics', () => {
    beforeEach(async () => {
      // Create test board and list
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Backlog',
          boardId: board.id,
          position: 1
        }
      });

      // Create test epic with stories and tasks
      const epic = await prisma.task.create({
        data: {
          title: 'Test Epic',
          description: 'Epic description',
          listId: list.id,
          position: 1,
          status: 'TODO',
          priority: 'HIGH'
        }
      });

      // Create story under epic
      const story = await prisma.task.create({
        data: {
          title: 'Test Story',
          listId: list.id,
          parentId: epic.id,
          position: 1,
          status: 'IN_PROGRESS',
          priority: 'MEDIUM'
        }
      });

      // Create task under story
      await prisma.task.create({
        data: {
          title: 'Test Task',
          listId: list.id,
          parentId: story.id,
          position: 1,
          status: 'DONE',
          priority: 'LOW'
        }
      });
    });

    it('should return epics hierarchy', async () => {
      const response = await request(app)
        .get('/pm/epics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const epic = response.body[0];
      expect(epic).toHaveProperty('id');
      expect(epic).toHaveProperty('title', 'Test Epic');
      expect(epic).toHaveProperty('status');
      expect(epic).toHaveProperty('progress');
      expect(epic).toHaveProperty('stories');
      expect(epic).toHaveProperty('stakeholders');
      
      expect(epic.stories).toBeInstanceOf(Array);
      if (epic.stories.length > 0) {
        const story = epic.stories[0];
        expect(story).toHaveProperty('id');
        expect(story).toHaveProperty('title');
        expect(story).toHaveProperty('tasks');
        expect(story.tasks).toBeInstanceOf(Array);
      }
    });
  });

  describe('POST /pm/epics', () => {
    it('should create a new epic', async () => {
      const epicData = {
        title: 'New Epic',
        description: 'Epic description',
        projectId,
        priority: 'HIGH',
        stakeholders: ['stakeholder1@example.com']
      };

      const response = await request(app)
        .post('/pm/epics')
        .set('Authorization', `Bearer ${authToken}`)
        .send(epicData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('title', epicData.title);
      expect(response.body).toHaveProperty('description', epicData.description);
      expect(response.body).toHaveProperty('priority', epicData.priority);
      expect(response.body).toHaveProperty('progress', 0);
      expect(response.body).toHaveProperty('stories');
      expect(response.body.stories).toHaveLength(0);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/pm/epics')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /pm/stakeholder-updates', () => {
    it('should return stakeholder updates', async () => {
      const response = await request(app)
        .get('/pm/stakeholder-updates')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const update = response.body[0];
        expect(update).toHaveProperty('id');
        expect(update).toHaveProperty('stakeholder');
        expect(update).toHaveProperty('lastUpdate');
        expect(update).toHaveProperty('status');
        expect(['pending', 'sent', 'acknowledged']).toContain(update.status);
      }
    });
  });

  describe('POST /pm/stakeholder-updates/:id/send', () => {
    it('should send stakeholder update', async () => {
      const response = await request(app)
        .post(`/pm/stakeholder-updates/${userId}/send`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
    });
  });

  describe('GET /pm/roadmap', () => {
    it('should return product roadmap', async () => {
      const response = await request(app)
        .get('/pm/roadmap')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const project = response.body[0];
        expect(project).toHaveProperty('id');
        expect(project).toHaveProperty('name');
        expect(project).toHaveProperty('epics');
        expect(project.epics).toBeInstanceOf(Array);
      }
    });
  });

  describe('POST /pm/generate-prd', () => {
    let epicId: string;

    beforeEach(async () => {
      // Create test epic
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Backlog',
          boardId: board.id,
          position: 1
        }
      });

      const epic = await prisma.task.create({
        data: {
          title: 'Test Epic for PRD',
          description: 'Epic for PRD generation',
          listId: list.id,
          position: 1,
          status: 'TODO',
          priority: 'HIGH'
        }
      });

      epicId = epic.id;
    });

    it('should generate PRD from epic', async () => {
      const prdData = {
        epicId,
        includeStories: true,
        includeTasks: false
      };

      const response = await request(app)
        .post('/pm/generate-prd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(prdData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('title');
      expect(response.body).toHaveProperty('type', 'PRD');
      expect(response.body).toHaveProperty('content');
      expect(response.body.title).toContain('Test Epic for PRD');
    });

    it('should validate epic exists', async () => {
      const prdData = {
        epicId: 'non-existent-epic',
        includeStories: true,
        includeTasks: false
      };

      await request(app)
        .post('/pm/generate-prd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(prdData)
        .expect(500);
    });
  });

  describe('GET /pm/analytics', () => {
    it('should return PM analytics', async () => {
      const response = await request(app)
        .get('/pm/analytics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('velocity');
      expect(response.body).toHaveProperty('burndown');
      expect(response.body).toHaveProperty('featureHealth');
      
      expect(response.body.velocity).toBeInstanceOf(Array);
      expect(response.body.burndown).toBeInstanceOf(Array);
      expect(response.body.featureHealth).toBeInstanceOf(Array);
    });
  });
});
