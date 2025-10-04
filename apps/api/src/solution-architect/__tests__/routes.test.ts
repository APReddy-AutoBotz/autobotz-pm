import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { createTestApp } from '../../test-utils/app';
import { createTestUser, createTestOrg, createTestProject } from '../../test-utils/factories';

const prisma = new PrismaClient();

describe('Solution Architect Routes', () => {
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

  describe('GET /solution-architect/metrics', () => {
    it('should return architecture metrics', async () => {
      const response = await request(app)
        .get('/solution-architect/metrics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBe(4);
      
      const metricNames = response.body.map((m: any) => m.name);
      expect(metricNames).toContain('System Health');
      expect(metricNames).toContain('Avg Response Time');
      expect(metricNames).toContain('Technical Debt Items');
      expect(metricNames).toContain('Critical Risks');

      response.body.forEach((metric: any) => {
        expect(metric).toHaveProperty('id');
        expect(metric).toHaveProperty('name');
        expect(metric).toHaveProperty('value');
        expect(metric).toHaveProperty('change');
        expect(metric).toHaveProperty('trend');
        expect(metric).toHaveProperty('status');
        expect(['up', 'down', 'stable']).toContain(metric.trend);
        expect(['healthy', 'warning', 'critical']).toContain(metric.status);
      });
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/solution-architect/metrics')
        .expect(401);
    });
  });

  describe('GET /solution-architect/system-health', () => {
    beforeEach(async () => {
      const board = await prisma.board.create({
        data: {
          name: 'System Board',
          projectId,
          type: 'KANBAN'
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'Components',
          boardId: board.id,
          position: 1
        }
      });

      await prisma.task.createMany({
        data: [
          {
            title: 'Component 1',
            listId: list.id,
            position: 1,
            status: 'DONE'
          },
          {
            title: 'Component 2',
            listId: list.id,
            position: 2,
            status: 'BLOCKED'
          }
        ]
      });
    });

    it('should return system health status', async () => {
      const response = await request(app)
        .get('/solution-architect/system-health')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      
      if (response.body.length > 0) {
        const system = response.body[0];
        expect(system).toHaveProperty('id');
        expect(system).toHaveProperty('system');
        expect(system).toHaveProperty('status');
        expect(system).toHaveProperty('uptime');
        expect(system).toHaveProperty('responseTime');
        expect(system).toHaveProperty('errorRate');
        expect(system).toHaveProperty('lastCheck');
        expect(system).toHaveProperty('dependencies');
        
        expect(['healthy', 'degraded', 'down']).toContain(system.status);
        expect(system.dependencies).toBeInstanceOf(Array);
        expect(typeof system.uptime).toBe('number');
        expect(typeof system.responseTime).toBe('number');
        expect(typeof system.errorRate).toBe('number');
      }
    });
  });

  describe('GET /solution-architect/technical-debt', () => {
    it('should return technical debt items', async () => {
      const response = await request(app)
        .get('/solution-architect/technical-debt')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const debt = response.body[0];
      expect(debt).toHaveProperty('id');
      expect(debt).toHaveProperty('component');
      expect(debt).toHaveProperty('type');
      expect(debt).toHaveProperty('severity');
      expect(debt).toHaveProperty('description');
      expect(debt).toHaveProperty('estimatedEffort');
      expect(debt).toHaveProperty('impact');
      expect(debt).toHaveProperty('recommendations');
      expect(debt).toHaveProperty('createdBy');
      expect(debt).toHaveProperty('createdAt');
      
      expect(['code-quality', 'security', 'performance', 'maintainability']).toContain(debt.type);
      expect(['low', 'medium', 'high', 'critical']).toContain(debt.severity);
      expect(debt.recommendations).toBeInstanceOf(Array);
      expect(typeof debt.estimatedEffort).toBe('number');
    });
  });

  describe('POST /solution-architect/technical-debt/:id/address', () => {
    it('should address technical debt', async () => {
      const response = await request(app)
        .post('/solution-architect/technical-debt/debt-123/address')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'TECHNICAL_DEBT_ADDRESSED',
          entityId: 'debt-123',
          userId,
          orgId
        }
      });
      expect(auditLog).toBeTruthy();
    });
  });

  describe('GET /solution-architect/technical-risks', () => {
    it('should return technical risks', async () => {
      const response = await request(app)
        .get('/solution-architect/technical-risks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const risk = response.body[0];
      expect(risk).toHaveProperty('id');
      expect(risk).toHaveProperty('risk');
      expect(risk).toHaveProperty('category');
      expect(risk).toHaveProperty('probability');
      expect(risk).toHaveProperty('impact');
      expect(risk).toHaveProperty('mitigation');
      expect(risk).toHaveProperty('owner');
      expect(risk).toHaveProperty('dueDate');
      expect(risk).toHaveProperty('createdBy');
      expect(risk).toHaveProperty('createdAt');
      
      expect(['security', 'performance', 'scalability', 'reliability']).toContain(risk.category);
      expect(['low', 'medium', 'high']).toContain(risk.probability);
      expect(['low', 'medium', 'high']).toContain(risk.impact);
      expect(risk.mitigation).toBeInstanceOf(Array);
    });
  });

  describe('POST /solution-architect/technical-risks/:id/mitigate', () => {
    it('should mitigate technical risk', async () => {
      const response = await request(app)
        .post('/solution-architect/technical-risks/risk-123/mitigate')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'TECHNICAL_RISK_MITIGATED',
          entityId: 'risk-123',
          userId,
          orgId
        }
      });
      expect(auditLog).toBeTruthy();
    });
  });

  describe('GET /solution-architect/system-integrations', () => {
    it('should return system integrations', async () => {
      const response = await request(app)
        .get('/solution-architect/system-integrations')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      
      const integration = response.body[0];
      expect(integration).toHaveProperty('id');
      expect(integration).toHaveProperty('fromSystem');
      expect(integration).toHaveProperty('toSystem');
      expect(integration).toHaveProperty('type');
      expect(integration).toHaveProperty('status');
      expect(integration).toHaveProperty('dataFlow');
      expect(integration).toHaveProperty('dependencies');
      
      expect(['api', 'database', 'message-queue', 'file-transfer']).toContain(integration.type);
      expect(['active', 'deprecated', 'planned']).toContain(integration.status);
      expect(['bidirectional', 'unidirectional']).toContain(integration.dataFlow);
      expect(integration.dependencies).toBeInstanceOf(Array);
    });
  });

  describe('POST /solution-architect/system-integrations', () => {
    it('should create system integration', async () => {
      const integrationData = {
        fromSystem: 'Web Application',
        toSystem: 'Database Service',
        type: 'database' as const,
        dataFlow: 'bidirectional' as const,
        dependencies: ['Connection Pool', 'ORM'],
        description: 'Primary data access layer'
      };

      const response = await request(app)
        .post('/solution-architect/system-integrations')
        .set('Authorization', `Bearer ${authToken}`)
        .send(integrationData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('fromSystem', integrationData.fromSystem);
      expect(response.body).toHaveProperty('toSystem', integrationData.toSystem);
      expect(response.body).toHaveProperty('type', integrationData.type);
      expect(response.body).toHaveProperty('dataFlow', integrationData.dataFlow);
      expect(response.body).toHaveProperty('dependencies', integrationData.dependencies);
      expect(response.body).toHaveProperty('status', 'planned');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/solution-architect/system-integrations')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /solution-architect/generate-tech-spec', () => {
    it('should generate technical specification', async () => {
      const techSpecData = {
        systemId: projectId,
        includeHealthMetrics: true,
        includeTechnicalDebt: true,
        includeRiskAssessment: true,
        includeIntegrationMap: false
      };

      const response = await request(app)
        .post('/solution-architect/generate-tech-spec')
        .set('Authorization', `Bearer ${authToken}`)
        .send(techSpecData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('title');
      expect(response.body).toHaveProperty('type', 'TRD');
      expect(response.body).toHaveProperty('content');
      expect(response.body.title).toContain('Technical Specification');
    });

    it('should validate system exists', async () => {
      const techSpecData = {
        systemId: 'non-existent-system',
        includeHealthMetrics: true,
        includeTechnicalDebt: true,
        includeRiskAssessment: true,
        includeIntegrationMap: false
      };

      await request(app)
        .post('/solution-architect/generate-tech-spec')
        .set('Authorization', `Bearer ${authToken}`)
        .send(techSpecData)
        .expect(500);
    });
  });

  describe('GET /solution-architect/analytics', () => {
    it('should return architecture analytics', async () => {
      const response = await request(app)
        .get('/solution-architect/analytics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('systemHealthTrend');
      expect(response.body).toHaveProperty('technicalDebtTrend');
      expect(response.body).toHaveProperty('riskAssessment');
      
      expect(response.body.systemHealthTrend).toBeInstanceOf(Array);
      expect(response.body.technicalDebtTrend).toHaveProperty('total');
      expect(response.body.technicalDebtTrend).toHaveProperty('byType');
      expect(response.body.technicalDebtTrend).toHaveProperty('bySeverity');
      expect(response.body.riskAssessment).toHaveProperty('total');
      expect(response.body.riskAssessment).toHaveProperty('byCategory');
    });
  });

  describe('POST /solution-architect/assess-dependencies', () => {
    it('should assess system dependencies', async () => {
      const response = await request(app)
        .post('/solution-architect/assess-dependencies')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('totalSystems');
      expect(response.body).toHaveProperty('totalIntegrations');
      expect(response.body).toHaveProperty('criticalSystems');
      expect(response.body).toHaveProperty('singlePointsOfFailure');
      expect(response.body).toHaveProperty('avgDependenciesPerSystem');
      
      expect(response.body.criticalSystems).toBeInstanceOf(Array);
      expect(response.body.singlePointsOfFailure).toBeInstanceOf(Array);
      expect(typeof response.body.totalSystems).toBe('number');
      expect(typeof response.body.totalIntegrations).toBe('number');
    });
  });

  describe('POST /solution-architect/technical-risks', () => {
    it('should create technical risk', async () => {
      const riskData = {
        risk: 'Database Connection Pool Exhaustion',
        category: 'performance' as const,
        probability: 'medium' as const,
        impact: 'high' as const,
        mitigation: ['Increase pool size', 'Implement connection monitoring', 'Add circuit breaker'],
        owner: 'DevOps Team',
        dueDate: '2024-03-15'
      };

      const response = await request(app)
        .post('/solution-architect/technical-risks')
        .set('Authorization', `Bearer ${authToken}`)
        .send(riskData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('risk', riskData.risk);
      expect(response.body).toHaveProperty('category', riskData.category);
      expect(response.body).toHaveProperty('probability', riskData.probability);
      expect(response.body).toHaveProperty('impact', riskData.impact);
      expect(response.body).toHaveProperty('mitigation', riskData.mitigation);
      expect(response.body).toHaveProperty('owner', riskData.owner);
      expect(response.body).toHaveProperty('dueDate', riskData.dueDate);
      expect(response.body).toHaveProperty('createdBy', userId);
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/solution-architect/technical-risks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /solution-architect/technical-debt', () => {
    it('should create technical debt item', async () => {
      const debtData = {
        component: 'User Authentication Module',
        type: 'security' as const,
        severity: 'high' as const,
        description: 'Using deprecated authentication library with known vulnerabilities',
        estimatedEffort: 32,
        impact: 'Security risk and potential compliance violations',
        recommendations: ['Upgrade to latest auth library', 'Implement security audit', 'Add penetration testing']
      };

      const response = await request(app)
        .post('/solution-architect/technical-debt')
        .set('Authorization', `Bearer ${authToken}`)
        .send(debtData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('component', debtData.component);
      expect(response.body).toHaveProperty('type', debtData.type);
      expect(response.body).toHaveProperty('severity', debtData.severity);
      expect(response.body).toHaveProperty('description', debtData.description);
      expect(response.body).toHaveProperty('estimatedEffort', debtData.estimatedEffort);
      expect(response.body).toHaveProperty('impact', debtData.impact);
      expect(response.body).toHaveProperty('recommendations', debtData.recommendations);
      expect(response.body).toHaveProperty('createdBy', userId);
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/solution-architect/technical-debt')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });
});
