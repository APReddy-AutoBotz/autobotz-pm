/**
 * Integration tests for demo mode functionality
 * Tests the complete demo mode workflow across API and web application
 */

import request from 'supertest';
import { app } from '../../apps/api/src/index';
import { FLAGS } from '../../apps/api/src/config/flags';

// Mock the flags for testing
jest.mock('../../apps/api/src/config/flags', () => ({
  FLAGS: {
    DEMO_MODE: true,
    ENABLE_AI: true,
    AI_PROVIDER: 'mock'
  }
}));

describe('Demo Mode Integration Tests', () => {
  beforeAll(() => {
    // Ensure demo mode is enabled for all tests
    (FLAGS as any).DEMO_MODE = true;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Demo Status Endpoint', () => {
    it('should return demo mode status', async () => {
      const response = await request(app)
        .get('/api/demo/status')
        .expect(200);

      expect(response.body).toEqual({
        demoMode: true,
        message: 'Demo mode is active - all data is mocked and not persisted',
        availableEntities: expect.arrayContaining([
          'projects', 'tasks', 'documents', 'templates', 'flows', 'users', 'organizations'
        ]),
        mockDataCounts: expect.objectContaining({
          projects: expect.any(Number),
          tasks: expect.any(Number),
          documents: expect.any(Number)
        })
      });
    });
  });

  describe('Authentication in Demo Mode', () => {
    it('should allow login with any credentials in demo mode', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'anypassword'
        })
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('token');
      expect(response.body.user.email).toBe('test@example.com');
      expect(response.body.token).toMatch(/^demo-token-/);
    });

    it('should allow registration with any data in demo mode', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          name: 'New User',
          organizationName: 'Test Org'
        })
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('token');
      expect(response.body.user.email).toBe('newuser@example.com');
      expect(response.body.user.name).toBe('New User');
    });
  });

  describe('CRUD Operations in Demo Mode', () => {
    describe('Projects', () => {
      it('should return mock projects for GET requests', async () => {
        const response = await request(app)
          .get('/api/projects')
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
        
        // Validate project structure
        const project = response.body.data[0];
        expect(project).toHaveProperty('id');
        expect(project).toHaveProperty('name');
        expect(project).toHaveProperty('organizationId');
        expect(project).toHaveProperty('createdAt');
      });

      it('should return specific project by ID', async () => {
        const response = await request(app)
          .get('/api/projects/demo-project-1')
          .expect(200);

        expect(response.body.id).toBe('demo-project-1');
        expect(response.body).toHaveProperty('name');
        expect(response.body).toHaveProperty('description');
      });

      it('should create fake project for POST requests', async () => {
        const projectData = {
          name: 'Test Project',
          description: 'A test project for demo mode'
        };

        const response = await request(app)
          .post('/api/projects')
          .send(projectData)
          .expect(201);

        expect(response.body.name).toBe(projectData.name);
        expect(response.body.description).toBe(projectData.description);
        expect(response.body.id).toMatch(/^project-/);
        expect(response.body).toHaveProperty('createdAt');
        expect(response.body).toHaveProperty('updatedAt');
      });

      it('should update fake project for PUT requests', async () => {
        const updateData = {
          name: 'Updated Project Name'
        };

        const response = await request(app)
          .put('/api/projects/demo-project-1')
          .send(updateData)
          .expect(200);

        expect(response.body.name).toBe(updateData.name);
        expect(response.body.id).toBe('demo-project-1');
        expect(response.body).toHaveProperty('updatedAt');
      });

      it('should delete fake project for DELETE requests', async () => {
        await request(app)
          .delete('/api/projects/demo-project-1')
          .expect(204);
      });

      it('should return 404 for non-existent project', async () => {
        const response = await request(app)
          .get('/api/projects/non-existent')
          .expect(404);

        expect(response.body.error).toBe('Not found');
      });
    });

    describe('Tasks', () => {
      it('should return mock tasks for GET requests', async () => {
        const response = await request(app)
          .get('/api/tasks')
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(Array.isArray(response.body.data)).toBe(true);
        
        if (response.body.data.length > 0) {
          const task = response.body.data[0];
          expect(task).toHaveProperty('id');
          expect(task).toHaveProperty('title');
          expect(task).toHaveProperty('status');
          expect(task).toHaveProperty('projectId');
        }
      });

      it('should filter tasks by query parameters', async () => {
        const response = await request(app)
          .get('/api/tasks?status=in_progress')
          .expect(200);

        expect(response.body).toHaveProperty('data');
        // All returned tasks should have the filtered status
        response.body.data.forEach((task: any) => {
          expect(task.status).toBe('in_progress');
        });
      });
    });

    describe('Documents', () => {
      it('should return mock documents for GET requests', async () => {
        const response = await request(app)
          .get('/api/documents')
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(Array.isArray(response.body.data)).toBe(true);
        
        if (response.body.data.length > 0) {
          const document = response.body.data[0];
          expect(document).toHaveProperty('id');
          expect(document).toHaveProperty('title');
          expect(document).toHaveProperty('type');
          expect(document).toHaveProperty('content');
        }
      });
    });
  });

  describe('AI Features in Demo Mode', () => {
    it('should generate documents using demo AI provider', async () => {
      const transcriptData = {
        content: 'Meeting notes about project requirements and timeline',
        filename: 'meeting-notes.txt'
      };

      const response = await request(app)
        .post('/api/ai/documents/generate')
        .send({
          type: 'BRD',
          notes: transcriptData.content,
          templateId: 'demo-template-1'
        })
        .expect(200);

      expect(response.body).toHaveProperty('type', 'BRD');
      expect(response.body).toHaveProperty('title');
      expect(response.body).toHaveProperty('sections');
      expect(response.body.sections).toHaveLength(4);
      expect(response.body).toHaveProperty('extractedTasks');
      expect(Array.isArray(response.body.extractedTasks)).toBe(true);
    });

    it('should generate process flows using demo AI provider', async () => {
      const response = await request(app)
        .post('/api/ai/flows/generate')
        .send({
          source: 'notes',
          input: 'Current manual approval process that needs optimization'
        })
        .expect(200);

      expect(response.body).toHaveProperty('asIs');
      expect(response.body).toHaveProperty('toBe');
      expect(response.body.asIs).toHaveProperty('nodes');
      expect(response.body.asIs).toHaveProperty('edges');
      expect(response.body.toBe).toHaveProperty('nodes');
      expect(response.body.toBe).toHaveProperty('edges');
      expect(Array.isArray(response.body.asIs.nodes)).toBe(true);
      expect(Array.isArray(response.body.asIs.edges)).toBe(true);
    });

    it('should extract tasks using demo AI provider', async () => {
      const response = await request(app)
        .post('/api/ai/tasks/extract')
        .send({
          specification: 'Build a project management system with user authentication and task tracking'
        })
        .expect(200);

      expect(response.body).toHaveProperty('tasks');
      expect(Array.isArray(response.body.tasks)).toBe(true);
      expect(response.body.tasks.length).toBeGreaterThan(0);
      
      const task = response.body.tasks[0];
      expect(task).toHaveProperty('title');
      expect(task).toHaveProperty('description');
      expect(task).toHaveProperty('priority');
      expect(task).toHaveProperty('estimatedHours');
      expect(['low', 'medium', 'high']).toContain(task.priority);
    });
  });

  describe('Pagination and Filtering in Demo Mode', () => {
    it('should handle pagination parameters', async () => {
      const response = await request(app)
        .get('/api/projects?limit=1&offset=1')
        .expect(200);

      expect(response.body.limit).toBe(1);
      expect(response.body.offset).toBe(1);
      expect(response.body.data.length).toBeLessThanOrEqual(1);
    });

    it('should handle filtering parameters', async () => {
      const response = await request(app)
        .get('/api/projects?status=active')
        .expect(200);

      // All returned projects should match the filter
      response.body.data.forEach((project: any) => {
        expect(project.status).toBe('active');
      });
    });

    it('should handle organization filtering', async () => {
      const response = await request(app)
        .get('/api/projects?organizationId=demo-org-1')
        .expect(200);

      // All returned projects should belong to the specified organization
      response.body.data.forEach((project: any) => {
        expect(project.organizationId).toBe('demo-org-1');
      });
    });
  });

  describe('Error Handling in Demo Mode', () => {
    it('should handle malformed requests gracefully', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({
          // Missing required fields
        })
        .expect(201); // Demo mode should still create fake entity

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should handle invalid JSON gracefully', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Demo Mode Consistency', () => {
    it('should return consistent mock data across requests', async () => {
      const response1 = await request(app)
        .get('/api/projects/demo-project-1')
        .expect(200);

      const response2 = await request(app)
        .get('/api/projects/demo-project-1')
        .expect(200);

      expect(response1.body).toEqual(response2.body);
    });

    it('should maintain referential integrity in mock data', async () => {
      const projectsResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      const tasksResponse = await request(app)
        .get('/api/tasks')
        .expect(200);

      const projectIds = projectsResponse.body.data.map((p: any) => p.id);
      
      // All tasks should reference existing projects
      tasksResponse.body.data.forEach((task: any) => {
        expect(projectIds).toContain(task.projectId);
      });
    });
  });

  describe('Demo Mode Performance', () => {
    it('should respond quickly to requests', async () => {
      const startTime = Date.now();
      
      await request(app)
        .get('/api/projects')
        .expect(200);
      
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      // Should respond within 1 second
      expect(responseTime).toBeLessThan(1000);
    });

    it('should handle concurrent requests', async () => {
      const requests = Array(10).fill(null).map(() => 
        request(app).get('/api/projects').expect(200)
      );

      const responses = await Promise.all(requests);
      
      // All requests should succeed
      responses.forEach(response => {
        expect(response.body).toHaveProperty('data');
        expect(Array.isArray(response.body.data)).toBe(true);
      });
    });
  });
});