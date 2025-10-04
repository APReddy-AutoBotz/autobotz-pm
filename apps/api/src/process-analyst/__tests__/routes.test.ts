import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { createTestApp } from '../../test-utils/app';
import { createTestUser, createTestOrg, createTestProject } from '../../test-utils/factories';

const prisma = new PrismaClient();

describe('Process Analyst Routes', () => {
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

  describe('GET /process-analyst/metrics', () => {
    it('should return process metrics', async () => {
      const response = await request(app)
        .get('/process-analyst/metrics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBe(4);
      
      const metricNames = response.body.map((m: any) => m.name);
      expect(metricNames).toContain('Total Processes');
      expect(metricNames).toContain('Active Processes');
      expect(metricNames).toContain('Avg Cycle Time');
      expect(metricNames).toContain('Avg Throughput');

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
        .get('/process-analyst/metrics')
        .expect(401);
    });
  });

  describe('GET /process-analyst/workflow-efficiency', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Process Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'In Progress',
          boardId: board.id,
          position: 1
        }
      });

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
            status: 'BLOCKED'
          }
        ]
      });
    });

    it('should return workflow efficiency metrics', async () => {
      const response = await request(app)
        .get('/process-analyst/workflow-efficiency')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const workflow = response.body[0];
        expect(workflow).toHaveProperty('id');
        expect(workflow).toHaveProperty('processName');
        expect(workflow).toHaveProperty('cycleTime');
        expect(workflow).toHaveProperty('leadTime');
        expect(workflow).toHaveProperty('throughput');
        expect(workflow).toHaveProperty('efficiency');
        expect(workflow).toHaveProperty('bottlenecks');
        expect(workflow).toHaveProperty('status');
        
        expect(['optimal', 'needs-attention', 'critical']).toContain(workflow.status);
        expect(workflow.bottlenecks).toBeInstanceOf(Array);
        expect(typeof workflow.efficiency).toBe('number');
        expect(workflow.efficiency).toBeGreaterThanOrEqual(0);
        expect(workflow.efficiency).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('GET /process-analyst/bottlenecks', () => {
    it('should return process bottlenecks', async () => {
      const response = await request(app)
        .get('/process-analyst/bottlenecks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const bottleneck = response.body[0];
        expect(bottleneck).toHaveProperty('id');
        expect(bottleneck).toHaveProperty('process');
        expect(bottleneck).toHaveProperty('stage');
        expect(bottleneck).toHaveProperty('impact');
        expect(bottleneck).toHaveProperty('waitTime');
        expect(bottleneck).toHaveProperty('frequency');
        expect(bottleneck).toHaveProperty('recommendations');
        
        expect(['low', 'medium', 'high']).toContain(bottleneck.impact);
        expect(bottleneck.recommendations).toBeInstanceOf(Array);
        expect(typeof bottleneck.waitTime).toBe('number');
        expect(typeof bottleneck.frequency).toBe('number');
      }
    });
  });

  describe('GET /process-analyst/optimizations', () => {
    it('should return process optimizations', async () => {
      const response = await request(app)
        .get('/process-analyst/optimizations')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const optimization = response.body[0];
        expect(optimization).toHaveProperty('id');
        expect(optimization).toHaveProperty('process');
        expect(optimization).toHaveProperty('currentEfficiency');
        expect(optimization).toHaveProperty('proposedEfficiency');
        expect(optimization).toHaveProperty('estimatedROI');
        expect(optimization).toHaveProperty('implementationEffort');
        expect(optimization).toHaveProperty('recommendations');
        expect(optimization).toHaveProperty('priority');
        
        expect(['low', 'medium', 'high']).toContain(optimization.implementationEffort);
        expect(['low', 'medium', 'high']).toContain(optimization.priority);
        expect(optimization.recommendations).toBeInstanceOf(Array);
        expect(typeof optimization.currentEfficiency).toBe('number');
        expect(typeof optimization.proposedEfficiency).toBe('number');
        expect(typeof optimization.estimatedROI).toBe('number');
      }
    });
  });

  describe('POST /process-analyst/optimizations/:id/implement', () => {
    it('should implement optimization', async () => {
      const response = await request(app)
        .post('/process-analyst/optimizations/opt-123/implement')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'OPTIMIZATION_IMPLEMENTED',
          entityId: 'opt-123',
          userId,
          orgId
        }
      });
      expect(auditLog).toBeTruthy();
    });
  });

  describe('POST /process-analyst/process-maps', () => {
    it('should create process map', async () => {
      const processMapData = {
        processName: 'Customer Onboarding',
        description: 'Complete customer onboarding process',
        steps: [
          {
            name: 'Initial Contact',
            duration: 2,
            resources: ['Sales Rep'],
            dependencies: []
          },
          {
            name: 'Document Collection',
            duration: 24,
            resources: ['Customer', 'Admin'],
            dependencies: ['Initial Contact']
          },
          {
            name: 'Account Setup',
            duration: 4,
            resources: ['Technical Team'],
            dependencies: ['Document Collection']
          }
        ],
        stakeholders: ['Sales Team', 'Admin Team', 'Technical Team']
      };

      const response = await request(app)
        .post('/process-analyst/process-maps')
        .set('Authorization', `Bearer ${authToken}`)
        .send(processMapData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('processName', processMapData.processName);
      expect(response.body).toHaveProperty('description', processMapData.description);
      expect(response.body).toHaveProperty('steps', processMapData.steps);
      expect(response.body).toHaveProperty('stakeholders', processMapData.stakeholders);
      expect(response.body).toHaveProperty('createdBy', userId);
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/process-analyst/process-maps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /process-analyst/generate-pdd', () => {
    let boardId: string;

    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Test Process',
          projectId,
          type: 'KANBAN'
        }
      });
      boardId = board.id;

      const list = await prisma.list.create({
        data: {
          name: 'Process Steps',
          boardId: board.id,
          position: 1
        }
      });

      await prisma.task.create({
        data: {
          title: 'Process Step 1',
          description: 'First step in the process',
          listId: list.id,
          position: 1,
          status: 'DONE',
          priority: 'HIGH',
          assigneeId: userId
        }
      });
    });

    it('should generate PDD from process', async () => {
      const pddData = {
        processId: boardId,
        includeBottlenecks: true,
        includeOptimizations: true,
        includeROIAnalysis: false
      };

      const response = await request(app)
        .post('/process-analyst/generate-pdd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(pddData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('title');
      expect(response.body).toHaveProperty('type', 'PDD');
      expect(response.body).toHaveProperty('content');
      expect(response.body.title).toContain('Process');
    });

    it('should validate process exists', async () => {
      const pddData = {
        processId: 'non-existent-process',
        includeBottlenecks: true,
        includeOptimizations: true,
        includeROIAnalysis: false
      };

      await request(app)
        .post('/process-analyst/generate-pdd')
        .set('Authorization', `Bearer ${authToken}`)
        .send(pddData)
        .expect(500);
    });
  });

  describe('GET /process-analyst/analytics', () => {
    it('should return process analytics', async () => {
      const response = await request(app)
        .get('/process-analyst/analytics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('efficiencyTrend');
      expect(response.body).toHaveProperty('bottleneckAnalysis');
      expect(response.body).toHaveProperty('optimizationImpact');
      
      expect(response.body.efficiencyTrend).toBeInstanceOf(Array);
      expect(response.body.bottleneckAnalysis).toHaveProperty('total');
      expect(response.body.bottleneckAnalysis).toHaveProperty('byImpact');
      expect(response.body.optimizationImpact).toHaveProperty('totalOptimizations');
      expect(response.body.optimizationImpact).toHaveProperty('totalEstimatedROI');
    });
  });

  describe('POST /process-analyst/calculate-roi', () => {
    it('should calculate ROI for optimization', async () => {
      const roiData = {
        processId: 'process-123',
        currentCost: 10000,
        proposedCost: 7000,
        implementationCost: 5000,
        timeframe: 12
      };

      const response = await request(app)
        .post('/process-analyst/calculate-roi')
        .set('Authorization', `Bearer ${authToken}`)
        .send(roiData)
        .expect(200);

      expect(response.body).toHaveProperty('monthlySavings');
      expect(response.body).toHaveProperty('totalSavings');
      expect(response.body).toHaveProperty('implementationCost');
      expect(response.body).toHaveProperty('netROI');
      expect(response.body).toHaveProperty('roiPercentage');
      expect(response.body).toHaveProperty('paybackPeriod');
      expect(response.body).toHaveProperty('breakEvenMonth');
      
      expect(response.body.monthlySavings).toBe(3000); // 10000 - 7000
      expect(response.body.totalSavings).toBe(36000); // 3000 * 12
      expect(response.body.netROI).toBe(31000); // 36000 - 5000
      expect(response.body.paybackPeriod).toBe(2); // ceil(5000 / 3000)
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/process-analyst/calculate-roi')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /process-analyst/identify-bottlenecks', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Bottleneck Test Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Problematic List',
          boardId: board.id,
          position: 1
        }
      });

      // Create blocked tasks to trigger bottleneck detection
      await prisma.task.createMany({
        data: [
          {
            title: 'Blocked Task 1',
            listId: list.id,
            position: 1,
            status: 'BLOCKED'
          },
          {
            title: 'Blocked Task 2',
            listId: list.id,
            position: 2,
            status: 'BLOCKED'
          },
          {
            title: 'Unassigned Task',
            listId: list.id,
            position: 3,
            status: 'TODO'
            // No assigneeId - will trigger unassigned bottleneck
          }
        ]
      });
    });

    it('should identify process bottlenecks', async () => {
      const response = await request(app)
        .post('/process-analyst/identify-bottlenecks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('bottlenecks');
      expect(response.body.bottlenecks).toBeInstanceOf(Array);
      
      if (response.body.bottlenecks.length > 0) {
        const bottleneck = response.body.bottlenecks[0];
        expect(bottleneck).toHaveProperty('type');
        expect(bottleneck).toHaveProperty('location');
        expect(bottleneck).toHaveProperty('count');
        expect(bottleneck).toHaveProperty('severity');
        expect(bottleneck).toHaveProperty('recommendation');
        
        expect(['high', 'medium', 'low']).toContain(bottleneck.severity);
        expect(typeof bottleneck.count).toBe('number');
      }
    });
  });
});
