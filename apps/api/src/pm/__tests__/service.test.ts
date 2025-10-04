import { PrismaClient } from '@prisma/client';
import { PMService } from '../service';
import { createTestOrg, createTestUser, createTestProject } from '../../test-utils/factories';

const prisma = new PrismaClient();

describe('PMService', () => {
  let pmService: PMService;
  let orgId: string;
  let userId: string;
  let projectId: string;

  beforeAll(async () => {
    pmService = new PMService();
    
    const org = await createTestOrg();
    orgId = org.id;
    
    const user = await createTestUser({ orgId });
    userId = user.id;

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

  describe('getProductMetrics', () => {
    beforeEach(async () => {
      // Create test data
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Test List',
          boardId: board.id,
          position: 1
        }
      });

      // Create some tasks
      await prisma.task.createMany({
        data: [
          {
            title: 'Task 1',
            listId: list.id,
            position: 1,
            status: 'DONE'
          },
          {
            title: 'Task 2',
            listId: list.id,
            position: 2,
            status: 'IN_PROGRESS'
          },
          {
            title: 'Task 3',
            listId: list.id,
            position: 3,
            status: 'TODO',
            dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000) // Yesterday (overdue)
          }
        ]
      });
    });

    it('should return product metrics', async () => {
      const metrics = await pmService.getProductMetrics(orgId);

      expect(metrics).toBeInstanceOf(Array);
      expect(metrics.length).toBe(4);

      const metricNames = metrics.map(m => m.name);
      expect(metricNames).toContain('Total Features');
      expect(metricNames).toContain('Completion Rate');
      expect(metricNames).toContain('Active Projects');
      expect(metricNames).toContain('Overdue Items');

      metrics.forEach(metric => {
        expect(metric).toHaveProperty('id');
        expect(metric).toHaveProperty('name');
        expect(metric).toHaveProperty('value');
        expect(metric).toHaveProperty('change');
        expect(metric).toHaveProperty('trend');
        expect(['up', 'down', 'stable']).toContain(metric.trend);
        expect(typeof metric.value).toBe('number');
        expect(typeof metric.change).toBe('number');
      });

      // Check specific metrics
      const totalFeatures = metrics.find(m => m.name === 'Total Features');
      expect(totalFeatures?.value).toBe(3);

      const overdueItems = metrics.find(m => m.name === 'Overdue Items');
      expect(overdueItems?.value).toBe(1);
    });
  });

  describe('getEpicsHierarchy', () => {
    let boardId: string;
    let listId: string;

    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });
      boardId = board.id;

      const list = await prisma.list.create({
        data: {
          name: 'Backlog',
          boardId,
          position: 1
        }
      });
      listId = list.id;
    });

    it('should return epics with stories and tasks hierarchy', async () => {
      // Create epic
      const epic = await prisma.task.create({
        data: {
          title: 'Test Epic',
          description: 'Epic description',
          listId,
          position: 1,
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          assigneeId: userId
        }
      });

      // Create story under epic
      const story = await prisma.task.create({
        data: {
          title: 'Test Story',
          listId,
          parentId: epic.id,
          position: 1,
          status: 'IN_PROGRESS',
          priority: 'MEDIUM'
        }
      });

      // Create tasks under story
      await prisma.task.createMany({
        data: [
          {
            title: 'Task 1',
            listId,
            parentId: story.id,
            position: 1,
            status: 'DONE',
            priority: 'LOW'
          },
          {
            title: 'Task 2',
            listId,
            parentId: story.id,
            position: 2,
            status: 'TODO',
            priority: 'MEDIUM'
          }
        ]
      });

      const epics = await pmService.getEpicsHierarchy(orgId);

      expect(epics).toBeInstanceOf(Array);
      expect(epics.length).toBe(1);

      const epicResult = epics[0];
      expect(epicResult.id).toBe(epic.id);
      expect(epicResult.title).toBe('Test Epic');
      expect(epicResult.description).toBe('Epic description');
      expect(epicResult.status).toBe('in_progress');
      expect(epicResult.priority).toBe('HIGH');
      expect(epicResult.progress).toBe(50); // 1 of 2 tasks completed
      expect(epicResult.projectId).toBe(projectId);
      expect(epicResult.stakeholders).toBeInstanceOf(Array);

      expect(epicResult.stories).toBeInstanceOf(Array);
      expect(epicResult.stories.length).toBe(1);

      const storyResult = epicResult.stories[0];
      expect(storyResult.id).toBe(story.id);
      expect(storyResult.title).toBe('Test Story');
      expect(storyResult.status).toBe('in_progress');
      expect(storyResult.points).toBe(2); // Number of tasks
      expect(storyResult.epicId).toBe(epic.id);

      expect(storyResult.tasks).toBeInstanceOf(Array);
      expect(storyResult.tasks.length).toBe(2);

      const taskResult = storyResult.tasks[0];
      expect(taskResult).toHaveProperty('id');
      expect(taskResult).toHaveProperty('title');
      expect(taskResult).toHaveProperty('status');
      expect(taskResult).toHaveProperty('priority');
      expect(taskResult.storyId).toBe(story.id);
    });

    it('should handle epics without stories', async () => {
      // Create epic with direct tasks (no stories)
      const epic = await prisma.task.create({
        data: {
          title: 'Simple Epic',
          listId,
          position: 1,
          status: 'TODO',
          priority: 'MEDIUM'
        }
      });

      // Create direct tasks under epic
      await prisma.task.createMany({
        data: [
          {
            title: 'Direct Task 1',
            listId,
            parentId: epic.id,
            position: 1,
            status: 'DONE',
            priority: 'LOW'
          },
          {
            title: 'Direct Task 2',
            listId,
            parentId: epic.id,
            position: 2,
            status: 'TODO',
            priority: 'HIGH'
          }
        ]
      });

      const epics = await pmService.getEpicsHierarchy(orgId);

      expect(epics).toBeInstanceOf(Array);
      expect(epics.length).toBe(1);

      const epicResult = epics[0];
      expect(epicResult.progress).toBe(50); // 1 of 2 direct tasks completed
      expect(epicResult.stories).toHaveLength(0); // No stories, only direct tasks
    });
  });

  describe('createEpic', () => {
    let boardId: string;
    let listId: string;

    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });
      boardId = board.id;

      const list = await prisma.list.create({
        data: {
          name: 'Backlog',
          boardId,
          position: 1
        }
      });
      listId = list.id;
    });

    it('should create a new epic', async () => {
      const epicData = {
        title: 'New Epic',
        description: 'Epic description',
        projectId,
        priority: 'HIGH',
        stakeholders: ['stakeholder1', 'stakeholder2']
      };

      const epic = await pmService.createEpic(orgId, epicData);

      expect(epic).toHaveProperty('id');
      expect(epic.title).toBe(epicData.title);
      expect(epic.description).toBe(epicData.description);
      expect(epic.priority).toBe(epicData.priority);
      expect(epic.projectId).toBe(projectId);
      expect(epic.status).toBe('todo');
      expect(epic.progress).toBe(0);
      expect(epic.stories).toHaveLength(0);
      expect(epic.stakeholders).toEqual(epicData.stakeholders);

      // Verify epic was created in database
      const dbEpic = await prisma.task.findUnique({
        where: { id: epic.id }
      });
      expect(dbEpic).toBeTruthy();
      expect(dbEpic?.title).toBe(epicData.title);
      expect(dbEpic?.listId).toBe(listId);
    });

    it('should throw error for non-existent project', async () => {
      const epicData = {
        title: 'New Epic',
        projectId: 'non-existent-project',
        priority: 'HIGH'
      };

      await expect(pmService.createEpic(orgId, epicData)).rejects.toThrow('Project not found');
    });
  });

  describe('getStakeholderUpdates', () => {
    beforeEach(async () => {
      // Create some audit log entries
      await prisma.auditLog.createMany({
        data: [
          {
            action: 'TASK_CREATED',
            entityType: 'Task',
            entityId: 'task1',
            userId,
            orgId
          },
          {
            action: 'TASK_UPDATED',
            entityType: 'Task',
            entityId: 'task2',
            userId,
            orgId
          }
        ]
      });
    });

    it('should return stakeholder updates', async () => {
      const updates = await pmService.getStakeholderUpdates(orgId);

      expect(updates).toBeInstanceOf(Array);
      
      if (updates.length > 0) {
        const update = updates[0];
        expect(update).toHaveProperty('id');
        expect(update).toHaveProperty('stakeholder');
        expect(update).toHaveProperty('lastUpdate');
        expect(update).toHaveProperty('status');
        expect(['pending', 'sent', 'acknowledged']).toContain(update.status);
      }
    });
  });

  describe('sendStakeholderUpdate', () => {
    it('should send stakeholder update', async () => {
      const result = await pmService.sendStakeholderUpdate(orgId, 'update-id', userId);

      expect(result).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'STAKEHOLDER_UPDATE_SENT',
          entityType: 'StakeholderUpdate',
          entityId: 'update-id',
          userId,
          orgId
        }
      });

      expect(auditLog).toBeTruthy();
    });
  });

  describe('getProductRoadmap', () => {
    it('should return product roadmap', async () => {
      const roadmap = await pmService.getProductRoadmap(orgId);

      expect(roadmap).toBeInstanceOf(Array);
      
      if (roadmap.length > 0) {
        const project = roadmap[0];
        expect(project).toHaveProperty('id');
        expect(project).toHaveProperty('name');
        expect(project).toHaveProperty('epics');
        expect(project.epics).toBeInstanceOf(Array);
      }
    });
  });

  describe('getPMAnalytics', () => {
    it('should return PM analytics', async () => {
      const analytics = await pmService.getPMAnalytics(orgId);

      expect(analytics).toHaveProperty('velocity');
      expect(analytics).toHaveProperty('burndown');
      expect(analytics).toHaveProperty('featureHealth');

      expect(analytics.velocity).toBeInstanceOf(Array);
      expect(analytics.burndown).toBeInstanceOf(Array);
      expect(analytics.featureHealth).toBeInstanceOf(Array);

      // Check velocity structure
      if (analytics.velocity.length > 0) {
        const velocityPoint = analytics.velocity[0];
        expect(velocityPoint).toHaveProperty('period');
        expect(velocityPoint).toHaveProperty('completed');
        expect(velocityPoint).toHaveProperty('date');
      }

      // Check burndown structure
      if (analytics.burndown.length > 0) {
        const burndownPoint = analytics.burndown[0];
        expect(burndownPoint).toHaveProperty('date');
        expect(burndownPoint).toHaveProperty('remaining');
        expect(burndownPoint).toHaveProperty('ideal');
      }

      // Check feature health structure
      if (analytics.featureHealth.length > 0) {
        const feature = analytics.featureHealth[0];
        expect(feature).toHaveProperty('id');
        expect(feature).toHaveProperty('title');
        expect(feature).toHaveProperty('progress');
        expect(feature).toHaveProperty('health');
        expect(['healthy', 'at-risk', 'blocked']).toContain(feature.health);
      }
    });
  });
});
