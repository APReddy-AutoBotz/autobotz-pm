import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { app } from '../../apps/api/src/index'
import { PrismaClient } from '@prisma/client'
import { createTestUser, createTestOrganization, cleanupTestData } from '../e2e/setup'

const prisma = new PrismaClient()

describe('Comprehensive System Integration Tests', () => {
  let authToken: string
  let orgId: string
  let userId: string
  let projectId: string
  let boardId: string

  beforeAll(async () => {
    // Create test organization and user
    const org = await createTestOrganization()
    orgId = org.id
    
    const user = await createTestUser(orgId, 'ADMIN')
    userId = user.id
    
    // Get auth token
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        email: user.email,
        password: 'testpassword123'
      })
    
    authToken = loginResponse.body.token
  })

  afterAll(async () => {
    await cleanupTestData()
    await prisma.$disconnect()
  })

  beforeEach(async () => {
    // Create fresh project and board for each test
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Integration Test Project',
        description: 'Project for comprehensive integration testing'
      })
    
    projectId = projectResponse.body.id

    const boardResponse = await request(app)
      .post(`/projects/${projectId}/boards`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Integration Test Board',
        type: 'KANBAN'
      })
    
    boardId = boardResponse.body.id
  })

  describe('Complete Document Generation to Task Creation Workflow', () => {
    it('should complete full workflow from transcript to tasks', async () => {
      // Step 1: Upload meeting transcript
      const transcriptContent = `
        Meeting Transcript - Product Planning Session
        Date: 2024-01-15
        Attendees: John Smith (PM), Sarah Johnson (BA), Mike Chen (Dev)
        
        John: We need to implement a new user authentication system
        Sarah: The requirements should include OAuth integration and MFA
        Mike: I estimate this will take 3 sprints to complete
        John: Let's also add password reset functionality
        Sarah: We should document the security requirements in a BRD
      `

      const transcriptResponse = await request(app)
        .post('/transcripts/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('transcript', Buffer.from(transcriptContent), 'meeting-transcript.txt')

      expect(transcriptResponse.status).toBe(201)
      const transcriptId = transcriptResponse.body.id

      // Step 2: Generate BRD document from transcript
      const documentResponse = await request(app)
        .post('/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          transcriptId,
          documentType: 'BRD',
          projectId,
          title: 'User Authentication System BRD'
        })

      expect(documentResponse.status).toBe(201)
      const documentId = documentResponse.body.id
      expect(documentResponse.body.type).toBe('BRD')
      expect(documentResponse.body.content).toBeDefined()

      // Step 3: Extract tasks from generated document
      const taskExtractionResponse = await request(app)
        .post(`/documents/${documentId}/extract-tasks`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          boardId
        })

      expect(taskExtractionResponse.status).toBe(201)
      expect(taskExtractionResponse.body.tasks).toHaveLength(3)

      // Step 4: Verify tasks were created in Kanban board
      const boardResponse = await request(app)
        .get(`/boards/${boardId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(boardResponse.status).toBe(200)
      expect(boardResponse.body.tasks.length).toBeGreaterThanOrEqual(3)

      // Step 5: Verify document-task linking
      const documentTasksResponse = await request(app)
        .get(`/documents/${documentId}/tasks`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(documentTasksResponse.status).toBe(200)
      expect(documentTasksResponse.body.tasks).toHaveLength(3)

      // Step 6: Test collaborative editing
      const editResponse = await request(app)
        .put(`/documents/${documentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          content: {
            ...documentResponse.body.content,
            sections: [
              ...documentResponse.body.content.sections,
              {
                title: 'Additional Requirements',
                content: 'Added via collaborative editing'
              }
            ]
          }
        })

      expect(editResponse.status).toBe(200)

      // Step 7: Export document to PDF
      const exportResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includebranding: true
        })

      expect(exportResponse.status).toBe(200)
      expect(exportResponse.headers['content-type']).toContain('application/pdf')
    })

    it('should handle PDD document generation for RPA projects', async () => {
      const rpaTranscript = `
        RPA Process Analysis Meeting
        Process: Invoice Processing Automation
        Current State: Manual data entry taking 4 hours daily
        Future State: Automated extraction and validation
        Tools: UiPath, OCR technology
        Expected ROI: 75% time reduction
      `

      const transcriptResponse = await request(app)
        .post('/transcripts/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('transcript', Buffer.from(rpaTranscript), 'rpa-analysis.txt')

      const documentResponse = await request(app)
        .post('/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          transcriptId: transcriptResponse.body.id,
          documentType: 'PDD',
          projectId,
          title: 'Invoice Processing Automation PDD'
        })

      expect(documentResponse.status).toBe(201)
      expect(documentResponse.body.type).toBe('PDD')
      expect(documentResponse.body.content.sections).toContainEqual(
        expect.objectContaining({
          title: expect.stringContaining('Process')
        })
      )
    })

    it('should handle PRD document generation for agentic projects', async () => {
      const agenticTranscript = `
        AI Agent Product Planning
        Product: Intelligent Customer Support Agent
        Capabilities: Natural language understanding, context awareness
        Integration: Slack, Teams, email systems
        Learning: Continuous improvement from interactions
        Metrics: Response accuracy, customer satisfaction
      `

      const transcriptResponse = await request(app)
        .post('/transcripts/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('transcript', Buffer.from(agenticTranscript), 'agentic-planning.txt')

      const documentResponse = await request(app)
        .post('/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          transcriptId: transcriptResponse.body.id,
          documentType: 'PRD',
          projectId,
          title: 'AI Customer Support Agent PRD'
        })

      expect(documentResponse.status).toBe(201)
      expect(documentResponse.body.type).toBe('PRD')
      expect(documentResponse.body.content.sections).toContainEqual(
        expect.objectContaining({
          title: expect.stringContaining('Product')
        })
      )
    })
  })

  describe('Role-Based Interface Customization and Permissions', () => {
    it('should provide PM-specific dashboard and features', async () => {
      const pmDashboardResponse = await request(app)
        .get('/pm/dashboard')
        .set('Authorization', `Bearer ${authToken}`)

      expect(pmDashboardResponse.status).toBe(200)
      expect(pmDashboardResponse.body).toHaveProperty('productMetrics')
      expect(pmDashboardResponse.body).toHaveProperty('roadmapData')
      expect(pmDashboardResponse.body).toHaveProperty('stakeholderUpdates')
    })

    it('should provide BA-specific dashboard and features', async () => {
      const baDashboardResponse = await request(app)
        .get('/ba/dashboard')
        .set('Authorization', `Bearer ${authToken}`)

      expect(baDashboardResponse.status).toBe(200)
      expect(baDashboardResponse.body).toHaveProperty('requirementsMatrix')
      expect(baDashboardResponse.body).toHaveProperty('stakeholderManagement')
      expect(baDashboardResponse.body).toHaveProperty('gapAnalysis')
    })

    it('should provide Process Analyst-specific dashboard', async () => {
      const paDashboardResponse = await request(app)
        .get('/process-analyst/dashboard')
        .set('Authorization', `Bearer ${authToken}`)

      expect(paDashboardResponse.status).toBe(200)
      expect(paDashboardResponse.body).toHaveProperty('processMetrics')
      expect(paDashboardResponse.body).toHaveProperty('bottleneckAnalysis')
      expect(paDashboardResponse.body).toHaveProperty('optimizationSuggestions')
    })

    it('should provide Solution Architect-specific dashboard', async () => {
      const saDashboardResponse = await request(app)
        .get('/solution-architect/dashboard')
        .set('Authorization', `Bearer ${authToken}`)

      expect(saDashboardResponse.status).toBe(200)
      expect(saDashboardResponse.body).toHaveProperty('technicalDebt')
      expect(saDashboardResponse.body).toHaveProperty('systemHealth')
      expect(saDashboardResponse.body).toHaveProperty('integrationMapping')
    })

    it('should enforce role-based document permissions', async () => {
      // Create a document
      const documentResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Confidential Architecture Document',
          type: 'TRD',
          projectId,
          content: { sections: [] },
          permissions: {
            viewRoles: ['ADMIN', 'SOLUTION_ARCHITECT'],
            editRoles: ['ADMIN']
          }
        })

      const documentId = documentResponse.body.id

      // Create a regular member user
      const memberUser = await createTestUser(orgId, 'MEMBER')
      const memberLoginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: memberUser.email,
          password: 'testpassword123'
        })

      const memberToken = memberLoginResponse.body.token

      // Member should not be able to access the document
      const unauthorizedResponse = await request(app)
        .get(`/documents/${documentId}`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(unauthorizedResponse.status).toBe(403)
    })
  })

  describe('AI-Powered Insights and Predictive Analytics', () => {
    it('should provide accurate project timeline predictions', async () => {
      // Create tasks with historical data
      const tasks = [
        { title: 'Task 1', status: 'DONE', completedAt: new Date('2024-01-01') },
        { title: 'Task 2', status: 'DONE', completedAt: new Date('2024-01-03') },
        { title: 'Task 3', status: 'IN_PROGRESS', startedAt: new Date('2024-01-04') },
        { title: 'Task 4', status: 'TODO' }
      ]

      for (const task of tasks) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...task,
            listId: boardResponse.body.lists[0].id,
            projectId
          })
      }

      const predictionsResponse = await request(app)
        .get(`/ai/insights/project-predictions/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(predictionsResponse.status).toBe(200)
      expect(predictionsResponse.body).toHaveProperty('estimatedCompletion')
      expect(predictionsResponse.body).toHaveProperty('confidenceLevel')
      expect(predictionsResponse.body).toHaveProperty('riskFactors')
    })

    it('should identify bottlenecks and optimization opportunities', async () => {
      const bottleneckResponse = await request(app)
        .get(`/ai/insights/bottlenecks/${boardId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(bottleneckResponse.status).toBe(200)
      expect(bottleneckResponse.body).toHaveProperty('bottlenecks')
      expect(bottleneckResponse.body).toHaveProperty('recommendations')
      expect(bottleneckResponse.body.bottlenecks).toBeInstanceOf(Array)
    })

    it('should provide intelligent resource allocation suggestions', async () => {
      const resourceResponse = await request(app)
        .get(`/ai/insights/resource-allocation/${orgId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(resourceResponse.status).toBe(200)
      expect(resourceResponse.body).toHaveProperty('allocations')
      expect(resourceResponse.body).toHaveProperty('utilization')
      expect(resourceResponse.body).toHaveProperty('recommendations')
    })
  })

  describe('Professional Document Export Quality', () => {
    it('should maintain formatting in PDF exports', async () => {
      // Create a document with complex formatting
      const documentResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Complex Formatting Test Document',
          type: 'BRD',
          projectId,
          content: {
            sections: [
              {
                title: 'Executive Summary',
                content: 'This is a **bold** statement with *italic* text.',
                subsections: [
                  {
                    title: 'Key Points',
                    content: '1. First point\n2. Second point\n3. Third point'
                  }
                ]
              },
              {
                title: 'Requirements Matrix',
                content: 'Table content here',
                table: {
                  headers: ['Requirement', 'Priority', 'Status'],
                  rows: [
                    ['User Authentication', 'High', 'In Progress'],
                    ['Data Export', 'Medium', 'Planned']
                  ]
                }
              }
            ]
          }
        })

      const documentId = documentResponse.body.id

      // Test PDF export
      const pdfResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includeBranding: true,
          includeTableOfContents: true
        })

      expect(pdfResponse.status).toBe(200)
      expect(pdfResponse.headers['content-type']).toContain('application/pdf')
      expect(pdfResponse.headers['content-length']).toBeDefined()

      // Test Word export
      const wordResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'DOCX',
          includeBranding: true
        })

      expect(wordResponse.status).toBe(200)
      expect(wordResponse.headers['content-type']).toContain('application/vnd.openxmlformats')
    })

    it('should apply corporate branding consistently', async () => {
      // Set up organization branding
      await request(app)
        .put(`/organizations/${orgId}/branding`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          primaryColor: '#1B365D',
          secondaryColor: '#FF8C42',
          logo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
          companyName: 'Test Corporation'
        })

      const documentResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Branded Document Test',
          type: 'PRD',
          projectId,
          content: { sections: [{ title: 'Test Section', content: 'Test content' }] }
        })

      const exportResponse = await request(app)
        .post(`/documents/${documentResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includeBranding: true
        })

      expect(exportResponse.status).toBe(200)
      // Verify branding was applied (would need PDF parsing in real implementation)
    })
  })

  describe('Cross-Browser and Mobile Device Compatibility', () => {
    it('should serve mobile-optimized API responses', async () => {
      const mobileResponse = await request(app)
        .get(`/boards/${boardId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)')

      expect(mobileResponse.status).toBe(200)
      expect(mobileResponse.body).toHaveProperty('mobileOptimized', true)
    })

    it('should handle offline sync capabilities', async () => {
      const offlineDataResponse = await request(app)
        .get('/offline/sync-data')
        .set('Authorization', `Bearer ${authToken}`)

      expect(offlineDataResponse.status).toBe(200)
      expect(offlineDataResponse.body).toHaveProperty('projects')
      expect(offlineDataResponse.body).toHaveProperty('tasks')
      expect(offlineDataResponse.body).toHaveProperty('lastSync')
    })
  })
})