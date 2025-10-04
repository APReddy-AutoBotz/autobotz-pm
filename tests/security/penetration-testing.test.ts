import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { PrismaClient } from '@autobotz-pm/db'
import { createApp } from '../../apps/api/src/index'
import jwt from 'jsonwebtoken'

const prisma = new PrismaClient()
let app: any
let authToken: string
let testOrgId: string
let testUserId: string

describe('Security Penetration Testing', () => {
  beforeAll(async () => {
    // Set up test environment
    process.env.NODE_ENV = 'test'
    process.env.DATABASE_URL = 'file:./test-security.db'
    process.env.JWT_SECRET = 'test-secret-key-for-security-testing'
    
    app = createApp()

    // Create test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Security Test Org' }
    })
    testOrgId = org.id

    const user = await prisma.user.create({
      data: {
        email: 'security-test@example.com',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$test$hash',
        name: 'Security Test User',
        orgId: testOrgId,
        role: 'ADMIN'
      }
    })
    testUserId = user.id

    // Get auth token
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        email: 'security-test@example.com',
        password: 'password123'
      })
    
    authToken = loginResponse.body.token
  })

  afterAll(async () => {
    // Clean up
    await prisma.task.deleteMany()
    await prisma.document.deleteMany()
    await prisma.auditLog.deleteMany()
    await prisma.user.deleteMany()
    await prisma.organization.deleteMany()
    await prisma.$disconnect()
  })

  describe('Authentication Security Tests', () => {
    it('should reject requests with invalid JWT tokens', async () => {
      const invalidTokens = [
        'invalid.jwt.token',
        'Bearer invalid-token',
        jwt.sign({ userId: 'fake-id' }, 'wrong-secret'),
        jwt.sign({ userId: testUserId }, process.env.JWT_SECRET!, { expiresIn: '-1h' }), // Expired
        '', // Empty token
        'null',
        'undefined'
      ]

      for (const token of invalidTokens) {
        const response = await request(app)
          .get('/tasks')
          .set('Authorization', `Bearer ${token}`)

        expect(response.status).toBe(401)
        expect(response.body.error).toContain('Unauthorized')
      }
    })

    it('should prevent JWT token manipulation', async () => {
      // Try to manipulate JWT payload
      const validPayload = jwt.decode(authToken) as any
      const manipulatedPayload = { ...validPayload, role: 'SUPER_ADMIN', orgId: 'different-org' }
      
      const manipulatedToken = jwt.sign(manipulatedPayload, 'wrong-secret')
      
      const response = await request(app)
        .get('/admin/users')
        .set('Authorization', `Bearer ${manipulatedToken}`)

      expect(response.status).toBe(401)
    })

    it('should enforce rate limiting on authentication endpoints', async () => {
      const loginAttempts = Array.from({ length: 20 }, () =>
        request(app)
          .post('/auth/login')
          .send({
            email: 'nonexistent@example.com',
            password: 'wrong-password'
          })
      )

      const responses = await Promise.all(loginAttempts)
      
      // Should start rate limiting after multiple failed attempts
      const rateLimitedResponses = responses.filter(r => r.status === 429)
      expect(rateLimitedResponses.length).toBeGreaterThan(0)
    })
  })

  describe('Authorization Security Tests', () => {
    it('should prevent cross-organization data access', async () => {
      // Create another organization and user
      const otherOrg = await prisma.organization.create({
        data: { name: 'Other Security Test Org' }
      })

      const otherUser = await prisma.user.create({
        data: {
          email: 'other-security@example.com',
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$test$hash',
          name: 'Other Security User',
          orgId: otherOrg.id
        }
      })

      // Create data in other org
      const otherProject = await prisma.project.create({
        data: {
          name: 'Other Org Project',
          orgId: otherOrg.id
        }
      })

      // Try to access other org's data with current user's token
      const response = await request(app)
        .get(`/projects/${otherProject.id}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(404) // Should not find resource from other org
    })

    it('should enforce role-based access control', async () => {
      // Create a regular user (non-admin)
      const regularUser = await prisma.user.create({
        data: {
          email: 'regular-user@example.com',
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$test$hash',
          name: 'Regular User',
          orgId: testOrgId,
          role: 'MEMBER'
        }
      })

      // Get token for regular user
      const regularLoginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'regular-user@example.com',
          password: 'password123'
        })
      
      const regularToken = regularLoginResponse.body.token

      // Try to access admin endpoints
      const adminEndpoints = [
        '/admin/users',
        '/admin/organizations',
        '/admin/api-tokens'
      ]

      for (const endpoint of adminEndpoints) {
        const response = await request(app)
          .get(endpoint)
          .set('Authorization', `Bearer ${regularToken}`)

        expect(response.status).toBe(403) // Forbidden
      }
    })
  })

  describe('Input Validation Security Tests', () => {
    it('should prevent SQL injection attempts', async () => {
      const sqlInjectionPayloads = [
        "'; DROP TABLE users; --",
        "' OR '1'='1",
        "'; UPDATE users SET role='ADMIN' WHERE id='1'; --",
        "' UNION SELECT * FROM users --",
        "'; INSERT INTO users (email, role) VALUES ('hacker@evil.com', 'ADMIN'); --"
      ]

      for (const payload of sqlInjectionPayloads) {
        // Try SQL injection in task title
        const response = await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: payload,
            description: 'Test task'
          })

        // Should either reject the input or sanitize it safely
        if (response.status === 201) {
          expect(response.body.title).not.toContain('DROP TABLE')
          expect(response.body.title).not.toContain('UPDATE users')
        } else {
          expect(response.status).toBe(400) // Bad request due to validation
        }
      }
    })

    it('should prevent XSS attacks in user inputs', async () => {
      const xssPayloads = [
        '<script>alert("XSS")</script>',
        '<img src="x" onerror="alert(1)">',
        'javascript:alert("XSS")',
        '<svg onload="alert(1)">',
        '"><script>alert("XSS")</script>',
        '<iframe src="javascript:alert(1)"></iframe>'
      ]

      for (const payload of xssPayloads) {
        const response = await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: `Task with XSS: ${payload}`,
            description: `Description with XSS: ${payload}`
          })

        if (response.status === 201) {
          // Should sanitize or escape the XSS payload
          expect(response.body.title).not.toContain('<script>')
          expect(response.body.description).not.toContain('<script>')
          expect(response.body.title).not.toContain('javascript:')
          expect(response.body.description).not.toContain('javascript:')
        }
      }
    })

    it('should validate file upload security', async () => {
      // Test malicious file uploads
      const maliciousFiles = [
        { filename: 'malware.exe', content: 'MZ\x90\x00', mimetype: 'application/octet-stream' },
        { filename: 'script.php', content: '<?php system($_GET["cmd"]); ?>', mimetype: 'application/x-php' },
        { filename: 'shell.jsp', content: '<%@ page import="java.io.*" %>', mimetype: 'application/x-jsp' },
        { filename: '../../../etc/passwd', content: 'root:x:0:0:root:/root:/bin/bash', mimetype: 'text/plain' }
      ]

      for (const file of maliciousFiles) {
        const response = await request(app)
          .post('/files/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', Buffer.from(file.content), {
            filename: file.filename,
            contentType: file.mimetype
          })

        // Should reject dangerous file types or sanitize filenames
        if (response.status !== 200) {
          expect([400, 415, 422]).toContain(response.status) // Bad request or unsupported media type
        } else {
          // If accepted, filename should be sanitized
          expect(response.body.filename).not.toContain('../')
          expect(response.body.filename).not.toContain('.exe')
          expect(response.body.filename).not.toContain('.php')
        }
      }
    })
  })

  describe('API Security Tests', () => {
    it('should enforce proper CORS policies', async () => {
      const response = await request(app)
        .options('/tasks')
        .set('Origin', 'https://malicious-site.com')
        .set('Access-Control-Request-Method', 'GET')

      // Should have proper CORS headers
      expect(response.headers['access-control-allow-origin']).toBeDefined()
      expect(response.headers['access-control-allow-methods']).toBeDefined()
      
      // Should not allow arbitrary origins in production
      if (process.env.NODE_ENV === 'production') {
        expect(response.headers['access-control-allow-origin']).not.toBe('*')
      }
    })

    it('should prevent parameter pollution attacks', async () => {
      // Test parameter pollution
      const response = await request(app)
        .get('/tasks?status=TODO&status=DONE&priority=HIGH&priority=LOW')
        .set('Authorization', `Bearer ${authToken}`)

      // Should handle parameter pollution gracefully
      expect(response.status).toBe(200)
      // Should not cause server errors or unexpected behavior
    })

    it('should enforce request size limits', async () => {
      // Test large payload attack
      const largePayload = {
        title: 'A'.repeat(10000),
        description: 'B'.repeat(100000),
        metadata: 'C'.repeat(1000000)
      }

      const response = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send(largePayload)

      // Should reject overly large payloads
      expect([400, 413, 422]).toContain(response.status) // Bad request or payload too large
    })
  })

  describe('Document Security Tests', () => {
    it('should prevent unauthorized document access', async () => {
      // Create a document
      const document = await prisma.document.create({
        data: {
          title: 'Confidential Document',
          type: 'BRD',
          content: { sections: [{ title: 'Secret', content: 'Confidential information' }] },
          status: 'DRAFT',
          authorId: testUserId,
          orgId: testOrgId,
          version: 1
        }
      })

      // Try to access without authentication
      const unauthResponse = await request(app)
        .get(`/documents/${document.id}`)

      expect(unauthResponse.status).toBe(401)

      // Try to access with invalid document ID
      const invalidResponse = await request(app)
        .get('/documents/invalid-id-123')
        .set('Authorization', `Bearer ${authToken}`)

      expect(invalidResponse.status).toBe(404)
    })

    it('should prevent document content injection', async () => {
      const maliciousContent = {
        sections: [{
          title: '<script>alert("XSS")</script>',
          content: '${process.env.JWT_SECRET}', // Template injection attempt
          metadata: {
            '__proto__': { 'isAdmin': true }, // Prototype pollution
            'constructor': { 'prototype': { 'isAdmin': true } }
          }
        }]
      }

      const response = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Document',
          type: 'BRD',
          content: maliciousContent
        })

      if (response.status === 201) {
        // Should sanitize malicious content
        expect(JSON.stringify(response.body.content)).not.toContain('<script>')
        expect(JSON.stringify(response.body.content)).not.toContain('process.env')
        expect(JSON.stringify(response.body.content)).not.toContain('__proto__')
      }
    })
  })

  describe('Audit Log Security Tests', () => {
    it('should log security-relevant events', async () => {
      // Perform actions that should be logged
      await request(app)
        .post('/auth/login')
        .send({
          email: 'security-test@example.com',
          password: 'password123'
        })

      await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Audit Test Task',
          description: 'Task for audit testing'
        })

      // Check if events were logged
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          userId: testUserId,
          orgId: testOrgId
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 10
      })

      expect(auditLogs.length).toBeGreaterThan(0)
      
      // Should log CREATE actions
      const createLogs = auditLogs.filter(log => log.action === 'CREATE')
      expect(createLogs.length).toBeGreaterThan(0)
    })

    it('should prevent audit log tampering', async () => {
      // Try to delete audit logs (should be prevented)
      const deleteResponse = await request(app)
        .delete('/audit-logs/some-id')
        .set('Authorization', `Bearer ${authToken}`)

      expect([404, 405]).toContain(deleteResponse.status) // Not found or method not allowed

      // Try to modify audit logs (should be prevented)
      const updateResponse = await request(app)
        .put('/audit-logs/some-id')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ action: 'MODIFIED' })

      expect([404, 405]).toContain(updateResponse.status) // Not found or method not allowed
    })
  })

  describe('Session Security Tests', () => {
    it('should handle session fixation attacks', async () => {
      // Get initial session
      const initialResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'security-test@example.com',
          password: 'password123'
        })

      const initialToken = initialResponse.body.token

      // Logout
      await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${initialToken}`)

      // Try to use old token after logout
      const afterLogoutResponse = await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${initialToken}`)

      expect(afterLogoutResponse.status).toBe(401) // Should be unauthorized
    })

    it('should prevent concurrent session abuse', async () => {
      // Login multiple times with same credentials
      const loginPromises = Array.from({ length: 5 }, () =>
        request(app)
          .post('/auth/login')
          .send({
            email: 'security-test@example.com',
            password: 'password123'
          })
      )

      const loginResponses = await Promise.all(loginPromises)
      
      // All should succeed (or implement session limits if desired)
      loginResponses.forEach(response => {
        expect([200, 429]).toContain(response.status) // Success or rate limited
      })
    })
  })

  describe('Error Handling Security Tests', () => {
    it('should not leak sensitive information in error messages', async () => {
      // Test various error conditions
      const errorTests = [
        { endpoint: '/tasks/non-existent-id', expectedStatus: 404 },
        { endpoint: '/users/invalid-user-id', expectedStatus: 404 },
        { endpoint: '/documents/fake-document-id', expectedStatus: 404 }
      ]

      for (const test of errorTests) {
        const response = await request(app)
          .get(test.endpoint)
          .set('Authorization', `Bearer ${authToken}`)

        expect(response.status).toBe(test.expectedStatus)
        
        // Error messages should not contain sensitive information
        const errorMessage = JSON.stringify(response.body).toLowerCase()
        expect(errorMessage).not.toContain('password')
        expect(errorMessage).not.toContain('secret')
        expect(errorMessage).not.toContain('token')
        expect(errorMessage).not.toContain('database')
        expect(errorMessage).not.toContain('prisma')
      }
    })

    it('should handle malformed requests gracefully', async () => {
      const malformedRequests = [
        { body: 'invalid-json', contentType: 'application/json' },
        { body: '<xml>invalid</xml>', contentType: 'application/json' },
        { body: null, contentType: 'application/json' },
        { body: undefined, contentType: 'application/json' }
      ]

      for (const req of malformedRequests) {
        const response = await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .set('Content-Type', req.contentType)
          .send(req.body)

        // Should handle gracefully without crashing
        expect([400, 422]).toContain(response.status)
        expect(response.body.error).toBeDefined()
      }
    })
  })
})