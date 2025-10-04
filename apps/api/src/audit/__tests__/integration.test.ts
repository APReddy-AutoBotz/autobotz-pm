import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { createAuditMiddleware } from '../middleware.js';
import { createAuditRoutes } from '../routes.js';

// Mock authentication middleware
const mockAuth = (req: any, res: any, next: any) => {
  req.user = {
    id: 'user123',
    orgId: 'org123',
    role: 'ADMIN'
  };
  next();
};

// Mock validation middleware
const mockValidation = (schema: any, source: string) => (req: any, res: any, next: any) => {
  if (source === 'query') {
    req.validatedQuery = req.query;
  } else if (source === 'params') {
    req.validatedParams = req.params;
  } else if (source === 'body') {
    req.validatedBody = req.body;
  }
  next();
};

vi.mock('../../auth/middleware.js', () => ({
  requireAuth: mockAuth,
  requireOrgAccess: mockAuth
}));

vi.mock('../../middleware/validation.js', () => ({
  validateRequest: mockValidation
}));

describe('Audit Logging Integration', () => {
  let app: express.Application;
  let mockPrisma: any;
  let auditLogs: any[];

  beforeEach(() => {
    auditLogs = [];
    
    mockPrisma = {
      auditLog: {
        create: vi.fn().mockImplementation((data) => {
          const log = {
            id: `log_${Date.now()}`,
            ...data.data,
            createdAt: new Date()
          };
          auditLogs.push(log);
          return Promise.resolve(log);
        }),
        findMany: vi.fn().mockImplementation(() => {
          return Promise.resolve(auditLogs.map(log => ({
            ...log,
            user: {
              id: log.userId,
              name: 'Test User',
              email: 'test@example.com'
            }
          })));
        }),
        count: vi.fn().mockImplementation(() => Promise.resolve(auditLogs.length)),
        deleteMany: vi.fn().mockImplementation(() => Promise.resolve({ count: auditLogs.length }))
      }
    };

    app = express();
    app.use(express.json());
    
    // Add audit middleware
    app.use(createAuditMiddleware(mockPrisma));
    
    // Add test routes that will trigger audit logging
    app.post('/test/tasks', mockAuth, (req, res) => {
      const task = {
        id: 'task123',
        title: req.body.title,
        description: req.body.description
      };
      res.status(201).json(task);
    });

    app.put('/test/tasks/:id', mockAuth, (req, res) => {
      const task = {
        id: req.params.id,
        title: req.body.title,
        description: req.body.description
      };
      res.json(task);
    });

    app.delete('/test/tasks/:id', mockAuth, (req, res) => {
      res.json({ success: true });
    });

    // Add audit routes
    app.use('/audit', createAuditRoutes(mockPrisma));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Audit Middleware Integration', () => {
    it('should log CREATE operations', async () => {
      const taskData = {
        title: 'Test Task',
        description: 'Test Description'
      };

      await request(app)
        .post('/test/tasks')
        .send(taskData)
        .expect(201);

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify({
            id: 'task123',
            title: 'Test Task',
            description: 'Test Description'
          }),
          userId: 'user123',
          orgId: 'org123'
        }
      });

      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].action).toBe('CREATE');
    });

    it('should log UPDATE operations', async () => {
      const updateData = {
        title: 'Updated Task',
        description: 'Updated Description'
      };

      await request(app)
        .put('/test/tasks/task123')
        .send(updateData)
        .expect(200);

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'UPDATE',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify(updateData),
          userId: 'user123',
          orgId: 'org123'
        }
      });

      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].action).toBe('UPDATE');
    });

    it('should log DELETE operations', async () => {
      await request(app)
        .delete('/test/tasks/task123')
        .expect(200);

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'DELETE',
          entityType: 'Task',
          entityId: 'task123',
          changes: null,
          userId: 'user123',
          orgId: 'org123'
        }
      });

      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].action).toBe('DELETE');
    });

    it('should not log GET operations', async () => {
      app.get('/test/tasks', mockAuth, (req, res) => {
        res.json([{ id: 'task123', title: 'Test Task' }]);
      });

      await request(app)
        .get('/test/tasks')
        .expect(200);

      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
      expect(auditLogs).toHaveLength(0);
    });

    it('should not log failed operations', async () => {
      app.post('/test/tasks/fail', mockAuth, (req, res) => {
        res.status(400).json({ error: 'Bad request' });
      });

      await request(app)
        .post('/test/tasks/fail')
        .send({ title: 'Test' })
        .expect(400);

      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
      expect(auditLogs).toHaveLength(0);
    });

    it('should handle audit logging errors gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.auditLog.create = vi.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .post('/test/tasks')
        .send({ title: 'Test Task' })
        .expect(201);

      // Request should still succeed even if audit logging fails
      expect(response.body.title).toBe('Test Task');
      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to log audit entry:', expect.any(Error));
      
      consoleErrorSpy.mockRestore();
    });
  });

  describe('Audit Routes Integration', () => {
    beforeEach(async () => {
      // Create some test audit logs
      await request(app)
        .post('/test/tasks')
        .send({ title: 'Task 1' });

      await request(app)
        .put('/test/tasks/task123')
        .send({ title: 'Updated Task 1' });

      await request(app)
        .delete('/test/tasks/task123');
    });

    it('should retrieve audit logs', async () => {
      const response = await request(app)
        .get('/audit/logs')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(3);
      expect(response.body.pagination).toEqual({
        page: 1,
        limit: 50,
        total: 3,
        totalPages: 1,
        hasNext: false,
        hasPrev: false
      });

      // Verify audit log structure
      const log = response.body.data[0];
      expect(log).toHaveProperty('id');
      expect(log).toHaveProperty('action');
      expect(log).toHaveProperty('entityType');
      expect(log).toHaveProperty('entityId');
      expect(log).toHaveProperty('userId');
      expect(log).toHaveProperty('orgId');
      expect(log).toHaveProperty('createdAt');
      expect(log).toHaveProperty('user');
      expect(log.user).toHaveProperty('name');
      expect(log.user).toHaveProperty('email');
    });

    it('should retrieve entity-specific audit logs', async () => {
      const response = await request(app)
        .get('/audit/entity/Task/task123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      
      // All logs should be for the specified entity
      response.body.data.forEach((log: any) => {
        expect(log.entityType).toBe('Task');
        expect(log.entityId).toBe('task123');
      });
    });

    it('should retrieve audit statistics', async () => {
      const response = await request(app)
        .get('/audit/stats')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalLogs');
      expect(response.body.data).toHaveProperty('actionBreakdown');
      expect(response.body.data).toHaveProperty('entityBreakdown');
      expect(response.body.data).toHaveProperty('userActivity');

      expect(response.body.data.totalLogs).toBe(3);
      expect(response.body.data.actionBreakdown).toHaveProperty('CREATE');
      expect(response.body.data.actionBreakdown).toHaveProperty('UPDATE');
      expect(response.body.data.actionBreakdown).toHaveProperty('DELETE');
    });

    it('should retrieve user activity', async () => {
      const response = await request(app)
        .get('/audit/user/user123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      
      // All logs should be for the specified user
      response.body.data.forEach((log: any) => {
        expect(log.userId).toBe('user123');
      });
    });

    it('should archive old logs', async () => {
      const response = await request(app)
        .post('/audit/archive')
        .send({ retentionDays: 365 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('archivedCount');
      expect(response.body.data).toHaveProperty('retentionDays', 365);
      expect(response.body.data).toHaveProperty('message');
    });
  });

  describe('End-to-End Audit Flow', () => {
    it('should create audit trail for complete task lifecycle', async () => {
      // Create task
      await request(app)
        .post('/test/tasks')
        .send({ title: 'Lifecycle Task', description: 'Test lifecycle' })
        .expect(201);

      // Update task
      await request(app)
        .put('/test/tasks/task123')
        .send({ title: 'Updated Lifecycle Task', description: 'Updated description' })
        .expect(200);

      // Delete task
      await request(app)
        .delete('/test/tasks/task123')
        .expect(200);

      // Verify complete audit trail
      const response = await request(app)
        .get('/audit/entity/Task/task123')
        .expect(200);

      const logs = response.body.data;
      expect(logs).toHaveLength(3);

      // Verify chronological order (newest first)
      expect(logs[0].action).toBe('DELETE');
      expect(logs[1].action).toBe('UPDATE');
      expect(logs[2].action).toBe('CREATE');

      // Verify changes are captured
      expect(logs[2].changes).toHaveProperty('title', 'Lifecycle Task');
      expect(logs[1].changes).toHaveProperty('title', 'Updated Lifecycle Task');
      expect(logs[0].changes).toBeNull(); // DELETE operations don't have changes
    });

    it('should maintain organization isolation', async () => {
      // All audit logs should be scoped to the user's organization
      await request(app)
        .post('/test/tasks')
        .send({ title: 'Org Task' })
        .expect(201);

      const response = await request(app)
        .get('/audit/logs')
        .expect(200);

      response.body.data.forEach((log: any) => {
        expect(log.orgId).toBe('org123');
      });
    });
  });
});
