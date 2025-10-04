import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app, prisma } from '../setup.js';

describe('Complete Workflow E2E Tests', () => {
  let authToken: string;
  let orgId: string;
  let userId: string;
  let projectId: string;
  let boardId: string;
  let listId: string;
  let taskId: string;

  it('should complete full user journey from registration to task management', async () => {
    // 1. User Registration
    const registerResponse = await request(app)
      .post('/auth/register')
      .send({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Test User',
        organizationName: 'Test Organization'
      })
      .expect(201);

    expect(registerResponse.body).toHaveProperty('token');
    expect(registerResponse.body).toHaveProperty('user');
    expect(registerResponse.body).toHaveProperty('organization');
    
    authToken = registerResponse.body.token;
    orgId = registerResponse.body.organization.id;
    userId = registerResponse.body.user.id;

    // 2. Create Project
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Test Project',
        description: 'A test project for E2E testing'
      })
      .expect(201);

    projectId = projectResponse.body.id;
    expect(projectResponse.body.name).toBe('Test Project');

    // 3. Create Board
    const boardResponse = await request(app)
      .post(`/projects/${projectId}/boards`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Test Board',
        type: 'KANBAN'
      })
      .expect(201);

    boardId = boardResponse.body.id;
    expect(boardResponse.body.name).toBe('Test Board');

    // 4. Get default lists (should be created automatically)
    const listsResponse = await request(app)
      .get(`/boards/${boardId}/lists`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(listsResponse.body.length).toBeGreaterThan(0);
    listId = listsResponse.body[0].id;

    // 5. Create Task
    const taskResponse = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Test Task',
        description: 'A test task for E2E testing',
        listId: listId,
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      })
      .expect(201);

    taskId = taskResponse.body.id;
    expect(taskResponse.body.title).toBe('Test Task');

    // 6. Add Comment to Task
    const commentResponse = await request(app)
      .post(`/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        content: 'This is a test comment with @testuser mention'
      })
      .expect(201);

    expect(commentResponse.body.content).toContain('test comment');

    // 7. Create Custom Field
    const customFieldResponse = await request(app)
      .post('/custom-fields')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Priority Level',
        type: 'SELECT',
        options: ['Low', 'Medium', 'High', 'Critical']
      })
      .expect(201);

    const customFieldId = customFieldResponse.body.id;

    // 8. Add Custom Field Value to Task
    await request(app)
      .post(`/tasks/${taskId}/custom-values`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        fieldId: customFieldId,
        value: 'Critical'
      })
      .expect(201);

    // 9. Create Saved View
    const savedViewResponse = await request(app)
      .post('/saved-views')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'High Priority Tasks',
        filters: {
          priority: ['HIGH'],
          status: ['TODO', 'IN_PROGRESS']
        }
      })
      .expect(201);

    expect(savedViewResponse.body.name).toBe('High Priority Tasks');

    // 10. Export Data
    const exportResponse = await request(app)
      .post('/export')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        format: 'JSON',
        includeProjects: true,
        includeTasks: true,
        includeComments: true
      })
      .expect(200);

    expect(exportResponse.body).toHaveProperty('data');
    expect(exportResponse.body.data.projects).toHaveLength(1);

    // 11. Generate API Token
    const apiTokenResponse = await request(app)
      .post('/admin/api-tokens')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Test API Token',
        permissions: ['read:tasks', 'write:tasks']
      })
      .expect(201);

    expect(apiTokenResponse.body).toHaveProperty('token');

    // 12. Use API Token to Access Data
    const apiToken = apiTokenResponse.body.token;
    const apiAccessResponse = await request(app)
      .get('/tasks')
      .set('Authorization', `Bearer ${apiToken}`)
      .expect(200);

    expect(apiAccessResponse.body.length).toBe(1);
    expect(apiAccessResponse.body[0].title).toBe('Test Task');

    // 13. Generate Reports
    const overdueReportResponse = await request(app)
      .get('/reports/overdue')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(overdueReportResponse.body).toHaveProperty('tasks');

    // 14. Check Audit Logs
    const auditLogsResponse = await request(app)
      .get('/audit-logs')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(auditLogsResponse.body.length).toBeGreaterThan(0);
    
    // Verify all major actions were logged
    const actions = auditLogsResponse.body.map((log: any) => log.action);
    expect(actions).toContain('CREATE_PROJECT');
    expect(actions).toContain('CREATE_TASK');
    expect(actions).toContain('CREATE_COMMENT');
  });

  it('should handle multi-user collaboration scenario', async () => {
    // Create first user and organization
    const user1Response = await request(app)
      .post('/auth/register')
      .send({
        email: 'user1@example.com',
        password: 'SecurePass123!',
        name: 'User One',
        organizationName: 'Collaboration Org'
      })
      .expect(201);

    const user1Token = user1Response.body.token;
    const orgId = user1Response.body.organization.id;

    // Create second user in same organization
    const user2Response = await request(app)
      .post('/auth/register')
      .send({
        email: 'user2@example.com',
        password: 'SecurePass123!',
        name: 'User Two',
        organizationId: orgId
      })
      .expect(201);

    const user2Token = user2Response.body.token;

    // User 1 creates project
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        name: 'Collaboration Project',
        description: 'Project for testing collaboration'
      })
      .expect(201);

    const projectId = projectResponse.body.id;

    // User 1 creates board
    const boardResponse = await request(app)
      .post(`/projects/${projectId}/boards`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        name: 'Collaboration Board',
        type: 'KANBAN'
      })
      .expect(201);

    const boardId = boardResponse.body.id;

    // Get lists
    const listsResponse = await request(app)
      .get(`/boards/${boardId}/lists`)
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200);

    const listId = listsResponse.body[0].id;

    // User 1 creates task
    const taskResponse = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Collaborative Task',
        description: 'Task for collaboration testing',
        listId: listId,
        assigneeId: user2Response.body.user.id
      })
      .expect(201);

    const taskId = taskResponse.body.id;

    // User 2 can see and comment on assigned task
    const user2TaskResponse = await request(app)
      .get(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .expect(200);

    expect(user2TaskResponse.body.title).toBe('Collaborative Task');

    // User 2 adds comment
    await request(app)
      .post(`/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        content: 'Working on this task now!'
      })
      .expect(201);

    // User 2 updates task status
    await request(app)
      .patch(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        status: 'IN_PROGRESS'
      })
      .expect(200);

    // Verify both users can see the updates
    const updatedTaskResponse = await request(app)
      .get(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200);

    expect(updatedTaskResponse.body.status).toBe('IN_PROGRESS');
  });
});