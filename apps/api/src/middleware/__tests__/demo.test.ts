/**
 * Tests for demo mode middleware
 */

import { Request, Response, NextFunction } from 'express';
import { 
  demoMiddleware, 
  demoReadMiddleware, 
  demoWriteMiddleware, 
  demoStatusHandler,
  generateFakeId,
  DEMO_MOCK_DATA 
} from '../demo';
import { FLAGS } from '../../config/flags';

// Mock the flags
jest.mock('../../config/flags', () => ({
  FLAGS: {
    DEMO_MODE: false
  }
}));

describe('Demo Mode Middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = {
      method: 'GET',
      params: {},
      query: {},
      body: {}
    };
    res = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn()
    };
    next = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateFakeId', () => {
    it('should generate unique IDs with prefix', () => {
      const id1 = generateFakeId('test');
      const id2 = generateFakeId('test');
      
      expect(id1).toMatch(/^test-/);
      expect(id2).toMatch(/^test-/);
      expect(id1).not.toBe(id2);
    });

    it('should use default prefix when none provided', () => {
      const id = generateFakeId();
      expect(id).toMatch(/^demo-/);
    });
  });

  describe('demoReadMiddleware', () => {
    it('should pass through when demo mode is disabled', () => {
      (FLAGS as any).DEMO_MODE = false;
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it('should return mock data for list requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'GET';
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.json).toHaveBeenCalledWith({
        data: DEMO_MOCK_DATA.projects,
        total: DEMO_MOCK_DATA.projects.length,
        limit: 10,
        offset: 0
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should return single entity for ID requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'GET';
      req.params = { id: 'demo-project-1' };
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.json).toHaveBeenCalledWith(DEMO_MOCK_DATA.projects[0]);
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 404 for non-existent entity in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'GET';
      req.params = { id: 'non-existent' };
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Not found',
        message: 'projects with id non-existent not found'
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should apply query filters in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'GET';
      req.query = { status: 'active' };
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      const expectedData = DEMO_MOCK_DATA.projects.filter(p => p.status === 'active');
      expect(res.json).toHaveBeenCalledWith({
        data: expectedData,
        total: expectedData.length,
        limit: 10,
        offset: 0
      });
    });

    it('should apply pagination in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'GET';
      req.query = { limit: '1', offset: '1' };
      const middleware = demoReadMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.json).toHaveBeenCalledWith({
        data: [DEMO_MOCK_DATA.projects[1]],
        total: DEMO_MOCK_DATA.projects.length,
        limit: 1,
        offset: 1
      });
    });
  });

  describe('demoWriteMiddleware', () => {
    it('should pass through when demo mode is disabled', () => {
      (FLAGS as any).DEMO_MODE = false;
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it('should handle POST requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'POST';
      req.body = { name: 'Test Project', description: 'Test description' };
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Project',
          description: 'Test description',
          id: expect.stringMatching(/^project-/),
          createdAt: expect.any(String),
          updatedAt: expect.any(String)
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should handle PUT requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'PUT';
      req.params = { id: 'demo-project-1' };
      req.body = { name: 'Updated Project' };
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ...DEMO_MOCK_DATA.projects[0],
          name: 'Updated Project',
          updatedAt: expect.any(String)
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should handle PATCH requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'PATCH';
      req.params = { id: 'demo-project-1' };
      req.body = { description: 'Updated description' };
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ...DEMO_MOCK_DATA.projects[0],
          description: 'Updated description',
          updatedAt: expect.any(String)
        })
      );
    });

    it('should handle DELETE requests in demo mode', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'DELETE';
      req.params = { id: 'demo-project-1' };
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.status).toHaveBeenCalledWith(204);
      expect(res.send).toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 404 for non-existent entity in write operations', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'PUT';
      req.params = { id: 'non-existent' };
      req.body = { name: 'Updated' };
      const middleware = demoWriteMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Not found',
        message: 'projects with id non-existent not found'
      });
    });
  });

  describe('demoMiddleware (combined)', () => {
    it('should handle both read and write operations', () => {
      (FLAGS as any).DEMO_MODE = true;
      const middleware = demoMiddleware('projects');
      
      // Test GET request
      req.method = 'GET';
      middleware(req as Request, res as Response, next);
      expect(res.json).toHaveBeenCalled();
      
      // Reset mocks
      jest.clearAllMocks();
      
      // Test POST request
      req.method = 'POST';
      req.body = { name: 'New Project' };
      middleware(req as Request, res as Response, next);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should pass through non-CRUD methods', () => {
      (FLAGS as any).DEMO_MODE = true;
      req.method = 'OPTIONS';
      const middleware = demoMiddleware('projects');
      
      middleware(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });

  describe('demoStatusHandler', () => {
    it('should return 404 when demo mode is disabled', () => {
      (FLAGS as any).DEMO_MODE = false;
      
      demoStatusHandler(req as Request, res as Response);
      
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Demo mode not enabled' });
    });

    it('should return demo status when demo mode is enabled', () => {
      (FLAGS as any).DEMO_MODE = true;
      
      demoStatusHandler(req as Request, res as Response);
      
      expect(res.json).toHaveBeenCalledWith({
        demoMode: true,
        message: 'Demo mode is active - all data is mocked and not persisted',
        availableEntities: Object.keys(DEMO_MOCK_DATA),
        mockDataCounts: expect.objectContaining({
          projects: DEMO_MOCK_DATA.projects.length,
          tasks: DEMO_MOCK_DATA.tasks.length,
          documents: DEMO_MOCK_DATA.documents.length
        })
      });
    });
  });

  describe('Mock Data Validation', () => {
    it('should have valid mock data structure', () => {
      expect(DEMO_MOCK_DATA).toHaveProperty('projects');
      expect(DEMO_MOCK_DATA).toHaveProperty('tasks');
      expect(DEMO_MOCK_DATA).toHaveProperty('documents');
      expect(DEMO_MOCK_DATA).toHaveProperty('templates');
      expect(DEMO_MOCK_DATA).toHaveProperty('flows');
      expect(DEMO_MOCK_DATA).toHaveProperty('users');
      expect(DEMO_MOCK_DATA).toHaveProperty('organizations');
      
      // Validate projects have required fields
      DEMO_MOCK_DATA.projects.forEach(project => {
        expect(project).toHaveProperty('id');
        expect(project).toHaveProperty('name');
        expect(project).toHaveProperty('organizationId');
        expect(project).toHaveProperty('createdAt');
        expect(project).toHaveProperty('updatedAt');
      });
      
      // Validate tasks have required fields
      DEMO_MOCK_DATA.tasks.forEach(task => {
        expect(task).toHaveProperty('id');
        expect(task).toHaveProperty('title');
        expect(task).toHaveProperty('status');
        expect(task).toHaveProperty('projectId');
        expect(task).toHaveProperty('createdAt');
      });
    });

    it('should have consistent relationships in mock data', () => {
      // Check that task projectIds reference existing projects
      const projectIds = DEMO_MOCK_DATA.projects.map(p => p.id);
      DEMO_MOCK_DATA.tasks.forEach(task => {
        expect(projectIds).toContain(task.projectId);
      });
      
      // Check that documents reference existing projects and users
      const userIds = DEMO_MOCK_DATA.users.map(u => u.id);
      DEMO_MOCK_DATA.documents.forEach(doc => {
        if (doc.projectId) {
          expect(projectIds).toContain(doc.projectId);
        }
        expect(userIds).toContain(doc.authorId);
      });
    });
  });
});