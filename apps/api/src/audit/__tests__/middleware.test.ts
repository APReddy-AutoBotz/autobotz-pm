import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { createAuditMiddleware, setAuditInfo, logAudit, AuditableRequest } from '../middleware.js';

// Mock Prisma
const mockPrisma = {
  auditLog: {
    create: vi.fn()
  }
} as unknown as PrismaClient;

describe('Audit Middleware', () => {
  let req: Partial<AuditableRequest>;
  let res: Partial<Response>;
  let next: NextFunction;
  let middleware: ReturnType<typeof createAuditMiddleware>;

  beforeEach(() => {
    req = {
      method: 'POST',
      path: '/tasks',
      route: { path: '/tasks' },
      params: {},
      body: { title: 'Test Task', description: 'Test Description' },
      user: {
        id: 'user123',
        orgId: 'org123'
      },
      headers: {}
    };

    res = {
      statusCode: 201,
      json: vi.fn().mockReturnThis()
    };

    next = vi.fn();
    middleware = createAuditMiddleware(mockPrisma);

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createAuditMiddleware', () => {
    it('should skip audit logging for GET requests', async () => {
      req.method = 'GET';
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      expect(next).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('should skip audit logging for unauthenticated requests', async () => {
      req.user = undefined;
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      expect(next).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('should log audit entry for successful POST request', async () => {
      const originalJson = res.json!;
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      const responseBody = { id: 'task123', title: 'Test Task' };
      await (res.json as any)(responseBody);
      
      expect(next).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify(responseBody),
          userId: 'user123',
          orgId: 'org123'
        }
      });
    });

    it('should log audit entry for PUT request', async () => {
      req.method = 'PUT';
      req.params = { id: 'task123' };
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      const responseBody = { id: 'task123', title: 'Updated Task' };
      await (res.json as any)(responseBody);
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'UPDATE',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify(req.body),
          userId: 'user123',
          orgId: 'org123'
        }
      });
    });

    it('should log audit entry for DELETE request', async () => {
      req.method = 'DELETE';
      req.params = { id: 'task123' };
      res.statusCode = 200;
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      await (res.json as any)({ success: true });
      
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
    });

    it('should not log audit entry for failed requests', async () => {
      res.statusCode = 400;
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate error response
      await (res.json as any)({ error: 'Bad request' });
      
      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('should use custom audit info when set on request', async () => {
      req.auditLog = {
        action: 'CUSTOM_ACTION',
        entityType: 'CustomEntity',
        entityId: 'custom123',
        changes: { custom: 'data' }
      };
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      await (res.json as any)({ success: true });
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'CUSTOM_ACTION',
          entityType: 'CustomEntity',
          entityId: 'custom123',
          changes: JSON.stringify({ custom: 'data' }),
          userId: 'user123',
          orgId: 'org123'
        }
      });
    });

    it('should sanitize sensitive data from changes', async () => {
      req.body = {
        title: 'Test Task',
        password: 'secret123',
        token: 'abc123',
        description: 'Normal field'
      };
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      const responseBody = { id: 'task123' };
      await (res.json as any)(responseBody);
      
      const expectedChanges = {
        title: 'Test Task',
        password: '[REDACTED]',
        token: '[REDACTED]',
        description: 'Normal field'
      };
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'CREATE',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify(expectedChanges),
          userId: 'user123',
          orgId: 'org123'
        }
      });
    });

    it('should handle different entity types based on URL path', async () => {
      const testCases = [
        { path: '/organizations', entityType: 'Organization' },
        { path: '/projects', entityType: 'Project' },
        { path: '/comments', entityType: 'Comment' },
        { path: '/files', entityType: 'Attachment' },
        { path: '/admin/tokens', entityType: 'ApiToken' }
      ];

      for (const testCase of testCases) {
        vi.clearAllMocks();
        req.path = testCase.path;
        req.route = { path: testCase.path };
        
        await middleware(req as AuditableRequest, res as Response, next);
        
        // Simulate successful response
        const responseBody = { id: 'entity123' };
        await (res.json as any)(responseBody);
        
        expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
          data: {
            action: 'CREATE',
            entityType: testCase.entityType,
            entityId: 'entity123',
            changes: JSON.stringify(responseBody),
            userId: 'user123',
            orgId: 'org123'
          }
        });
      }
    });

    it('should handle audit logging errors gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.auditLog.create = vi.fn().mockRejectedValue(new Error('Database error'));
      
      await middleware(req as AuditableRequest, res as Response, next);
      
      // Simulate successful response
      await (res.json as any)({ id: 'task123' });
      
      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to log audit entry:', expect.any(Error));
      consoleErrorSpy.mockRestore();
    });
  });

  describe('setAuditInfo', () => {
    it('should set audit info on request', () => {
      const req = {} as AuditableRequest;
      
      setAuditInfo(req, 'CUSTOM_ACTION', 'Task', 'task123', { field: 'value' });
      
      expect(req.auditLog).toEqual({
        action: 'CUSTOM_ACTION',
        entityType: 'Task',
        entityId: 'task123',
        changes: { field: 'value' }
      });
    });

    it('should sanitize changes when setting audit info', () => {
      const req = {} as AuditableRequest;
      
      setAuditInfo(req, 'UPDATE', 'User', 'user123', { 
        name: 'John',
        password: 'secret123'
      });
      
      expect(req.auditLog?.changes).toEqual({
        name: 'John',
        password: '[REDACTED]'
      });
    });
  });

  describe('logAudit', () => {
    it('should manually log audit entry', async () => {
      const entry = {
        action: 'MANUAL_ACTION',
        entityType: 'Task',
        entityId: 'task123',
        changes: { field: 'value' },
        userId: 'user123',
        orgId: 'org123'
      };
      
      await logAudit(mockPrisma, entry);
      
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'MANUAL_ACTION',
          entityType: 'Task',
          entityId: 'task123',
          changes: JSON.stringify({ field: 'value' }),
          userId: 'user123',
          orgId: 'org123'
        }
      });
    });

    it('should handle manual logging errors', async () => {
      mockPrisma.auditLog.create = vi.fn().mockRejectedValue(new Error('Database error'));
      
      const entry = {
        action: 'MANUAL_ACTION',
        entityType: 'Task',
        entityId: 'task123',
        userId: 'user123',
        orgId: 'org123'
      };
      
      await expect(logAudit(mockPrisma, entry)).rejects.toThrow('Database error');
    });
  });
});
