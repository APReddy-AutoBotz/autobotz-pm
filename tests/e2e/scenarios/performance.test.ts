import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app, prisma } from '../setup.js';

describe('Performance E2E Tests', () => {
  let authToken: string;
  let orgId: string;
  let projectId: string;
  let boardId: string;
  let listId: string;

  beforeEach(async () => {
    // Create user and organization
    const userResponse = await request(app)
      .post('/auth/register')
      .send({
        email: 'perf@example.com',
        password: 'SecurePass123!',
        name: 'Performance User',
        organizationName: 'Performance Org'
      });

    authToken = userResponse.body.token;
    orgId = userResponse.body.organization.id;

    // Create project and board
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Performance Project',
        description: 'Project for performance testing'
      });

    projectId = projectResponse.body.id;

    const boardResponse = await request(app)
      .post(`/projects/${projectId}/boards`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Performance Board',
        type: 'KANBAN'
      });

    boardId = boardResponse.body.id;

    const listsResponse = await request(app)
      .get(`/boards/${boardId}/lists`)
      .set('Authorization', `Bearer ${authToken}`);

    listId = listsResponse.body[0].id;
  });

  describe('Large Dataset Performance', () => {
    it('should handle large number of tasks efficiently', async () => {
      const TASK_COUNT = 1000;
      const BATCH_SIZE = 50;
      
      console.log(`Creating ${TASK_COUNT} tasks in batches of ${BATCH_SIZE}...`);
      
      const startTime = Date.now();
      
      // Create tasks in batches to avoid overwhelming the server
      for (let i = 0; i < TASK_COUNT; i += BATCH_SIZE) {
        const batchPromises = [];
        const batchEnd = Math.min(i + BATCH_SIZE, TASK_COUNT);
        
        for (let j = i; j < batchEnd; j++) {
          batchPromises.push(
            request(app)
              .post('/tasks')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                title: `Performance Task ${j + 1}`,
                description: `Description for task ${j + 1}`,
                listId: listId,
                priority: j % 4 === 0 ? 'HIGH' : j % 3 === 0 ? 'MEDIUM' : 'LOW',
                status: j % 5 === 0 ? 'DONE' : j % 3 === 0 ? 'IN_PROGRESS' : 'TODO'
              })
          );
        }
        
        await Promise.all(batchPromises);
        console.log(`Created batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(TASK_COUNT / BATCH_SIZE)}`);
      }
      
      const creationTime = Date.now() - startTime;
      console.log(`Task creation took ${creationTime}ms`);
      
      // Test task listing performance
      const listStartTime = Date.now();
      const tasksResponse = await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const listTime = Date.now() - listStartTime;
      console.log(`Task listing took ${listTime}ms`);
      
      expect(tasksResponse.body.length).toBe(TASK_COUNT);
      expect(listTime).toBeLessThan(5000); // Should complete within 5 seconds
      
      // Test filtered queries performance
      const filterStartTime = Date.now();
      const filteredResponse = await request(app)
        .get('/tasks?priority=HIGH&status=TODO')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const filterTime = Date.now() - filterStartTime;
      console.log(`Filtered query took ${filterTime}ms`);
      
      expect(filterTime).toBeLessThan(2000); // Filtered queries should be faster
      expect(filteredResponse.body.length).toBeGreaterThan(0);
    }, 60000); // 60 second timeout for this test

    it('should handle pagination efficiently with large datasets', async () => {
      // Create 500 tasks for pagination testing
      const TASK_COUNT = 500;
      const tasks = [];
      
      for (let i = 0; i < TASK_COUNT; i++) {
        tasks.push({
          title: `Pagination Task ${i + 1}`,
          description: `Description ${i + 1}`,
          listId: listId,
          priority: 'MEDIUM'
        });
      }
      
      // Bulk create tasks using direct database insertion for speed
      await prisma.task.createMany({
        data: tasks.map((task, index) => ({
          ...task,
          id: `task-${index + 1}`,
          position: index,
          status: 'TODO',
          createdAt: new Date(),
          updatedAt: new Date()
        }))
      });
      
      // Test first page performance
      const page1StartTime = Date.now();
      const page1Response = await request(app)
        .get('/tasks?page=1&limit=50')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const page1Time = Date.now() - page1StartTime;
      console.log(`First page took ${page1Time}ms`);
      
      expect(page1Response.body.length).toBe(50);
      expect(page1Time).toBeLessThan(1000);
      
      // Test middle page performance
      const page5StartTime = Date.now();
      const page5Response = await request(app)
        .get('/tasks?page=5&limit=50')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const page5Time = Date.now() - page5StartTime;
      console.log(`Fifth page took ${page5Time}ms`);
      
      expect(page5Response.body.length).toBe(50);
      expect(page5Time).toBeLessThan(1000);
      
      // Test last page performance
      const lastPageStartTime = Date.now();
      const lastPageResponse = await request(app)
        .get('/tasks?page=10&limit=50')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const lastPageTime = Date.now() - lastPageStartTime;
      console.log(`Last page took ${lastPageTime}ms`);
      
      expect(lastPageResponse.body.length).toBe(0); // Should be empty as we only have 500 tasks
      expect(lastPageTime).toBeLessThan(1000);
    }, 30000);

    it('should handle complex filtering with large datasets', async () => {
      // Create diverse dataset
      const TASK_COUNT = 1000;
      const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
      const statuses = ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'];
      
      const tasks = [];
      for (let i = 0; i < TASK_COUNT; i++) {
        tasks.push({
          id: `filter-task-${i + 1}`,
          title: `Filter Task ${i + 1}`,
          description: `Description ${i + 1}`,
          listId: listId,
          priority: priorities[i % priorities.length],
          status: statuses[i % statuses.length],
          position: i,
          dueDate: i % 10 === 0 ? new Date(Date.now() + (i * 24 * 60 * 60 * 1000)) : null,
          createdAt: new Date(Date.now() - (i * 60 * 1000)), // Spread creation times
          updatedAt: new Date()
        });
      }
      
      await prisma.task.createMany({ data: tasks });
      
      // Test multiple filter combinations
      const filterTests = [
        { query: '?priority=HIGH', expectedMin: 200 },
        { query: '?status=TODO&priority=MEDIUM', expectedMin: 50 },
        { query: '?status=DONE', expectedMin: 200 },
        { query: '?priority=HIGH&status=IN_PROGRESS', expectedMin: 50 },
        { query: '?hasDueDate=true', expectedMin: 90 }
      ];
      
      for (const test of filterTests) {
        const startTime = Date.now();
        const response = await request(app)
          .get(`/tasks${test.query}`)
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);
        
        const queryTime = Date.now() - startTime;
        console.log(`Filter query "${test.query}" took ${queryTime}ms, returned ${response.body.length} results`);
        
        expect(queryTime).toBeLessThan(2000);
        expect(response.body.length).toBeGreaterThanOrEqual(test.expectedMin);
      }
    }, 45000);
  });

  describe('Concurrent User Performance', () => {
    it('should handle multiple concurrent requests', async () => {
      const CONCURRENT_REQUESTS = 20;
      const REQUESTS_PER_USER = 5;
      
      // Create multiple auth tokens
      const tokens = [];
      for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
        const userResponse = await request(app)
          .post('/auth/register')
          .send({
            email: `concurrent${i}@example.com`,
            password: 'SecurePass123!',
            name: `Concurrent User ${i}`,
            organizationId: orgId
          });
        tokens.push(userResponse.body.token);
      }
      
      // Create concurrent requests
      const allRequests = [];
      const startTime = Date.now();
      
      for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
        for (let j = 0; j < REQUESTS_PER_USER; j++) {
          allRequests.push(
            request(app)
              .post('/tasks')
              .set('Authorization', `Bearer ${tokens[i]}`)
              .send({
                title: `Concurrent Task ${i}-${j}`,
                description: `Task created by user ${i}, request ${j}`,
                listId: listId,
                priority: 'MEDIUM'
              })
          );
        }
      }
      
      const responses = await Promise.all(allRequests);
      const totalTime = Date.now() - startTime;
      
      console.log(`${CONCURRENT_REQUESTS * REQUESTS_PER_USER} concurrent requests took ${totalTime}ms`);
      
      // All requests should succeed
      const successfulRequests = responses.filter(r => r.status === 201);
      expect(successfulRequests.length).toBe(CONCURRENT_REQUESTS * REQUESTS_PER_USER);
      
      // Should complete within reasonable time
      expect(totalTime).toBeLessThan(30000); // 30 seconds
    }, 45000);
  });

  describe('Memory Usage Performance', () => {
    it('should not leak memory during bulk operations', async () => {
      const initialMemory = process.memoryUsage();
      console.log('Initial memory usage:', initialMemory);
      
      // Perform memory-intensive operations
      for (let batch = 0; batch < 10; batch++) {
        const batchTasks = [];
        for (let i = 0; i < 100; i++) {
          batchTasks.push(
            request(app)
              .post('/tasks')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                title: `Memory Test Task ${batch}-${i}`,
                description: 'A'.repeat(1000), // 1KB description
                listId: listId,
                priority: 'LOW'
              })
          );
        }
        
        await Promise.all(batchTasks);
        
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }
        
        const currentMemory = process.memoryUsage();
        console.log(`After batch ${batch + 1}:`, currentMemory);
        
        // Memory should not grow excessively
        const memoryGrowth = currentMemory.heapUsed - initialMemory.heapUsed;
        expect(memoryGrowth).toBeLessThan(100 * 1024 * 1024); // Less than 100MB growth
      }
    }, 60000);
  });

  describe('Database Query Performance', () => {
    it('should optimize complex queries with joins', async () => {
      // Create test data with relationships
      const PROJECTS_COUNT = 10;
      const BOARDS_PER_PROJECT = 5;
      const TASKS_PER_BOARD = 20;
      
      for (let p = 0; p < PROJECTS_COUNT; p++) {
        const projectResponse = await request(app)
          .post('/projects')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            name: `Query Project ${p + 1}`,
            description: `Project for query testing ${p + 1}`
          });
        
        for (let b = 0; b < BOARDS_PER_PROJECT; b++) {
          const boardResponse = await request(app)
            .post(`/projects/${projectResponse.body.id}/boards`)
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              name: `Query Board ${p + 1}-${b + 1}`,
              type: 'KANBAN'
            });
          
          const listsResponse = await request(app)
            .get(`/boards/${boardResponse.body.id}/lists`)
            .set('Authorization', `Bearer ${authToken}`);
          
          const testListId = listsResponse.body[0].id;
          
          // Create tasks in batch
          const taskPromises = [];
          for (let t = 0; t < TASKS_PER_BOARD; t++) {
            taskPromises.push(
              request(app)
                .post('/tasks')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                  title: `Query Task ${p + 1}-${b + 1}-${t + 1}`,
                  description: `Task for query testing`,
                  listId: testListId,
                  priority: t % 2 === 0 ? 'HIGH' : 'LOW'
                })
            );
          }
          await Promise.all(taskPromises);
        }
      }
      
      // Test complex query performance
      const startTime = Date.now();
      const complexQueryResponse = await request(app)
        .get('/reports/project-summary')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      const queryTime = Date.now() - startTime;
      console.log(`Complex query with joins took ${queryTime}ms`);
      
      expect(queryTime).toBeLessThan(3000); // Should complete within 3 seconds
      expect(complexQueryResponse.body.projects).toHaveLength(PROJECTS_COUNT + 1); // +1 for initial project
    }, 60000);
  });
});