import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, prisma } from '../setup.js';
import { setupTestScenario } from '../data/test-scenarios.js';

describe('User Scenarios E2E Tests', () => {
  describe('Small Team Scenario', () => {
    let scenarioData: any;
    let adminToken: string;
    let dev1Token: string;
    let dev2Token: string;

    beforeEach(async () => {
      scenarioData = await setupTestScenario(prisma, 'Small Team Scenario');
      
      // Get auth tokens for users
      const adminLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'admin@smallteam.com',
          password: 'password123'
        });
      adminToken = adminLogin.body.token;

      const dev1Login = await request(app)
        .post('/auth/login')
        .send({
          email: 'dev1@smallteam.com',
          password: 'password123'
        });
      dev1Token = dev1Login.body.token;

      const dev2Login = await request(app)
        .post('/auth/login')
        .send({
          email: 'dev2@smallteam.com',
          password: 'password123'
        });
      dev2Token = dev2Login.body.token;
    });

    it('should handle daily standup workflow', async () => {
      // Admin requests standup synthesis
      const standupResponse = await request(app)
        .post('/ai/standup-synth')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dateRange: {
            start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            end: new Date().toISOString()
          }
        });

      if (standupResponse.status === 501) {
        // AI disabled, check that it returns proper message
        expect(standupResponse.body.error.message).toContain('AI features are not enabled');
      } else {
        // AI enabled, check synthesis
        expect(standupResponse.status).toBe(200);
        expect(standupResponse.body).toHaveProperty('synthesis');
      }

      // Team members update their task status
      await request(app)
        .patch('/tasks/small-team-task-1')
        .set('Authorization', `Bearer ${dev1Token}`)
        .send({
          status: 'IN_PROGRESS'
        })
        .expect(200);

      await request(app)
        .patch('/tasks/small-team-task-2')
        .set('Authorization', `Bearer ${dev2Token}`)
        .send({
          status: 'DONE'
        })
        .expect(200);

      // Add standup comments
      await request(app)
        .post('/tasks/small-team-task-1/comments')
        .set('Authorization', `Bearer ${dev1Token}`)
        .send({
          content: 'Started working on the homepage design. Will have mockups ready by EOD.'
        })
        .expect(201);

      await request(app)
        .post('/tasks/small-team-task-2/comments')
        .set('Authorization', `Bearer ${dev2Token}`)
        .send({
          content: 'Navigation component is complete and responsive. Ready for review.'
        })
        .expect(201);
    });

    it('should handle project planning workflow', async () => {
      // Admin creates new project
      const newProjectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Q2 Marketing Campaign',
          description: 'Marketing campaign for Q2 product launch'
        })
        .expect(201);

      const projectId = newProjectResponse.body.id;

      // Create board for the project
      const boardResponse = await request(app)
        .post(`/projects/${projectId}/boards`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Campaign Planning',
          type: 'KANBAN'
        })
        .expect(201);

      const boardId = boardResponse.body.id;

      // Get default lists
      const listsResponse = await request(app)
        .get(`/boards/${boardId}/lists`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const listId = listsResponse.body[0].id;

      // Use AI to generate tasks from specification
      const specToTasksResponse = await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          specification: `
            Marketing Campaign Requirements:
            - Create landing page design
            - Develop email marketing templates
            - Set up social media campaigns
            - Prepare press release
            - Coordinate with influencers
            - Track campaign metrics
          `,
          projectId: projectId,
          listId: listId
        });

      if (specToTasksResponse.status === 501) {
        // AI disabled, create tasks manually
        const manualTasks = [
          'Create landing page design',
          'Develop email marketing templates',
          'Set up social media campaigns',
          'Prepare press release',
          'Coordinate with influencers',
          'Track campaign metrics'
        ];

        for (let i = 0; i < manualTasks.length; i++) {
          await request(app)
            .post('/tasks')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              title: manualTasks[i],
              description: `Task for marketing campaign: ${manualTasks[i]}`,
              listId: listId,
              priority: i < 2 ? 'HIGH' : 'MEDIUM',
              assigneeId: i % 2 === 0 ? scenarioData.users[1].id : scenarioData.users[2].id
            })
            .expect(201);
        }
      } else {
        // AI enabled, verify generated tasks
        expect(specToTasksResponse.status).toBe(200);
        expect(specToTasksResponse.body.tasks).toBeDefined();
        expect(specToTasksResponse.body.tasks.length).toBeGreaterThan(0);
      }

      // Verify tasks were created
      const tasksResponse = await request(app)
        .get(`/tasks?projectId=${projectId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(tasksResponse.body.length).toBeGreaterThan(0);
    });

    it('should handle task collaboration workflow', async () => {
      const taskId = 'small-team-task-1';

      // Dev1 adds initial comment
      await request(app)
        .post(`/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${dev1Token}`)
        .send({
          content: 'Starting work on this task. @dev2@smallteam.com can you help with the CSS?'
        })
        .expect(201);

      // Dev2 responds to mention
      await request(app)
        .post(`/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${dev2Token}`)
        .send({
          content: 'Sure! I can help with the responsive styles. Let me know when you have the base layout ready.'
        })
        .expect(201);

      // Dev1 uploads design mockup
      await request(app)
        .post(`/tasks/${taskId}/attachments`)
        .set('Authorization', `Bearer ${dev1Token}`)
        .attach('file', Buffer.from('mockup design content'), 'homepage-mockup.png')
        .expect(201);

      // Admin reviews and adds feedback
      await request(app)
        .post(`/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          content: 'Mockup looks great! Please make sure to include the new brand colors in the final design.'
        })
        .expect(201);

      // Update task with custom field values
      const customFieldResponse = await request(app)
        .post('/custom-fields')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Design Review Status',
          type: 'SELECT',
          options: ['Pending', 'In Review', 'Approved', 'Needs Changes']
        })
        .expect(201);

      await request(app)
        .post(`/tasks/${taskId}/custom-values`)
        .set('Authorization', `Bearer ${dev1Token}`)
        .send({
          fieldId: customFieldResponse.body.id,
          value: 'In Review'
        })
        .expect(201);

      // Verify all comments and attachments
      const taskDetailsResponse = await request(app)
        .get(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(taskDetailsResponse.body.comments.length).toBe(3);
      expect(taskDetailsResponse.body.attachments.length).toBe(1);
      expect(taskDetailsResponse.body.customValues.length).toBe(2); // Including existing ones from scenario
    });

    it('should handle reporting and analytics workflow', async () => {
      // Admin generates overdue tasks report
      const overdueResponse = await request(app)
        .get('/reports/overdue')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(overdueResponse.body).toHaveProperty('tasks');
      expect(overdueResponse.body).toHaveProperty('summary');

      // Generate weekly tasks report
      const weeklyResponse = await request(app)
        .get('/reports/weekly')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(weeklyResponse.body).toHaveProperty('tasks');
      expect(weeklyResponse.body).toHaveProperty('summary');

      // Generate blocked tasks report
      const blockedResponse = await request(app)
        .get('/reports/blocked')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(blockedResponse.body).toHaveProperty('tasks');

      // Create saved view for high priority tasks
      const savedViewResponse = await request(app)
        .post('/saved-views')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'High Priority This Week',
          filters: {
            priority: ['HIGH'],
            dueDate: {
              start: new Date().toISOString(),
              end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
            }
          }
        })
        .expect(201);

      // Use saved view
      const filteredTasksResponse = await request(app)
        .get(`/saved-views/${savedViewResponse.body.id}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(filteredTasksResponse.body)).toBe(true);
    });

    it('should handle data export workflow', async () => {
      // Export project data as JSON
      const jsonExportResponse = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          format: 'JSON',
          includeProjects: true,
          includeTasks: true,
          includeComments: true,
          includeAttachments: true
        })
        .expect(200);

      expect(jsonExportResponse.body).toHaveProperty('data');
      expect(jsonExportResponse.body.data).toHaveProperty('projects');
      expect(jsonExportResponse.body.data).toHaveProperty('tasks');

      // Export tasks as CSV
      const csvExportResponse = await request(app)
        .post('/export')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          format: 'CSV',
          includeTasks: true,
          filters: {
            status: ['TODO', 'IN_PROGRESS']
          }
        })
        .expect(200);

      expect(csvExportResponse.headers['content-type']).toContain('text/csv');
    });
  });

  describe('Enterprise Scenario', () => {
    let scenarioData: any;
    let adminToken: string;

    beforeEach(async () => {
      scenarioData = await setupTestScenario(prisma, 'Enterprise Scenario');
      
      // Get admin token
      const adminLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'user1@enterprise.com', // First user is admin
          password: 'password123'
        });
      adminToken = adminLogin.body.token;
    });

    it('should handle large-scale project management', async () => {
      // Get all projects
      const projectsResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(projectsResponse.body.length).toBe(8);

      // Get tasks with pagination
      const tasksPage1Response = await request(app)
        .get('/tasks?page=1&limit=50')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(tasksPage1Response.body.length).toBe(50);

      // Filter tasks by multiple criteria
      const filteredTasksResponse = await request(app)
        .get('/tasks?priority=HIGH&status=TODO&assigneeId=' + scenarioData.users[0].id)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(filteredTasksResponse.body)).toBe(true);

      // Generate comprehensive report
      const projectSummaryResponse = await request(app)
        .get('/reports/project-summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(projectSummaryResponse.body).toHaveProperty('projects');
      expect(projectSummaryResponse.body.projects.length).toBe(8);
    });

    it('should handle bulk operations efficiently', async () => {
      // Bulk update task priorities
      const taskIds = scenarioData.tasks.slice(0, 50).map((t: any) => t.id);
      
      const bulkUpdateResponse = await request(app)
        .patch('/tasks/bulk')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          taskIds: taskIds,
          updates: {
            priority: 'HIGH'
          }
        })
        .expect(200);

      expect(bulkUpdateResponse.body.updated).toBe(50);

      // Bulk assign tasks
      const bulkAssignResponse = await request(app)
        .patch('/tasks/bulk')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          taskIds: taskIds.slice(0, 25),
          updates: {
            assigneeId: scenarioData.users[1].id
          }
        })
        .expect(200);

      expect(bulkAssignResponse.body.updated).toBe(25);
    });

    it('should handle advanced filtering and search', async () => {
      // Complex filter query
      const complexFilterResponse = await request(app)
        .get('/tasks?priority=HIGH,URGENT&status=TODO,IN_PROGRESS&hasAssignee=true&hasDueDate=true')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(complexFilterResponse.body)).toBe(true);

      // Text search in tasks
      const searchResponse = await request(app)
        .get('/tasks?search=implement')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(searchResponse.body)).toBe(true);

      // Date range filtering
      const dateRangeResponse = await request(app)
        .get('/tasks?createdAfter=' + new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(dateRangeResponse.body)).toBe(true);
    });
  });

  describe('AI Integration Scenario', () => {
    let scenarioData: any;
    let adminToken: string;

    beforeEach(async () => {
      scenarioData = await setupTestScenario(prisma, 'AI Integration Scenario');
      
      // Get admin token
      const adminLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'ai-admin@example.com',
          password: 'password123'
        });
      adminToken = adminLogin.body.token;
    });

    it('should handle AI-powered task generation', async () => {
      const specification = `
        AI Feature Development Specification:
        
        1. Natural Language Processing
           - Implement text analysis for task descriptions
           - Add sentiment analysis for comments
           - Create automatic task categorization
        
        2. Machine Learning Integration
           - Build recommendation engine for task assignment
           - Implement predictive analytics for project timelines
           - Add anomaly detection for project risks
        
        3. API Integration
           - Connect to external AI services
           - Implement fallback mechanisms
           - Add rate limiting and error handling
      `;

      const specToTasksResponse = await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          specification: specification,
          projectId: scenarioData.projects[0].id,
          listId: scenarioData.lists[0].id
        });

      if (specToTasksResponse.status === 501) {
        // AI disabled - verify proper error handling
        expect(specToTasksResponse.body.error.message).toContain('AI features are not enabled');
      } else {
        // AI enabled - verify task generation
        expect(specToTasksResponse.status).toBe(200);
        expect(specToTasksResponse.body.tasks).toBeDefined();
        expect(specToTasksResponse.body.tasks.length).toBeGreaterThan(0);
        
        // Verify generated tasks have proper structure
        specToTasksResponse.body.tasks.forEach((task: any) => {
          expect(task).toHaveProperty('title');
          expect(task).toHaveProperty('description');
          expect(task).toHaveProperty('priority');
        });
      }
    });

    it('should handle email to task conversion', async () => {
      const emailContent = `
        From: client@example.com
        To: team@company.com
        Subject: Urgent: Website Performance Issues
        
        Hi Team,
        
        We're experiencing significant performance issues on our main website. 
        Page load times are over 5 seconds, and users are complaining.
        
        Priority: High
        Deadline: End of this week
        
        Please investigate and fix:
        1. Database query optimization
        2. Image compression
        3. CDN configuration
        4. Caching implementation
        
        Let me know when this is resolved.
        
        Best regards,
        John Client
      `;

      const emailToTaskResponse = await request(app)
        .post('/ai/email-to-task')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          emailContent: emailContent,
          listId: scenarioData.lists[0].id
        });

      if (emailToTaskResponse.status === 501) {
        // AI disabled - verify proper error handling
        expect(emailToTaskResponse.body.error.message).toContain('AI features are not enabled');
      } else {
        // AI enabled - verify task creation
        expect(emailToTaskResponse.status).toBe(200);
        expect(emailToTaskResponse.body.task).toBeDefined();
        expect(emailToTaskResponse.body.task.title).toContain('Website Performance');
        expect(emailToTaskResponse.body.task.priority).toBe('HIGH');
        expect(emailToTaskResponse.body.task.description).toContain('database query');
      }
    });

    it('should handle standup synthesis', async () => {
      // Create some activity first
      await request(app)
        .patch('/tasks/ai-task-1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'IN_PROGRESS'
        });

      await request(app)
        .post('/tasks/ai-task-1/comments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          content: 'Made good progress on NLP implementation. Completed text analysis module.'
        });

      await request(app)
        .patch('/tasks/ai-task-2')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'DONE'
        });

      const standupResponse = await request(app)
        .post('/ai/standup-synth')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dateRange: {
            start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            end: new Date().toISOString()
          }
        });

      if (standupResponse.status === 501) {
        // AI disabled - verify proper error handling
        expect(standupResponse.body.error.message).toContain('AI features are not enabled');
      } else {
        // AI enabled - verify synthesis
        expect(standupResponse.status).toBe(200);
        expect(standupResponse.body.synthesis).toBeDefined();
        expect(standupResponse.body.synthesis).toContain('progress');
      }
    });

    it('should handle API token authentication for AI services', async () => {
      const apiToken = scenarioData.apiTokens[0].token;

      // Test AI endpoint with API token
      const aiResponse = await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', `Bearer ${apiToken}`)
        .send({
          specification: 'Simple test specification',
          projectId: scenarioData.projects[0].id,
          listId: scenarioData.lists[0].id
        });

      // Should work with proper API token (or return 501 if AI disabled)
      expect([200, 501]).toContain(aiResponse.status);

      // Test with invalid API token
      await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', 'Bearer invalid-token')
        .send({
          specification: 'Test specification',
          projectId: scenarioData.projects[0].id,
          listId: scenarioData.lists[0].id
        })
        .expect(401);
    });
  });
});