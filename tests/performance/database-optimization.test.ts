import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@autobotz-pm/db'
import { performance } from 'perf_hooks'

const prisma = new PrismaClient()

describe('Database Performance Optimization Tests', () => {
  let testOrgId: string
  let testUserId: string
  let testProjectId: string

  beforeAll(async () => {
    // Set up test environment
    process.env.NODE_ENV = 'test'
    process.env.DATABASE_URL = 'file:./test-performance.db'

    // Create test data
    const org = await prisma.organization.create({
      data: { name: 'Performance Test Org' }
    })
    testOrgId = org.id

    const user = await prisma.user.create({
      data: {
        email: 'perf-test@example.com',
        passwordHash: 'hashed-password',
        name: 'Performance Test User',
        orgId: testOrgId
      }
    })
    testUserId = user.id

    const project = await prisma.project.create({
      data: {
        name: 'Performance Test Project',
        orgId: testOrgId
      }
    })
    testProjectId = project.id
  })

  afterAll(async () => {
    // Clean up test data
    await prisma.task.deleteMany()
    await prisma.list.deleteMany()
    await prisma.board.deleteMany()
    await prisma.project.deleteMany()
    await prisma.user.deleteMany()
    await prisma.organization.deleteMany()
    await prisma.$disconnect()
  })

  describe('Large Dataset Query Performance', () => {
    it('should handle large task datasets efficiently', async () => {
      // Create a board with lists
      const board = await prisma.board.create({
        data: {
          name: 'Performance Test Board',
          projectId: testProjectId
        }
      })

      const lists = await Promise.all([
        prisma.list.create({ data: { name: 'To Do', position: 0, boardId: board.id } }),
        prisma.list.create({ data: { name: 'In Progress', position: 1, boardId: board.id } }),
        prisma.list.create({ data: { name: 'Done', position: 2, boardId: board.id } })
      ])

      // Create 1000 tasks
      console.log('Creating 1000 tasks for performance testing...')
      const taskData = Array.from({ length: 1000 }, (_, i) => ({
        title: `Performance Test Task ${i + 1}`,
        description: `This is a performance test task with description ${i + 1}`,
        status: i < 300 ? 'TODO' : i < 700 ? 'IN_PROGRESS' : 'DONE',
        priority: i % 4 === 0 ? 'HIGH' : i % 4 === 1 ? 'MEDIUM' : 'LOW',
        listId: lists[i % 3].id,
        position: i,
        assigneeId: i % 2 === 0 ? testUserId : null,
        createdAt: new Date(Date.now() - (1000 - i) * 60000) // Spread over time
      }))

      const startCreate = performance.now()
      await prisma.task.createMany({ data: taskData })
      const createTime = performance.now() - startCreate
      console.log(`Task creation time: ${createTime.toFixed(2)}ms`)
      expect(createTime).toBeLessThan(5000) // Should create 1000 tasks in under 5 seconds

      // Test query performance with various filters
      const startQuery = performance.now()
      const tasks = await prisma.task.findMany({
        where: {
          list: {
            board: {
              projectId: testProjectId
            }
          }
        },
        include: {
          assignee: true,
          list: true
        },
        orderBy: {
          createdAt: 'desc'
        }
      })
      const queryTime = performance.now() - startQuery
      console.log(`Query time for 1000 tasks with joins: ${queryTime.toFixed(2)}ms`)
      expect(queryTime).toBeLessThan(1000) // Should query in under 1 second
      expect(tasks).toHaveLength(1000)

      // Test filtered query performance
      const startFilterQuery = performance.now()
      const filteredTasks = await prisma.task.findMany({
        where: {
          AND: [
            {
              list: {
                board: {
                  projectId: testProjectId
                }
              }
            },
            { status: 'IN_PROGRESS' },
            { priority: 'HIGH' }
          ]
        },
        include: {
          assignee: true,
          list: true
        }
      })
      const filterQueryTime = performance.now() - startFilterQuery
      console.log(`Filtered query time: ${filterQueryTime.toFixed(2)}ms`)
      expect(filterQueryTime).toBeLessThan(500) // Should filter quickly
      expect(filteredTasks.length).toBeGreaterThan(0)

      // Test pagination performance
      const startPagination = performance.now()
      const paginatedTasks = await prisma.task.findMany({
        where: {
          list: {
            board: {
              projectId: testProjectId
            }
          }
        },
        skip: 100,
        take: 50,
        orderBy: {
          createdAt: 'desc'
        }
      })
      const paginationTime = performance.now() - startPagination
      console.log(`Pagination query time: ${paginationTime.toFixed(2)}ms`)
      expect(paginationTime).toBeLessThan(200) // Should paginate quickly
      expect(paginatedTasks).toHaveLength(50)
    })

    it('should optimize document queries with large content', async () => {
      // Create documents with large content
      const largeContent = {
        sections: Array.from({ length: 50 }, (_, i) => ({
          title: `Section ${i + 1}`,
          content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(100),
          subsections: Array.from({ length: 10 }, (_, j) => ({
            title: `Subsection ${i + 1}.${j + 1}`,
            content: 'Detailed subsection content with lots of text. '.repeat(50)
          }))
        }))
      }

      console.log('Creating 100 large documents...')
      const documentData = Array.from({ length: 100 }, (_, i) => ({
        title: `Large Document ${i + 1}`,
        type: 'BRD',
        content: largeContent,
        status: 'DRAFT',
        authorId: testUserId,
        orgId: testOrgId,
        projectId: testProjectId,
        version: 1
      }))

      const startDocCreate = performance.now()
      await prisma.document.createMany({ data: documentData })
      const docCreateTime = performance.now() - startDocCreate
      console.log(`Document creation time: ${docCreateTime.toFixed(2)}ms`)
      expect(docCreateTime).toBeLessThan(10000) // Should create in under 10 seconds

      // Test document query performance
      const startDocQuery = performance.now()
      const documents = await prisma.document.findMany({
        where: {
          orgId: testOrgId
        },
        include: {
          author: true,
          project: true
        },
        orderBy: {
          updatedAt: 'desc'
        }
      })
      const docQueryTime = performance.now() - startDocQuery
      console.log(`Document query time: ${docQueryTime.toFixed(2)}ms`)
      expect(docQueryTime).toBeLessThan(2000) // Should query in under 2 seconds
      expect(documents).toHaveLength(100)

      // Test document search performance
      const startSearch = performance.now()
      const searchResults = await prisma.document.findMany({
        where: {
          AND: [
            { orgId: testOrgId },
            {
              OR: [
                { title: { contains: 'Document 1' } },
                { content: { path: ['sections', '0', 'title'], string_contains: 'Section 1' } }
              ]
            }
          ]
        }
      })
      const searchTime = performance.now() - startSearch
      console.log(`Document search time: ${searchTime.toFixed(2)}ms`)
      expect(searchTime).toBeLessThan(1000) // Should search quickly
      expect(searchResults.length).toBeGreaterThan(0)
    })
  })

  describe('Concurrent Access Performance', () => {
    it('should handle concurrent task updates efficiently', async () => {
      // Create a smaller dataset for concurrent testing
      const board = await prisma.board.create({
        data: {
          name: 'Concurrent Test Board',
          projectId: testProjectId
        }
      })

      const list = await prisma.list.create({
        data: { name: 'Concurrent List', position: 0, boardId: board.id }
      })

      // Create 100 tasks
      const taskData = Array.from({ length: 100 }, (_, i) => ({
        title: `Concurrent Task ${i + 1}`,
        listId: list.id,
        position: i
      }))

      await prisma.task.createMany({ data: taskData })
      const tasks = await prisma.task.findMany({ where: { listId: list.id } })

      // Simulate concurrent updates
      const startConcurrent = performance.now()
      const updatePromises = tasks.map((task, index) =>
        prisma.task.update({
          where: { id: task.id },
          data: {
            title: `Updated Concurrent Task ${index + 1}`,
            description: `Updated at ${Date.now()}`
          }
        })
      )

      await Promise.all(updatePromises)
      const concurrentTime = performance.now() - startConcurrent
      console.log(`Concurrent update time for 100 tasks: ${concurrentTime.toFixed(2)}ms`)
      expect(concurrentTime).toBeLessThan(3000) // Should handle concurrent updates efficiently

      // Verify all updates completed successfully
      const updatedTasks = await prisma.task.findMany({
        where: { listId: list.id }
      })
      expect(updatedTasks.every(task => task.title.startsWith('Updated'))).toBe(true)
    })

    it('should handle concurrent document generation requests', async () => {
      // Simulate multiple users generating documents simultaneously
      const concurrentRequests = 20
      const startConcurrentDocs = performance.now()

      const docPromises = Array.from({ length: concurrentRequests }, (_, i) =>
        prisma.document.create({
          data: {
            title: `Concurrent Document ${i + 1}`,
            type: 'PRD',
            content: {
              sections: [{
                title: 'Generated Section',
                content: `This document was generated concurrently ${i + 1}`
              }]
            },
            status: 'DRAFT',
            authorId: testUserId,
            orgId: testOrgId,
            projectId: testProjectId,
            version: 1
          }
        })
      )

      const results = await Promise.all(docPromises)
      const concurrentDocTime = performance.now() - startConcurrentDocs
      console.log(`Concurrent document creation time: ${concurrentDocTime.toFixed(2)}ms`)
      expect(concurrentDocTime).toBeLessThan(5000) // Should handle concurrent creation
      expect(results).toHaveLength(concurrentRequests)
    })
  })

  describe('Index and Query Optimization', () => {
    it('should use efficient indexes for common queries', async () => {
      // Test organization-scoped queries (should use orgId index)
      const startOrgQuery = performance.now()
      const orgTasks = await prisma.task.findMany({
        where: {
          list: {
            board: {
              project: {
                orgId: testOrgId
              }
            }
          }
        },
        take: 100
      })
      const orgQueryTime = performance.now() - startOrgQuery
      console.log(`Organization-scoped query time: ${orgQueryTime.toFixed(2)}ms`)
      expect(orgQueryTime).toBeLessThan(500) // Should be fast with proper indexing

      // Test assignee-based queries (should use assigneeId index)
      const startAssigneeQuery = performance.now()
      const assigneeTasks = await prisma.task.findMany({
        where: {
          assigneeId: testUserId
        },
        take: 100
      })
      const assigneeQueryTime = performance.now() - startAssigneeQuery
      console.log(`Assignee query time: ${assigneeQueryTime.toFixed(2)}ms`)
      expect(assigneeQueryTime).toBeLessThan(300) // Should be very fast with index

      // Test status-based queries (should use status index)
      const startStatusQuery = performance.now()
      const statusTasks = await prisma.task.findMany({
        where: {
          status: 'IN_PROGRESS'
        },
        take: 100
      })
      const statusQueryTime = performance.now() - startStatusQuery
      console.log(`Status query time: ${statusQueryTime.toFixed(2)}ms`)
      expect(statusQueryTime).toBeLessThan(300) // Should be fast with index
    })

    it('should optimize audit log queries', async () => {
      // Create audit log entries
      const auditData = Array.from({ length: 500 }, (_, i) => ({
        action: i % 5 === 0 ? 'CREATE' : i % 5 === 1 ? 'UPDATE' : i % 5 === 2 ? 'DELETE' : i % 5 === 3 ? 'VIEW' : 'EXPORT',
        entityType: i % 3 === 0 ? 'TASK' : i % 3 === 1 ? 'DOCUMENT' : 'PROJECT',
        entityId: `entity-${i}`,
        userId: testUserId,
        orgId: testOrgId,
        createdAt: new Date(Date.now() - (500 - i) * 60000)
      }))

      await prisma.auditLog.createMany({ data: auditData })

      // Test audit log queries with date range
      const startAuditQuery = performance.now()
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          AND: [
            { orgId: testOrgId },
            { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, // Last 24 hours
            { action: 'UPDATE' }
          ]
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 50
      })
      const auditQueryTime = performance.now() - startAuditQuery
      console.log(`Audit log query time: ${auditQueryTime.toFixed(2)}ms`)
      expect(auditQueryTime).toBeLessThan(500) // Should be fast with proper indexing
      expect(auditLogs.length).toBeGreaterThan(0)
    })
  })

  describe('Memory Usage Optimization', () => {
    it('should handle large result sets without excessive memory usage', async () => {
      const initialMemory = process.memoryUsage()
      console.log(`Initial memory usage: ${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)

      // Query large dataset
      const largeTasks = await prisma.task.findMany({
        where: {
          list: {
            board: {
              project: {
                orgId: testOrgId
              }
            }
          }
        },
        include: {
          assignee: true,
          list: {
            include: {
              board: {
                include: {
                  project: true
                }
              }
            }
          }
        }
      })

      const afterQueryMemory = process.memoryUsage()
      console.log(`Memory after large query: ${(afterQueryMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)
      
      const memoryIncrease = afterQueryMemory.heapUsed - initialMemory.heapUsed
      console.log(`Memory increase: ${(memoryIncrease / 1024 / 1024).toFixed(2)} MB`)
      
      // Memory increase should be reasonable for the dataset size
      expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024) // Less than 100MB increase
      expect(largeTasks.length).toBeGreaterThan(0)

      // Force garbage collection if available
      if (global.gc) {
        global.gc()
        const afterGCMemory = process.memoryUsage()
        console.log(`Memory after GC: ${(afterGCMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`)
      }
    })
  })
})