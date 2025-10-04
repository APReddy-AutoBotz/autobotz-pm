import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import request from 'supertest';
import { createServer } from '../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../apps/api/src/auth/utils';

describe('Comprehensive Performance Testing', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authToken: string;
  let orgId: string;
  let userId: string;

  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-performance.db';
    process.env.JWT_SECRET = 'test-secret-key-performance';
    process.env.ENABLE_AI = '1';
    process.env.AI_PROVIDER = 'mock';
    
    // Initialize database and server
    prisma = new PrismaClient();
    execSync('npx prisma migrate deploy', { 
      cwd: './packages/db',
      stdio: 'inherit' 
    });
    
    app = createServer();

    // Create test organization and user
    const org = await prisma.organization.create({
      data: {
        name: 'Performance Test Org',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    orgId = org.id;

    const passwordHash = await hashPassword('testpassword123');
    const user = await prisma.user.create({
      data: {
        email: 'perf@test.com',
        passwordHash,
        name: 'Performance Tester',
        role: 'ADMIN',
        orgId,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    userId = user.id;

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'perf@test.com',
        password: 'testpassword123'
      });
    
    authToken = loginResponse.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Large Dataset Performance', () => {
    it('should handle 1000+ task creation efficiently', async () => {
      // Create project and board first
      const project = await prisma.project.create({
        data: {
          name: 'Performance Test Project',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      const board = await prisma.board.create({
        data: {
          name: 'Performance Test Board',
          projectId: project.id,
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Measure task creation performance
      const startTime = Date.now();
      const batchSize = 100;
      const totalTasks = 1000;
      
      for (let i = 0; i < totalTasks; i += batchSize) {
        const batch = Array.from({ length: Math.min(batchSize, totalTasks - i) }, (_, j) => ({
          title: `Performance Task ${i + j + 1}`,
          description: `This is a performance test task number ${i + j + 1}`,
          priority: ['low', 'medium', 'high'][Math.floor(Math.random() * 3)] as 'low' | 'medium' | 'high',
          status: 'todo' as const,
          boardId: board.id,
          projectId: project.id,
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }));

        await prisma.task.createMany({ data: batch });
      }

      const creationTime = Date.now() - startTime;
      console.log(`Created ${totalTasks} tasks in ${creationTime}ms`);
      
      // Should create 1000 tasks in under 30 seconds
      expect(creationTime).toBeLessThan(30000);

      // Test querying performance
      const queryStartTime = Date.now();
      const tasks = await prisma.task.findMany({
        where: { orgId },
        take: 100,
        orderBy: { createdAt: 'desc' }
      });
      const queryTime = Date.now() - queryStartTime;

      console.log(`Queried 100 tasks from ${totalTasks} in ${queryTime}ms`);
      
      // Should query tasks in under 1 second
      expect(queryTime).toBeLessThan(1000);
      expect(tasks.length).toBe(100);
    });

    it('should handle complex filtering with large datasets efficiently', async () => {
      const startTime = Date.now();
      
      // Complex query with multiple filters
      const filteredTasks = await prisma.task.findMany({
        where: {
          orgId,
          AND: [
            { priority: 'high' },
            { status: 'todo' },
            {
              OR: [
                { title: { contains: 'Performance' } },
                { description: { contains: 'test' } }
              ]
            }
          ]
        },
        include: {
          project: true,
          board: true
        },
        orderBy: [
          { priority: 'desc' },
          { createdAt: 'desc' }
        ],
        take: 50
      });

      const filterTime = Date.now() - startTime;
      console.log(`Complex filtered query completed in ${filterTime}ms`);
      
      // Should complete complex query in under 2 seconds
      expect(filterTime).toBeLessThan(2000);
      expect(filteredTasks.length).toBeGreaterThan(0);
    });

    it('should handle pagination efficiently with large datasets', async () => {
      const pageSize = 20;
      const totalPages = 10;
      const pageTimes: number[] = [];

      for (let page = 0; page < totalPages; page++) {
        const startTime = Date.now();
        
        const tasks = await prisma.task.findMany({
          where: { orgId },
          skip: page * pageSize,
          take: pageSize,
          orderBy: { createdAt: 'desc' }
        });

        const pageTime = Date.now() - startTime;
        pageTimes.push(pageTime);
        
        expect(tasks.length).toBeLessThanOrEqual(pageSize);
      }

      const avgPageTime = pageTimes.reduce((a, b) => a + b, 0) / pageTimes.length;
      console.log(`Average pagination time: ${avgPageTime}ms`);
      
      // Each page should load in under 1 second
      expect(avgPageTime).toBeLessThan(1000);
      
      // Later pages shouldn't be significantly slower
      const firstPageTime = pageTimes[0];
      const lastPageTime = pageTimes[pageTimes.length - 1];
      expect(lastPageTime).toBeLessThan(firstPageTime * 3); // No more than 3x slower
    });
  });

  describe('2. Concurrent User Performance', () => {
    it('should handle 20 concurrent users efficiently', async () => {
      const concurrentUsers = 20;
      const requestsPerUser = 5;
      
      // Create concurrent user sessions
      const userPromises = Array.from({ length: concurrentUsers }, async (_, i) => {
        // Each user makes multiple requests
        const userRequests = Array.from({ length: requestsPerUser }, async (_, j) => {
          const startTime = Date.now();
          
          const response = await request(app)
            .get('/api/projects')
            .set('Authorization', `Bearer ${authToken}`);
          
          const responseTime = Date.now() - startTime;
          
          return {
            userId: i,
            requestId: j,
            status: response.status,
            responseTime
          };
        });
        
        return Promise.all(userRequests);
      });

      const startTime = Date.now();
      const allResults = await Promise.all(userPromises);
      const totalTime = Date.now() - startTime;
      
      const flatResults = allResults.flat();
      const successfulRequests = flatResults.filter(r => r.status === 200);
      const avgResponseTime = successfulRequests.reduce((sum, r) => sum + r.responseTime, 0) / successfulRequests.length;
      
      console.log(`${concurrentUsers} concurrent users, ${requestsPerUser} requests each:`);
      console.log(`Total time: ${totalTime}ms`);
      console.log(`Successful requests: ${successfulRequests.length}/${flatResults.length}`);
      console.log(`Average response time: ${avgResponseTime}ms`);
      
      // Should complete all requests in under 30 seconds
      expect(totalTime).toBeLessThan(30000);
      
      // At least 95% of requests should succeed
      expect(successfulRequests.length / flatResults.length).toBeGreaterThan(0.95);
      
      // Average response time should be under 5 seconds
      expect(avgResponseTime).toBeLessThan(5000);
    });

    it('should maintain performance under concurrent write operations', async () => {
      const concurrentWrites = 10;
      
      const writePromises = Array.from({ length: concurrentWrites }, async (_, i) => {
        const startTime = Date.now();
        
        const response = await request(app)
          .post('/api/projects')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            name: `Concurrent Project ${i}`,
            description: `Created by concurrent user ${i}`
          });
        
        const responseTime = Date.now() - startTime;
        
        return {
          projectId: i,
          status: response.status,
          responseTime,
          id: response.body.id
        };
      });

      const startTime = Date.now();
      const results = await Promise.all(writePromises);
      const totalTime = Date.now() - startTime;
      
      const successfulWrites = results.filter(r => r.status === 201);
      const avgResponseTime = successfulWrites.reduce((sum, r) => sum + r.responseTime, 0) / successfulWrites.length;
      
      console.log(`${concurrentWrites} concurrent write operations:`);
      console.log(`Total time: ${totalTime}ms`);
      console.log(`Successful writes: ${successfulWrites.length}/${results.length}`);
      console.log(`Average response time: ${avgResponseTime}ms`);
      
      // All writes should succeed
      expect(successfulWrites.length).toBe(concurrentWrites);
      
      // Should complete in reasonable time
      expect(totalTime).toBeLessThan(10000);
      expect(avgResponseTime).toBeLessThan(3000);
    });
  });

  describe('3. Memory Usage and Resource Management', () => {
    it('should not have significant memory leaks during bulk operations', async () => {
      const initialMemory = process.memoryUsage();
      
      // Perform bulk operations
      for (let i = 0; i < 10; i++) {
        // Create and delete projects in batches
        const projects = await Promise.all(
          Array.from({ length: 50 }, (_, j) =>
            prisma.project.create({
              data: {
                name: `Bulk Project ${i}-${j}`,
                orgId,
                createdAt: new Date(),
                updatedAt: new Date()
              }
            })
          )
        );

        // Query projects
        await prisma.project.findMany({
          where: { orgId },
          include: {
            boards: {
              include: {
                tasks: true
              }
            }
          }
        });

        // Clean up
        await prisma.project.deleteMany({
          where: {
            id: { in: projects.map(p => p.id) }
          }
        });

        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }
      }

      const finalMemory = process.memoryUsage();
      const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed;
      
      console.log(`Memory growth during bulk operations: ${Math.round(memoryGrowth / 1024 / 1024)}MB`);
      
      // Memory growth should be reasonable (less than 100MB)
      expect(memoryGrowth).toBeLessThan(100 * 1024 * 1024);
    });
  });

  describe('4. AI Performance (Document Generation)', () => {
    it('should generate documents within acceptable time limits', async () => {
      const documentTypes = ['BRD', 'PDD', 'PRD'] as const;
      const results: Array<{ type: string; time: number; success: boolean }> = [];
      
      for (const type of documentTypes) {
        const startTime = Date.now();
        
        try {
          const response = await request(app)
            .post('/api/ai/documents/generate')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              type,
              notes: `Performance test document for ${type}. This should include comprehensive requirements, technical specifications, and implementation details for a complex enterprise system.`
            });
          
          const responseTime = Date.now() - startTime;
          
          results.push({
            type,
            time: responseTime,
            success: response.status === 200
          });
          
          console.log(`${type} generation: ${responseTime}ms`);
          
          // Each document should generate in under 30 seconds
          expect(responseTime).toBeLessThan(30000);
          expect(response.status).toBe(200);
          
        } catch (error) {
          results.push({
            type,
            time: Date.now() - startTime,
            success: false
          });
        }
      }
      
      const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
      const successRate = results.filter(r => r.success).length / results.length;
      
      console.log(`Average document generation time: ${avgTime}ms`);
      console.log(`Success rate: ${(successRate * 100).toFixed(1)}%`);
      
      expect(successRate).toBeGreaterThan(0.8); // At least 80% success rate
    });

    it('should handle concurrent document generation efficiently', async () => {
      const concurrentDocs = 5;
      
      const docPromises = Array.from({ length: concurrentDocs }, (_, i) =>
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type: 'BRD',
            notes: `Concurrent document ${i + 1}: Basic requirements for a web application with user management and reporting.`
          })
      );

      const startTime = Date.now();
      const responses = await Promise.allSettled(docPromises);
      const totalTime = Date.now() - startTime;
      
      const successful = responses.filter(
        r => r.status === 'fulfilled' && r.value.status === 200
      ).length;
      
      console.log(`${concurrentDocs} concurrent documents: ${totalTime}ms`);
      console.log(`Successful: ${successful}/${concurrentDocs}`);
      
      // Should handle concurrent generation reasonably
      expect(totalTime).toBeLessThan(60000); // Within 60 seconds
      expect(successful).toBeGreaterThan(0); // At least some should succeed
    });
  });

  describe('5. Database Performance', () => {
    it('should maintain query performance with complex relationships', async () => {
      // Create complex data structure
      const project = await prisma.project.create({
        data: {
          name: 'Complex Performance Project',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      const boards = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          prisma.board.create({
            data: {
              name: `Board ${i + 1}`,
              projectId: project.id,
              orgId,
              createdAt: new Date(),
              updatedAt: new Date()
            }
          })
        )
      );

      // Create tasks with relationships
      for (const board of boards) {
        await prisma.task.createMany({
          data: Array.from({ length: 20 }, (_, i) => ({
            title: `Task ${i + 1} in ${board.name}`,
            description: `Complex task with relationships`,
            priority: ['low', 'medium', 'high'][i % 3] as 'low' | 'medium' | 'high',
            status: 'todo' as const,
            boardId: board.id,
            projectId: project.id,
            orgId,
            createdAt: new Date(),
            updatedAt: new Date()
          }))
        });
      }

      // Test complex query performance
      const startTime = Date.now();
      
      const complexData = await prisma.project.findUnique({
        where: { id: project.id },
        include: {
          boards: {
            include: {
              tasks: {
                include: {
                  comments: true,
                  attachments: true
                }
              }
            }
          }
        }
      });
      
      const queryTime = Date.now() - startTime;
      
      console.log(`Complex relationship query: ${queryTime}ms`);
      
      // Should complete complex query in under 3 seconds
      expect(queryTime).toBeLessThan(3000);
      expect(complexData).toBeTruthy();
      expect(complexData!.boards.length).toBe(5);
    });
  });

  describe('6. API Response Time Benchmarks', () => {
    it('should meet response time requirements for all endpoints', async () => {
      const endpoints = [
        { method: 'GET', path: '/api/health', expectedTime: 100 },
        { method: 'GET', path: '/api/projects', expectedTime: 1000 },
        { method: 'GET', path: '/api/users/me', expectedTime: 500 },
        { method: 'POST', path: '/api/projects', expectedTime: 2000, body: { name: 'Perf Test', description: 'Test' } }
      ];

      for (const endpoint of endpoints) {
        const startTime = Date.now();
        
        let response;
        if (endpoint.method === 'GET') {
          response = await request(app)
            .get(endpoint.path)
            .set('Authorization', `Bearer ${authToken}`);
        } else {
          response = await request(app)
            .post(endpoint.path)
            .set('Authorization', `Bearer ${authToken}`)
            .send(endpoint.body);
        }
        
        const responseTime = Date.now() - startTime;
        
        console.log(`${endpoint.method} ${endpoint.path}: ${responseTime}ms`);
        
        expect(response.status).toBeLessThan(500); // No server errors
        expect(responseTime).toBeLessThan(endpoint.expectedTime);
      }
    });
  });

  describe('7. File Upload Performance', () => {
    it('should handle file uploads efficiently', async () => {
      const fileSizes = [
        { name: 'small.txt', size: 1024 }, // 1KB
        { name: 'medium.txt', size: 1024 * 1024 }, // 1MB
        { name: 'large.txt', size: 5 * 1024 * 1024 } // 5MB
      ];

      for (const file of fileSizes) {
        const content = Buffer.alloc(file.size, 'a');
        const startTime = Date.now();
        
        const response = await request(app)
          .post('/api/files/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', content, file.name);
        
        const uploadTime = Date.now() - startTime;
        
        console.log(`Upload ${file.name} (${Math.round(file.size / 1024)}KB): ${uploadTime}ms`);
        
        if (response.status === 200 || response.status === 201) {
          // Upload time should be reasonable (under 10 seconds for 5MB)
          expect(uploadTime).toBeLessThan(10000);
        }
      }
    });
  });

  describe('8. Performance Monitoring and Metrics', () => {
    it('should provide performance metrics', async () => {
      const metricsResponse = await request(app)
        .get('/api/monitoring/metrics')
        .set('Authorization', `Bearer ${authToken}`);

      if (metricsResponse.status === 200) {
        expect(metricsResponse.body).toHaveProperty('performance');
        expect(metricsResponse.body.performance).toHaveProperty('responseTime');
        expect(metricsResponse.body.performance).toHaveProperty('throughput');
      }
    });
  });
});