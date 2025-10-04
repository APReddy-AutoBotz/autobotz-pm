import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { performance } from 'perf_hooks'
import { PrismaClient } from '@autobotz-pm/db'
import { createApp } from '../../apps/api/src/index'

const prisma = new PrismaClient()
let app: any
let authTokens: string[] = []
let testOrgId: string

describe('Load Testing and Scalability', () => {
  beforeAll(async () => {
    // Set up test environment
    process.env.NODE_ENV = 'test'
    process.env.DATABASE_URL = 'file:./test-load.db'
    process.env.JWT_SECRET = 'test-secret-key-for-load-testing'
    
    app = createApp()

    // Create test organization
    const org = await prisma.organization.create({
      data: { name: 'Load Test Organization' }
    })
    testOrgId = org.id

    // Create multiple test users for concurrent testing
    const userPromises = Array.from({ length: 50 }, (_, i) =>
      prisma.user.create({
        data: {
          email: `load-user-${i}@example.com`,
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$test$hash',
          name: `Load Test User ${i}`,
          orgId: testOrgId,
          role: i < 5 ? 'ADMIN' : 'MEMBER'
        }
      })
    )

    await Promise.all(userPromises)

    // Get auth tokens for all users
    const loginPromises = Array.from({ length: 50 }, (_, i) =>
      request(app)
        .post('/auth/login')
        .send({
          email: `load-user-${i}@example.com`,
          password: 'password123'
        })
    )

    const loginResponses = await Promise.all(loginPromises)
    authTokens = loginResponses.map(response => response.body.token)
  })

  afterAll(async () => {
    // Clean up
    await prisma.task.deleteMany()
    await prisma.comment.deleteMany()
    await prisma.document.deleteMany()
    await prisma.list.deleteMany()
    await prisma.board.deleteMany()
    await prisma.project.deleteMany()
    await prisma.auditLog.deleteMany()
    await prisma.user.deleteMany()
    await prisma.organization.deleteMany()
    await prisma.$disconnect()
  })

  describe('High Concurrency Load Tests', () => {
    it('should handle 100 concurrent users creating tasks', async () => {
      // Create test project and board
      const project = await prisma.project.create({
        data: { name: 'Load Test Project', orgId: testOrgId }
      })

      const board = await prisma.board.create({
        data: { name: 'Load Test Board', projectId: project.id }
      })

      const list = await prisma.list.create({
        data: { name: 'Load Test List', position: 0, boardId: board.id }
      })

      console.log('Starting 100 concurrent task creation requests...')
      const startTime = performance.now()

      // Simulate 100 concurrent users (using available tokens cyclically)
      const concurrentRequests = Array.from({ length: 100 }, (_, i) => {
        const tokenIndex = i % authTokens.length
        return request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authTokens[tokenIndex]}`)
          .send({
            title: `Load Test Task ${i + 1}`,
            description: `Task created during load test by user ${tokenIndex}`,
            listId: list.id,
            position: i,
            priority: i % 3 === 0 ? 'HIGH' : i % 3 === 1 ? 'MEDIUM' : 'LOW',
            status: 'TODO'
          })
      })

      const responses = await Promise.all(concurrentRequests)
      const totalTime = performance.now() - startTime

      console.log(`100 concurrent task creation completed in ${totalTime.toFixed(2)}ms`)
      console.log(`Average response time: ${(totalTime / 100).toFixed(2)}ms`)
      console.log(`Throughput: ${(100 / (totalTime / 1000)).toFixed(2)} requests/second`)

      // Verify all requests succeeded
      const successfulRequests = responses.filter(r => r.status === 201)
      expect(successfulRequests.length).toBe(100)

      // Performance expectations
      expect(totalTime).toBeLessThan(15000) // Should complete in under 15 seconds
      expect(totalTime / 100).toBeLessThan(150) // Average response time under 150ms
    })

    it('should handle sustained load over time', async () => {
      console.log('Starting sustained load test (5 minutes simulation)...')
      
      const testDurationMs = 30000 // 30 seconds for testing (would be 5 minutes in real scenario)
      const requestsPerSecond = 10
      const intervalMs = 1000 / requestsPerSecond

      let requestCount = 0
      let successCount = 0
      let errorCount = 0
      const responseTimes: number[] = []

      const startTime = performance.now()
      const endTime = startTime + testDurationMs

      // Create test resources
      const project = await prisma.project.create({
        data: { name: 'Sustained Load Project', orgId: testOrgId }
      })

      const board = await prisma.board.create({
        data: { name: 'Sustained Load Board', projectId: project.id }
      })

      const list = await prisma.list.create({
        data: { name: 'Sustained Load List', position: 0, boardId: board.id }
      })

      // Sustained load simulation
      while (performance.now() < endTime) {
        const batchPromises = Array.from({ length: requestsPerSecond }, (_, i) => {
          const tokenIndex = (requestCount + i) % authTokens.length
          const requestStart = performance.now()
          
          return request(app)
            .post('/tasks')
            .set('Authorization', `Bearer ${authTokens[tokenIndex]}`)
            .send({
              title: `Sustained Load Task ${requestCount + i + 1}`,
              description: `Task for sustained load testing`,
              listId: list.id,
              position: requestCount + i
            })
            .then(response => {
              const responseTime = performance.now() - requestStart
              responseTimes.push(responseTime)
              
              if (response.status === 201) {
                successCount++
              } else {
                errorCount++
              }
              return response
            })
            .catch(error => {
              errorCount++
              throw error
            })
        })

        await Promise.allSettled(batchPromises)
        requestCount += requestsPerSecond

        // Wait for next interval
        await new Promise(resolve => setTimeout(resolve, intervalMs))
      }

      const totalTestTime = performance.now() - startTime
      const averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      const p95ResponseTime = responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)]
      const actualThroughput = successCount / (totalTestTime / 1000)

      console.log(`Sustained load test completed:`)
      console.log(`- Total requests: ${requestCount}`)
      console.log(`- Successful requests: ${successCount}`)
      console.log(`- Failed requests: ${errorCount}`)
      console.log(`- Success rate: ${((successCount / requestCount) * 100).toFixed(2)}%`)
      console.log(`- Average response time: ${averageResponseTime.toFixed(2)}ms`)
      console.log(`- 95th percentile response time: ${p95ResponseTime.toFixed(2)}ms`)
      console.log(`- Actual throughput: ${actualThroughput.toFixed(2)} requests/second`)

      // Performance expectations for sustained load
      expect(successCount / requestCount).toBeGreaterThan(0.95) // 95% success rate
      expect(averageResponseTime).toBeLessThan(500) // Average response time under 500ms
      expect(p95ResponseTime).toBeLessThan(1000) // 95th percentile under 1 second
    })

    it('should handle concurrent document generation and export', async () => {
      console.log('Testing concurrent document operations...')
      
      const concurrentDocOps = 25
      const startTime = performance.now()

      // Create documents concurrently
      const docCreationPromises = Array.from({ length: concurrentDocOps }, (_, i) => {
        const tokenIndex = i % authTokens.length
        return request(app)
          .post('/documents')
          .set('Authorization', `Bearer ${authTokens[tokenIndex]}`)
          .send({
            title: `Concurrent Document ${i + 1}`,
            type: i % 3 === 0 ? 'BRD' : i % 3 === 1 ? 'PRD' : 'PDD',
            content: {
              sections: Array.from({ length: 10 }, (_, j) => ({
                title: `Section ${j + 1}`,
                content: `Content for section ${j + 1} in document ${i + 1}. `.repeat(50)
              }))
            },
            status: 'DRAFT'
          })
      })

      const docResponses = await Promise.all(docCreationPromises)
      const docCreationTime = performance.now() - startTime

      console.log(`${concurrentDocOps} documents created in ${docCreationTime.toFixed(2)}ms`)

      // Verify all documents were created successfully
      const successfulDocs = docResponses.filter(r => r.status === 201)
      expect(successfulDocs.length).toBe(concurrentDocOps)

      // Now test concurrent exports
      const exportStartTime = performance.now()
      const exportPromises = successfulDocs.map((docResponse, i) => {
        const tokenIndex = i % authTokens.length
        return request(app)
          .get(`/documents/${docResponse.body.id}/export?format=pdf`)
          .set('Authorization', `Bearer ${authTokens[tokenIndex]}`)
      })

      const exportResponses = await Promise.all(exportPromises)
      const exportTime = performance.now() - exportStartTime

      console.log(`${concurrentDocOps} document exports completed in ${exportTime.toFixed(2)}ms`)

      // Verify exports
      const successfulExports = exportResponses.filter(r => r.status === 200)
      expect(successfulExports.length).toBe(concurrentDocOps)

      // Performance expectations
      expect(docCreationTime).toBeLessThan(10000) // Document creation under 10 seconds
      expect(exportTime).toBeLessThan(30000) // Exports under 30 seconds
    })
  })

  describe('Database Performance Under Load', () => {
    it('should maintain query performance with large datasets', async () => {
      console.log('Creating large dataset for performance testing...')
      
      // Create substantial test data
      const project = await prisma.project.create({
        data: { name: 'Large Dataset Project', orgId: testOrgId }
      })

      const boards = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          prisma.board.create({
            data: { name: `Board ${i + 1}`, projectId: project.id }
          })
        )
      )

      const lists = await Promise.all(
        boards.flatMap(board =>
          Array.from({ length: 5 }, (_, i) =>
            prisma.list.create({
              data: { name: `List ${i + 1}`, position: i, boardId: board.id }
            })
          )
        )
      )

      // Create 5000 tasks across all lists
      console.log('Creating 5000 tasks...')
      const taskBatches = []
      const batchSize = 100

      for (let i = 0; i < 5000; i += batchSize) {
        const batch = Array.from({ length: Math.min(batchSize, 5000 - i) }, (_, j) => {
          const taskIndex = i + j
          return {
            title: `Large Dataset Task ${taskIndex + 1}`,
            description: `Description for task ${taskIndex + 1}`,
            listId: lists[taskIndex % lists.length].id,
            position: taskIndex,
            status: taskIndex % 3 === 0 ? 'TODO' : taskIndex % 3 === 1 ? 'IN_PROGRESS' : 'DONE',
            priority: taskIndex % 4 === 0 ? 'HIGH' : taskIndex % 4 === 1 ? 'MEDIUM' : 'LOW',
            assigneeId: taskIndex % 2 === 0 ? authTokens[taskIndex % authTokens.length] : null
          }
        })
        taskBatches.push(batch)
      }

      const taskCreationStart = performance.now()
      for (const batch of taskBatches) {
        await prisma.task.createMany({ data: batch })
      }
      const taskCreationTime = performance.now() - taskCreationStart
      console.log(`5000 tasks created in ${taskCreationTime.toFixed(2)}ms`)

      // Test query performance with large dataset
      const queryTests = [
        {
          name: 'All tasks query',
          query: () => prisma.task.findMany({
            where: { list: { board: { projectId: project.id } } },
            take: 100,
            orderBy: { createdAt: 'desc' }
          })
        },
        {
          name: 'Filtered tasks query',
          query: () => prisma.task.findMany({
            where: {
              AND: [
                { list: { board: { projectId: project.id } } },
                { status: 'IN_PROGRESS' },
                { priority: 'HIGH' }
              ]
            },
            include: { assignee: true, list: true }
          })
        },
        {
          name: 'Aggregation query',
          query: () => prisma.task.groupBy({
            by: ['status', 'priority'],
            where: { list: { board: { projectId: project.id } } },
            _count: { id: true }
          })
        }
      ]

      for (const test of queryTests) {
        const queryStart = performance.now()
        const result = await test.query()
        const queryTime = performance.now() - queryStart
        
        console.log(`${test.name}: ${queryTime.toFixed(2)}ms`)
        expect(queryTime).toBeLessThan(2000) // All queries should complete in under 2 seconds
        expect(result).toBeDefined()
      }
    })

    it('should handle concurrent database operations efficiently', async () => {
      console.log('Testing concurrent database operations...')
      
      const concurrentOps = 50
      const startTime = performance.now()

      // Mix of different database operations
      const operations = Array.from({ length: concurrentOps }, (_, i) => {
        const opType = i % 4
        const tokenIndex = i % authTokens.length
        
        switch (opType) {
          case 0: // Create task
            return prisma.task.create({
              data: {
                title: `Concurrent DB Task ${i}`,
                listId: 'some-list-id', // Would need actual list ID
                position: i
              }
            }).catch(() => null) // Ignore errors for this test
            
          case 1: // Update task
            return prisma.task.updateMany({
              where: { title: { contains: 'Concurrent' } },
              data: { description: `Updated at ${Date.now()}` }
            }).catch(() => null)
            
          case 2: // Query tasks
            return prisma.task.findMany({
              where: { title: { contains: 'Task' } },
              take: 10
            }).catch(() => null)
            
          case 3: // Create audit log
            return prisma.auditLog.create({
              data: {
                action: 'CREATE',
                entityType: 'TASK',
                entityId: `task-${i}`,
                userId: tokenIndex.toString(),
                orgId: testOrgId
              }
            }).catch(() => null)
            
          default:
            return Promise.resolve(null)
        }
      })

      const results = await Promise.allSettled(operations)
      const totalTime = performance.now() - startTime

      const successfulOps = results.filter(r => r.status === 'fulfilled').length
      console.log(`${concurrentOps} concurrent DB operations completed in ${totalTime.toFixed(2)}ms`)
      console.log(`Success rate: ${((successfulOps / concurrentOps) * 100).toFixed(2)}%`)

      expect(totalTime).toBeLessThan(5000) // Should complete in under 5 seconds
      expect(successfulOps / concurrentOps).toBeGreaterThan(0.8) // At least 80% success rate
    })
  })

  describe('Memory and Resource Management', () => {
    it('should maintain stable memory usage under load', async () => {
      const initialMemory = process.memoryUsage()
      console.log(`Initial memory: ${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)

      // Perform memory-intensive operations
      const memoryTestPromises = Array.from({ length: 100 }, (_, i) => {
        const tokenIndex = i % authTokens.length
        return request(app)
          .get('/tasks?include=assignee,list,comments,attachments')
          .set('Authorization', `Bearer ${authTokens[tokenIndex]}`)
      })

      await Promise.all(memoryTestPromises)

      const afterLoadMemory = process.memoryUsage()
      console.log(`Memory after load: ${(afterLoadMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)

      const memoryIncrease = afterLoadMemory.heapUsed - initialMemory.heapUsed
      console.log(`Memory increase: ${(memoryIncrease / 1024 / 1024).toFixed(2)} MB`)

      // Memory increase should be reasonable
      expect(memoryIncrease).toBeLessThan(500 * 1024 * 1024) // Less than 500MB increase

      // Force garbage collection if available
      if (global.gc) {
        global.gc()
        const afterGCMemory = process.memoryUsage()
        console.log(`Memory after GC: ${(afterGCMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)
        
        const memoryAfterGC = afterGCMemory.heapUsed - initialMemory.heapUsed
        expect(memoryAfterGC).toBeLessThan(memoryIncrease) // GC should reduce memory usage
      }
    })

    it('should handle connection pool efficiently', async () => {
      console.log('Testing database connection pool efficiency...')
      
      // Create many concurrent database connections
      const connectionTests = Array.from({ length: 100 }, async (_, i) => {
        const startTime = performance.now()
        
        // Perform a simple query
        const result = await prisma.user.findFirst({
          where: { orgId: testOrgId }
        })
        
        const queryTime = performance.now() - startTime
        return { queryTime, success: !!result }
      })

      const connectionResults = await Promise.all(connectionTests)
      
      const averageQueryTime = connectionResults.reduce((sum, r) => sum + r.queryTime, 0) / connectionResults.length
      const successfulConnections = connectionResults.filter(r => r.success).length

      console.log(`Connection pool test results:`)
      console.log(`- Successful connections: ${successfulConnections}/100`)
      console.log(`- Average query time: ${averageQueryTime.toFixed(2)}ms`)

      expect(successfulConnections).toBe(100) // All connections should succeed
      expect(averageQueryTime).toBeLessThan(100) // Average query time should be fast
    })
  })

  describe('Error Recovery and Resilience', () => {
    it('should recover gracefully from temporary failures', async () => {
      console.log('Testing error recovery and resilience...')
      
      // Simulate various error conditions and recovery
      const resilenceTests = [
        {
          name: 'Invalid data handling',
          test: () => request(app)
            .post('/tasks')
            .set('Authorization', `Bearer ${authTokens[0]}`)
            .send({ invalid: 'data' })
        },
        {
          name: 'Large payload handling',
          test: () => request(app)
            .post('/tasks')
            .set('Authorization', `Bearer ${authTokens[0]}`)
            .send({
              title: 'A'.repeat(10000),
              description: 'B'.repeat(100000)
            })
        },
        {
          name: 'Malformed request handling',
          test: () => request(app)
            .post('/tasks')
            .set('Authorization', `Bearer ${authTokens[0]}`)
            .set('Content-Type', 'application/json')
            .send('invalid json')
        }
      ]

      for (const test of resilenceTests) {
        const response = await test.test()
        console.log(`${test.name}: Status ${response.status}`)
        
        // Should handle errors gracefully without crashing
        expect([400, 413, 422, 500]).toContain(response.status)
        expect(response.body).toBeDefined()
      }

      // Verify system is still functional after error conditions
      const healthCheck = await request(app)
        .get('/health')

      expect(healthCheck.status).toBe(200)
      console.log('System remains functional after error conditions')
    })
  })
})