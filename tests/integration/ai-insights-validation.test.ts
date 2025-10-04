import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { app } from '../../apps/api/src/index'
import { PrismaClient } from '@prisma/client'
import { createTestUser, createTestOrganization, cleanupTestData } from '../e2e/setup'

const prisma = new PrismaClient()

describe('AI-Powered Insights and Predictive Analytics Validation', () => {
  let authToken: string
  let orgId: string
  let userId: string
  let projectId: string
  let boardId: string

  beforeAll(async () => {
    const org = await createTestOrganization()
    orgId = org.id
    
    const user = await createTestUser(orgId, 'ADMIN')
    userId = user.id
    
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
    // Create test project and board
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'AI Test Project',
        description: 'Project for AI insights testing'
      })
    
    projectId = projectResponse.body.id

    const boardResponse = await request(app)
      .post(`/projects/${projectId}/boards`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'AI Test Board',
        type: 'KANBAN'
      })
    
    boardId = boardResponse.body.id
  })

  describe('Predictive Analytics Accuracy', () => {
    it('should provide accurate project timeline predictions based on historical data', async () => {
      // Create historical tasks with realistic completion patterns
      const historicalTasks = [
        {
          title: 'Setup Authentication',
          estimatedHours: 8,
          actualHours: 10,
          status: 'DONE',
          createdAt: new Date('2024-01-01'),
          completedAt: new Date('2024-01-02')
        },
        {
          title: 'Database Schema',
          estimatedHours: 16,
          actualHours: 20,
          status: 'DONE',
          createdAt: new Date('2024-01-02'),
          completedAt: new Date('2024-01-05')
        },
        {
          title: 'API Endpoints',
          estimatedHours: 24,
          actualHours: 28,
          status: 'DONE',
          createdAt: new Date('2024-01-05'),
          completedAt: new Date('2024-01-09')
        },
        {
          title: 'Frontend Components',
          estimatedHours: 32,
          actualHours: null,
          status: 'IN_PROGRESS',
          createdAt: new Date('2024-01-09'),
          startedAt: new Date('2024-01-10')
        },
        {
          title: 'Integration Testing',
          estimatedHours: 16,
          actualHours: null,
          status: 'TODO',
          createdAt: new Date('2024-01-09')
        }
      ]

      // Create tasks in the system
      for (const task of historicalTasks) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...task,
            listId: boardResponse.body.lists[0].id,
            projectId
          })
      }

      // Get AI predictions
      const predictionsResponse = await request(app)
        .get(`/ai/insights/project-predictions/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(predictionsResponse.status).toBe(200)
      
      const predictions = predictionsResponse.body
      expect(predictions).toHaveProperty('estimatedCompletion')
      expect(predictions).toHaveProperty('confidenceLevel')
      expect(predictions).toHaveProperty('riskFactors')
      expect(predictions).toHaveProperty('velocityTrend')
      
      // Validate prediction accuracy
      expect(predictions.confidenceLevel).toBeGreaterThan(0.6) // At least 60% confidence
      expect(predictions.velocityTrend).toHaveProperty('averageTaskDuration')
      expect(predictions.velocityTrend).toHaveProperty('estimationAccuracy')
      
      // Check that estimation accuracy reflects the 20-25% overrun pattern
      expect(predictions.velocityTrend.estimationAccuracy).toBeLessThan(0.8)
      expect(predictions.velocityTrend.estimationAccuracy).toBeGreaterThan(0.6)
    })

    it('should identify bottlenecks accurately in workflow', async () => {
      // Create tasks that simulate bottlenecks
      const bottleneckTasks = [
        { title: 'Quick Task 1', status: 'DONE', cycleTime: 1 },
        { title: 'Quick Task 2', status: 'DONE', cycleTime: 2 },
        { title: 'Blocked Task 1', status: 'BLOCKED', cycleTime: 15 },
        { title: 'Blocked Task 2', status: 'BLOCKED', cycleTime: 12 },
        { title: 'Review Bottleneck 1', status: 'IN_PROGRESS', cycleTime: 8, assignee: 'reviewer1' },
        { title: 'Review Bottleneck 2', status: 'IN_PROGRESS', cycleTime: 9, assignee: 'reviewer1' },
        { title: 'Review Bottleneck 3', status: 'IN_PROGRESS', cycleTime: 7, assignee: 'reviewer1' }
      ]

      for (const task of bottleneckTasks) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...task,
            listId: boardResponse.body.lists[task.status === 'DONE' ? 2 : task.status === 'BLOCKED' ? 3 : 1].id,
            projectId
          })
      }

      const bottleneckResponse = await request(app)
        .get(`/ai/insights/bottlenecks/${boardId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(bottleneckResponse.status).toBe(200)
      
      const analysis = bottleneckResponse.body
      expect(analysis).toHaveProperty('bottlenecks')
      expect(analysis).toHaveProperty('recommendations')
      expect(analysis).toHaveProperty('impactAnalysis')
      
      // Should identify the reviewer as a bottleneck
      const reviewerBottleneck = analysis.bottlenecks.find(b => 
        b.type === 'ASSIGNEE_OVERLOAD' && b.assignee === 'reviewer1'
      )
      expect(reviewerBottleneck).toBeDefined()
      expect(reviewerBottleneck.severity).toBeGreaterThan(0.7)
      
      // Should identify blocked tasks as workflow bottleneck
      const blockedBottleneck = analysis.bottlenecks.find(b => 
        b.type === 'STATUS_BOTTLENECK' && b.status === 'BLOCKED'
      )
      expect(blockedBottleneck).toBeDefined()
    })

    it('should provide intelligent resource allocation recommendations', async () => {
      // Create team members with different skills and workloads
      const teamMembers = [
        { name: 'Alice Developer', skills: ['React', 'TypeScript'], currentLoad: 0.9 },
        { name: 'Bob Backend', skills: ['Node.js', 'PostgreSQL'], currentLoad: 0.6 },
        { name: 'Carol Designer', skills: ['UI/UX', 'Figma'], currentLoad: 0.4 },
        { name: 'Dave QA', skills: ['Testing', 'Automation'], currentLoad: 0.8 }
      ]

      // Create tasks requiring different skills
      const skillBasedTasks = [
        { title: 'Frontend Component', requiredSkills: ['React', 'TypeScript'], priority: 'HIGH' },
        { title: 'API Integration', requiredSkills: ['Node.js'], priority: 'MEDIUM' },
        { title: 'UI Mockups', requiredSkills: ['UI/UX'], priority: 'HIGH' },
        { title: 'Test Automation', requiredSkills: ['Testing'], priority: 'LOW' }
      ]

      for (const task of skillBasedTasks) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...task,
            listId: boardResponse.body.lists[0].id,
            projectId,
            metadata: { requiredSkills: task.requiredSkills }
          })
      }

      const allocationResponse = await request(app)
        .get(`/ai/insights/resource-allocation/${orgId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(allocationResponse.status).toBe(200)
      
      const allocation = allocationResponse.body
      expect(allocation).toHaveProperty('recommendations')
      expect(allocation).toHaveProperty('utilization')
      expect(allocation).toHaveProperty('skillGaps')
      expect(allocation).toHaveProperty('workloadBalance')
      
      // Should recommend Carol for UI work (low utilization, right skills)
      const uiRecommendation = allocation.recommendations.find(r => 
        r.taskTitle === 'UI Mockups' && r.recommendedAssignee === 'Carol Designer'
      )
      expect(uiRecommendation).toBeDefined()
      expect(uiRecommendation.confidence).toBeGreaterThan(0.8)
      
      // Should flag Alice as overutilized
      const aliceUtilization = allocation.utilization.find(u => u.member === 'Alice Developer')
      expect(aliceUtilization.status).toBe('OVERUTILIZED')
    })

    it('should generate accurate risk assessments', async () => {
      // Create project with various risk factors
      const riskFactors = {
        overdueTasks: 3,
        blockedTasks: 2,
        highPriorityTasks: 5,
        teamVelocityTrend: -0.15, // 15% decline
        dependencyCount: 8,
        criticalPathLength: 12
      }

      // Create tasks that represent these risk factors
      const riskyTasks = [
        { title: 'Overdue Task 1', dueDate: new Date('2024-01-01'), status: 'IN_PROGRESS' },
        { title: 'Overdue Task 2', dueDate: new Date('2024-01-02'), status: 'TODO' },
        { title: 'Overdue Task 3', dueDate: new Date('2024-01-03'), status: 'IN_PROGRESS' },
        { title: 'Blocked Critical', status: 'BLOCKED', priority: 'HIGH' },
        { title: 'Blocked Secondary', status: 'BLOCKED', priority: 'MEDIUM' },
        { title: 'High Priority 1', priority: 'HIGH', status: 'TODO' },
        { title: 'High Priority 2', priority: 'HIGH', status: 'TODO' },
        { title: 'High Priority 3', priority: 'HIGH', status: 'IN_PROGRESS' }
      ]

      for (const task of riskyTasks) {
        await request(app)
          .post('/tasks')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...task,
            listId: boardResponse.body.lists[0].id,
            projectId
          })
      }

      const riskResponse = await request(app)
        .get(`/ai/insights/risk-assessment/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(riskResponse.status).toBe(200)
      
      const riskAssessment = riskResponse.body
      expect(riskAssessment).toHaveProperty('overallRiskScore')
      expect(riskAssessment).toHaveProperty('riskCategories')
      expect(riskAssessment).toHaveProperty('mitigationStrategies')
      expect(riskAssessment).toHaveProperty('criticalIssues')
      
      // Should identify high overall risk
      expect(riskAssessment.overallRiskScore).toBeGreaterThan(0.7)
      
      // Should identify schedule risk from overdue tasks
      const scheduleRisk = riskAssessment.riskCategories.find(r => r.category === 'SCHEDULE')
      expect(scheduleRisk).toBeDefined()
      expect(scheduleRisk.severity).toBeGreaterThan(0.6)
      
      // Should provide specific mitigation strategies
      expect(riskAssessment.mitigationStrategies).toContainEqual(
        expect.objectContaining({
          risk: 'OVERDUE_TASKS',
          strategy: expect.stringContaining('prioritize')
        })
      )
    })
  })

  describe('AI Response Time and Accuracy Under Load', () => {
    it('should maintain response times under concurrent requests', async () => {
      const concurrentRequests = 10
      const startTime = Date.now()
      
      const promises = Array.from({ length: concurrentRequests }, () =>
        request(app)
          .get(`/ai/insights/project-predictions/${projectId}`)
          .set('Authorization', `Bearer ${authToken}`)
      )
      
      const responses = await Promise.all(promises)
      const endTime = Date.now()
      const totalTime = endTime - startTime
      
      // All requests should succeed
      responses.forEach(response => {
        expect(response.status).toBe(200)
        expect(response.body).toHaveProperty('estimatedCompletion')
      })
      
      // Average response time should be reasonable
      const averageResponseTime = totalTime / concurrentRequests
      expect(averageResponseTime).toBeLessThan(2000) // 2 seconds per request
    })

    it('should maintain accuracy with large datasets', async () => {
      // Create a large number of tasks (100+)
      const largeBatch = Array.from({ length: 100 }, (_, i) => ({
        title: `Large Dataset Task ${i + 1}`,
        status: i < 60 ? 'DONE' : i < 80 ? 'IN_PROGRESS' : 'TODO',
        priority: i % 3 === 0 ? 'HIGH' : i % 3 === 1 ? 'MEDIUM' : 'LOW',
        estimatedHours: Math.floor(Math.random() * 16) + 1,
        actualHours: i < 60 ? Math.floor(Math.random() * 20) + 1 : null,
        createdAt: new Date(Date.now() - (100 - i) * 24 * 60 * 60 * 1000) // Spread over 100 days
      }))

      // Create tasks in batches to avoid overwhelming the system
      const batchSize = 20
      for (let i = 0; i < largeBatch.length; i += batchSize) {
        const batch = largeBatch.slice(i, i + batchSize)
        await Promise.all(
          batch.map(task =>
            request(app)
              .post('/tasks')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                ...task,
                listId: boardResponse.body.lists[0].id,
                projectId
              })
          )
        )
      }

      const startTime = Date.now()
      const predictionsResponse = await request(app)
        .get(`/ai/insights/project-predictions/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)
      const responseTime = Date.now() - startTime

      expect(predictionsResponse.status).toBe(200)
      expect(responseTime).toBeLessThan(5000) // Should complete within 5 seconds
      
      const predictions = predictionsResponse.body
      expect(predictions.confidenceLevel).toBeGreaterThan(0.7) // Higher confidence with more data
      expect(predictions.velocityTrend).toHaveProperty('dataPoints')
      expect(predictions.velocityTrend.dataPoints).toBeGreaterThan(50) // Should use significant portion of data
    })

    it('should gracefully handle AI service failures', async () => {
      // Mock AI service failure by temporarily disabling AI
      process.env.ENABLE_AI = '0'
      
      const response = await request(app)
        .get(`/ai/insights/project-predictions/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(501) // Not Implemented when AI disabled
      expect(response.body).toHaveProperty('error')
      expect(response.body.error.message).toContain('AI features are not enabled')
      
      // Re-enable AI
      process.env.ENABLE_AI = '1'
    })

    it('should provide fallback analytics when AI is unavailable', async () => {
      // Test basic analytics that don't require AI
      const basicAnalyticsResponse = await request(app)
        .get(`/boards/${boardId}/analytics`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(basicAnalyticsResponse.status).toBe(200)
      
      const analytics = basicAnalyticsResponse.body
      expect(analytics).toHaveProperty('taskCounts')
      expect(analytics).toHaveProperty('completionRate')
      expect(analytics).toHaveProperty('averageCycleTime')
      
      // These should work regardless of AI availability
      expect(analytics.taskCounts).toHaveProperty('total')
      expect(analytics.taskCounts).toHaveProperty('completed')
      expect(analytics.completionRate).toBeGreaterThanOrEqual(0)
      expect(analytics.completionRate).toBeLessThanOrEqual(1)
    })
  })

  describe('Document Intelligence Validation', () => {
    it('should accurately extract requirements from transcripts', async () => {
      const complexTranscript = `
        Product Requirements Meeting - Customer Portal
        Date: January 15, 2024
        Attendees: Sarah (PM), Mike (Dev), Lisa (UX), Tom (QA)
        
        Sarah: We need a customer portal with the following key features:
        1. Single sign-on integration with existing systems
        2. Real-time order tracking with push notifications
        3. Document upload capability for support tickets
        4. Multi-language support for international customers
        
        Mike: For the SSO integration, I recommend using SAML 2.0
        The order tracking will require WebSocket connections
        Document uploads should have virus scanning
        
        Lisa: The UI should be mobile-first responsive design
        We need accessibility compliance for WCAG 2.1 AA
        Color scheme should match the corporate branding
        
        Tom: We'll need automated testing for all user flows
        Performance testing for concurrent users
        Security testing for file uploads
        
        Sarah: Priority is HIGH for SSO and order tracking
        MEDIUM for document uploads and multi-language
        Timeline: 3 months for MVP, 6 months for full features
      `

      const transcriptResponse = await request(app)
        .post('/transcripts/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('transcript', Buffer.from(complexTranscript), 'product-requirements.txt')

      expect(transcriptResponse.status).toBe(201)
      const transcriptId = transcriptResponse.body.id

      const analysisResponse = await request(app)
        .post(`/ai/transcript-analyze`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ transcriptId })

      expect(analysisResponse.status).toBe(200)
      
      const analysis = analysisResponse.body
      expect(analysis).toHaveProperty('stakeholders')
      expect(analysis).toHaveProperty('requirements')
      expect(analysis).toHaveProperty('decisions')
      expect(analysis).toHaveProperty('timeline')
      expect(analysis).toHaveProperty('priorities')
      
      // Validate stakeholder extraction
      expect(analysis.stakeholders).toContainEqual(
        expect.objectContaining({
          name: 'Sarah',
          role: 'PM'
        })
      )
      
      // Validate requirement extraction
      const ssoRequirement = analysis.requirements.find(r => 
        r.description.toLowerCase().includes('single sign-on')
      )
      expect(ssoRequirement).toBeDefined()
      expect(ssoRequirement.priority).toBe('HIGH')
      
      // Validate technical decisions
      const samlDecision = analysis.decisions.find(d => 
        d.decision.includes('SAML 2.0')
      )
      expect(samlDecision).toBeDefined()
      expect(samlDecision.decisionMaker).toBe('Mike')
      
      // Validate timeline extraction
      expect(analysis.timeline).toContainEqual(
        expect.objectContaining({
          milestone: 'MVP',
          duration: '3 months'
        })
      )
    })

    it('should generate contextually appropriate documents', async () => {
      const rpaTranscript = `
        RPA Implementation Planning
        Process: Accounts Payable Invoice Processing
        Current State: Manual entry of 500 invoices daily
        Pain Points: Data entry errors, processing delays
        Proposed Solution: UiPath automation with OCR
        Expected Benefits: 80% time reduction, 95% accuracy
        Implementation Timeline: 8 weeks
      `

      const transcriptResponse = await request(app)
        .post('/transcripts/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('transcript', Buffer.from(rpaTranscript), 'rpa-planning.txt')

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
      
      const document = documentResponse.body
      expect(document.type).toBe('PDD')
      expect(document.content.sections).toContainEqual(
        expect.objectContaining({
          title: expect.stringMatching(/process|current state|future state/i)
        })
      )
      
      // PDD should contain process-specific sections
      const processSection = document.content.sections.find(s => 
        s.title.toLowerCase().includes('process')
      )
      expect(processSection).toBeDefined()
      expect(processSection.content).toContain('Accounts Payable')
      
      // Should include ROI analysis for RPA
      const roiSection = document.content.sections.find(s => 
        s.title.toLowerCase().includes('benefit') || s.title.toLowerCase().includes('roi')
      )
      expect(roiSection).toBeDefined()
      expect(roiSection.content).toContain('80%')
    })
  })
})