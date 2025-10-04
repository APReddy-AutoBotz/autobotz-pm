import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { createTestApp } from '../../test-utils/app';
import { createTestUser, createTestOrg, createTestProject } from '../../test-utils/factories';

const prisma = new PrismaClient();

describe('BA Routes', () => {
  let app: Express;
  let authToken: string;
  let userId: string;
  let orgId: string;
  let projectId: string;

  beforeAll(async () => {
    app = createTestApp();
    
    const org = await createTestOrg();
    orgId = org.id;
    
    const user = await createTestUser({ orgId });
    userId = user.id;
    authToken = user.token;

    const project = await createTestProject({ orgId });
    projectId = project.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { orgId } });
    await prisma.comment.deleteMany({
      where: {
        task: {
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }
    });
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

  describe('GET /ba/metrics', () => {
    it('should return BA metrics', async () => {
      const response = await request(app)
        .get('/ba/metrics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBe(4);
      
      const metricNames = response.body.map((m: any) => m.name);
      expect(metricNames).toContain('Total Requirements');
      expect(metricNames).toContain('Approval Rate');
      expect(metricNames).toContain('Implementation Rate');
      expect(metricNames).toContain('Pending Approvals');

      response.body.forEach((metric: any) => {
        expect(metric).toHaveProperty('id');
        expect(metric).toHaveProperty('name');
        expect(metric).toHaveProperty('value');
        expect(metric).toHaveProperty('change');
        expect(metric).toHaveProperty('trend');
        expect(['up', 'down', 'stable']).toContain(metric.trend);
      });
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/ba/metrics')
        .expect(401);
    });
  });

  describe('GET /ba/traceability-matrix', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Requirements',
          boardId: board.id,
          position: 1
        }
      });

      await prisma.task.create({
        data: {
          title: 'User Authentication Requirement',
          description: 'Users must be able to login securely',
          listId: list.id,
          position: 1,
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          assigneeId: userId
        }
      });
    });

    it('should return traceability matrix', async () => {
      const response = await request(app)
        .get('/ba/traceability-matrix')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const requirement = response.body[0];
        expect(requirement).toHaveProperty('id');
        expect(requirement).toHaveProperty('requirement');
        expect(requirement).toHaveProperty('source');
        expect(requirement).toHaveProperty('status');
        expect(requirement).toHaveProperty('stakeholder');
        expect(requirement).toHaveProperty('priority');
        expect(requirement).toHaveProperty('linkedTasks');
        
        expect(['draft', 'approved', 'implemented', 'tested']).toContain(requirement.status);
        expect(['low', 'medium', 'high', 'critical']).toContain(requirement.priority);
      }
    });
  });

  describe('GET /ba/stakeholder-requirements', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Requirements',
          boardId: board.id,
          position: 1
        }
      });

      const task = await prisma.task.create({
        data: {
          title: 'Test Requirement',
          listId: list.id,
          position: 1,
          status: 'TODO',
          priority: 'MEDIUM'
        }
      });

      await prisma.comment.create({
        data: {
          content: 'This requirement needs to include mobile support',
          taskId: task.id,
          authorId: userId
        }
      });
    });

    it('should return stakeholder requirements', async () => {
      const response = await request(app)
        .get('/ba/stakeholder-requirements')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const requirement = response.body[0];
        expect(requirement).toHaveProperty('id');
        expect(requirement).toHaveProperty('stakeholder');
        expect(requirement).toHaveProperty('requirement');
        expect(requirement).toHaveProperty('status');
        expect(requirement).toHaveProperty('submittedDate');
        expect(requirement).toHaveProperty('priority');
        
        expect(['pending', 'approved', 'rejected', 'clarification']).toContain(requirement.status);
      }
    });
  });

  describe('POST /ba/stakeholder-requirements/:id/approve', () => {
    it('should approve stakeholder requirement', async () => {
      const response = await request(app)
        .post('/ba/stakeholder-requirements/req-123/approve')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'REQUIREMENT_APPROVED',
          entityId: 'req-123',
          userId,
          orgId
        }
      });
      expect(auditLog).toBeTruthy();
    });
  });

  describe('POST /ba/stakeholder-requirements/:id/clarification', () => {
    it('should request clarification on requirement', async () => {
      const clarificationData = {
        message: 'Please provide more details about the mobile requirements'
      };

      const response = await request(app)
        .post('/ba/stakeholder-requirements/req-123/clarification')
        .set('Authorization', `Bearer ${authToken}`)
        .send(clarificationData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'CLARIFICATION_REQUESTED',
          entityId: 'req-123',
          userId,
          orgId
        }
      });
      expect(auditLog).toBeTruthy();
      expect(auditLog?.changes).toHaveProperty('message', clarificationData.message);
    });

    it('should validate required message field', async () => {
      const response = await request(app)
        .post('/ba/stakeholder-requirements/req-123/clarification')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /ba/gap-analysis', () => {
    it('should return gap analysis', async () => {
      const response = await request(app)
        .get('/ba/gap-analysis')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const gap = response.body[0];
      expect(gap).toHaveProperty('id');
      expect(gap).toHaveProperty('area');
      expect(gap).toHaveProperty('currentState');
      expect(gap).toHaveProperty('desiredState');
      expect(gap).toHaveProperty('gap');
      expect(gap).toHaveProperty('impact');
      expect(gap).toHaveProperty('effort');
      expect(gap).toHaveProperty('recommendations');
      expect(gap).toHaveProperty('createdBy');
      expect(gap).toHaveProperty('createdAt');
      
      expect(['low', 'medium', 'high']).toContain(gap.impact);
      expect(['low', 'medium', 'high']).toContain(gap.effort);
      expect(gap.recommendations).toBeInstanceOf(Array);
    });
  });

  describe('POST /ba/gap-analysis', () => {
    it('should create gap analysis', async () => {
      const gapData = {
        area: 'Data Security',
        currentState: 'Basic password protection',
        desiredState: 'End-to-end encryption with audit trails',
        gap: 'Missing encryption and comprehensive audit logging',
        impact: 'high' as const,
        effort: 'medium' as const,
        recommendations: [
          'Implement AES-256 encryption',
          'Add comprehensive audit logging',
          'Regular security assessments'
        ]
      };

      const response = await request(app)
        .post('/ba/gap-analysis')
        .set('Authorization', `Bearer ${authToken}`)
        .send(gapData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('area', gapData.area);
      expect(response.body).toHaveProperty('currentState', gapData.currentState);
      expect(response.body).toHaveProperty('desiredState', gapData.desiredState);
      expect(response.body).toHaveProperty('gap', gapData.gap);
      expect(response.body).toHaveProperty('impact', gapData.impact);
      expect(response.body).toHaveProperty('effort', gapData.effort);
      expect(response.body).toHaveProperty('recommendations', gapData.recommendations);
      expect(response.body).toHaveProperty('createdBy', userId);
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/ba/gap-analysis')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /ba/generate-brd', () => {
    let requirementId: string;

    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Requirements',
          boardId: board.id,
          position: 1
        }
      });

      const requirement = await prisma.task.create({
        data: {
          title: 'User Management Requirement',
          description: 'System must support user registration and management',
          listId: list.id,
          position: 1,
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          assigneeId: userId
        }
      });

      requirementId = requirement.id;
    });

    it('should generate BRD from requirements', async () => {
      const brdData = {
        requirementIds: [requirementId],
        includeTraceability: true,
        includeGapAnalysis: false
      };

      const response = await request(app)
        .post('/ba/generate-brd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(brdData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('title');
      expect(response.body).toHaveProperty('type', 'BRD');
      expect(response.body).toHaveProperty('content');
      expect(response.body.title).toContain('Requirements');
    });

    it('should validate requirement exists', async () => {
      const brdData = {
        requirementIds: ['non-existent-requirement'],
        includeTraceability: true,
        includeGapAnalysis: false
      };

      await request(app)
        .post('/ba/generate-brd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(brdData)
        .expect(500);
    });
  });

  describe('GET /ba/analytics', () => {
    it('should return BA analytics', async () => {
      const response = await request(app)
        .get('/ba/analytics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('requirementsTrend');
      expect(response.body).toHaveProperty('approvalMetrics');
      expect(response.body).toHaveProperty('stakeholderEngagement');
      
      expect(response.body.requirementsTrend).toBeInstanceOf(Array);
      expect(response.body.approvalMetrics).toHaveProperty('total');
      expect(response.body.approvalMetrics).toHaveProperty('approved');
      expect(response.body.approvalMetrics).toHaveProperty('pending');
      expect(response.body.approvalMetrics).toHaveProperty('approvalRate');
      expect(response.body.stakeholderEngagement).toBeInstanceOf(Array);
    });
  });

  describe('POST /ba/validate-requirements', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Requirements',
          boardId: board.id,
          position: 1
        }
      });

      // Create requirement with issues
      await prisma.task.create({
        data: {
          title: 'Incomplete Requirement',
          description: 'Short', // Too short description
          listId: list.id,
          position: 1,
          status: 'TODO',
          priority: 'MEDIUM'
          // No assignee - another issue
        }
      });
    });

    it('should validate requirements and return issues', async () => {
      const response = await request(app)
        .post('/ba/validate-requirements')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('issues');
      expect(response.body.issues).toBeInstanceOf(Array);
      
      if (response.body.issues.length > 0) {
        const issue = response.body.issues[0];
        expect(issue).toHaveProperty('requirementId');
        expect(issue).toHaveProperty('requirement');
        expect(issue).toHaveProperty('issue');
        expect(issue).toHaveProperty('severity');
        expect(['low', 'medium', 'high']).toContain(issue.severity);
      }
    });
  });
});
