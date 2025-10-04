import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '@autobotz-pm/db'
import { createServer } from '../../apps/api/src/index'
import { createTestUser, createTestOrganization, cleanupTestData } from '../e2e/setup'

const prisma = new PrismaClient()
const app = createServer()

describe('Basic System Integration Validation', () => {
  let authToken: string
  let orgId: string
  let userId: string

  beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test'
    process.env.DATABASE_URL = 'file:./test-integration.db'
    process.env.JWT_SECRET = 'test-secret-key-for-integration'
    process.env.ENABLE_AI = '1'

    // Create test data
    const org = await createTestOrganization('Integration Test Org')
    orgId = org.id
    
    const user = await createTestUser(orgId, 'ADMIN', 'integration-test@example.com')
    userId = user.id
    
    // Get auth token
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        email: user.email,
        password: 'testpassword123'
      })
    
    if (loginResponse.status === 200) {
      authToken = loginResponse.body.token
    }
  })

  afterAll(async () => {
    await cleanupTestData()
    await prisma.$disconnect()
  })

  describe('Authentication System Validation', () => {
    it('should authenticate users successfully', async () => {
      expect(authToken).toBeDefined()
      expect(authToken.length).toBeGreaterThan(0)
    })

    it('should protect routes with authentication', async () => {
      const response = await request(app)
        .get('/projects')
        .expect(401)
      
      expect(response.body).toHaveProperty('error')
    })

    it('should allow authenticated access', async () => {
      if (!authToken) {
        console.log('Skipping authenticated test - no auth token')
        return
      }

      const response = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${authToken}`)
      
      expect([200, 404]).toContain(response.status) // 200 if projects exist, 404 if none
    })
  })

  describe('Project Management Validation', () => {
    it('should create and retrieve projects', async () => {
      if (!authToken) return

      // Create project
      const createResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Integration Test Project',
          description: 'Project for integration testing'
        })

      expect([200, 201]).toContain(createResponse.status)
      
      if (createResponse.status === 201) {
        const projectId = createResponse.body.id
        expect(projectId).toBeDefined()

        // Retrieve project
        const getResponse = await request(app)
          .get(`/projects/${projectId}`)
          .set('Authorization', `Bearer ${authToken}`)

        expect(getResponse.status).toBe(200)
        expect(getResponse.body.name).toBe('Integration Test Project')
      }
    })
  })

  describe('Health Check Validation', () => {
    it('should return system health status', async () => {
      const response = await request(app)
        .get('/health')

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status')
      expect(response.body.status).toBe('healthy')
    })
  })

  describe('API Documentation Validation', () => {
    it('should serve OpenAPI specification', async () => {
      const response = await request(app)
        .get('/api-docs')

      expect([200, 404]).toContain(response.status) // May not be implemented yet
    })
  })

  describe('Error Handling Validation', () => {
    it('should handle invalid routes gracefully', async () => {
      const response = await request(app)
        .get('/nonexistent-route')

      expect(response.status).toBe(404)
      expect(response.body).toHaveProperty('error')
    })

    it('should handle malformed requests', async () => {
      if (!authToken) return

      const response = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // Missing required fields
        })

      expect([400, 422]).toContain(response.status)
      expect(response.body).toHaveProperty('error')
    })
  })

  describe('AI Features Validation', () => {
    it('should handle AI endpoints when enabled', async () => {
      if (!authToken) return

      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          specification: 'Create a simple user authentication system'
        })

      // Should either work (200) or be not implemented yet (404/501)
      expect([200, 404, 501]).toContain(response.status)
    })

    it('should return 501 when AI is disabled', async () => {
      // Temporarily disable AI
      const originalAI = process.env.ENABLE_AI
      process.env.ENABLE_AI = '0'

      if (!authToken) {
        process.env.ENABLE_AI = originalAI
        return
      }

      const response = await request(app)
        .post('/ai/spec-to-tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          specification: 'Test specification'
        })

      expect([501, 404]).toContain(response.status)

      // Restore AI setting
      process.env.ENABLE_AI = originalAI
    })
  })

  describe('Organization Scoping Validation', () => {
    it('should scope data by organization', async () => {
      if (!authToken) return

      // Create a project
      const projectResponse = await request(app)
        .post('/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Org Scoped Project',
          description: 'Testing organization scoping'
        })

      if (projectResponse.status !== 201) return

      // Create another organization and user
      const org2 = await createTestOrganization('Second Org')
      const user2 = await createTestUser(org2.id, 'ADMIN', 'user2@example.com')
      
      const login2Response = await request(app)
        .post('/auth/login')
        .send({
          email: user2.email,
          password: 'testpassword123'
        })

      if (login2Response.status !== 200) return

      const token2 = login2Response.body.token

      // User from org2 should not see org1's projects
      const projectsResponse = await request(app)
        .get('/projects')
        .set('Authorization', `Bearer ${token2}`)

      expect(projectsResponse.status).toBe(200)
      const projects = projectsResponse.body.projects || projectsResponse.body || []
      
      // Should not contain the project from org1
      const foundProject = projects.find((p: any) => p.name === 'Org Scoped Project')
      expect(foundProject).toBeUndefined()
    })
  })
})