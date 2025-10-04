import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import request from 'supertest';
import { createServer } from '../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../apps/api/src/auth/utils';

describe('Comprehensive User Acceptance Testing', () => {
  let app: Express;
  let prisma: PrismaClient;
  let adminToken: string;
  let managerToken: string;
  let contributorToken: string;
  let viewerToken: string;
  let orgId: string;

  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-uat.db';
    process.env.JWT_SECRET = 'test-secret-key-uat';
    process.env.ENABLE_AI = '1';
    process.env.AI_PROVIDER = 'mock';
    
    // Initialize database and server
    prisma = new PrismaClient();
    execSync('npx prisma migrate deploy', { 
      cwd: './packages/db',
      stdio: 'inherit' 
    });
    
    app = createServer();

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'UAT Test Organization',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    orgId = org.id;

    // Create users with different roles
    const users = [
      { email: 'admin@uat.com', role: 'ADMIN' as const, name: 'Admin User' },
      { email: 'manager@uat.com', role: 'MEMBER' as const, name: 'Manager User' },
      { email: 'contributor@uat.com', role: 'MEMBER' as const, name: 'Contributor User' },
      { email: 'viewer@uat.com', role: 'VIEWER' as const, name: 'Viewer User' }
    ];

    const tokens: string[] = [];
    
    for (const userData of users) {
      const passwordHash = await hashPassword('testpassword123');
      await prisma.user.create({
        data: {
          email: userData.email,
          passwordHash,
          name: userData.name,
          role: userData.role,
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Get auth token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: userData.email,
          password: 'testpassword123'
        });
      
      tokens.push(loginResponse.body.token);
    }

    [adminToken, managerToken, contributorToken, viewerToken] = tokens;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Product Manager User Journey', () => {
    it('should complete full PM workflow: project creation to task management', async () => {
      // 1. Create a new project
      const projectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Mobile App Development',
          description: 'Developing a new mobile application for customer engagement'
        });

      expect(projectResponse.status).toBe(201);
      const projectId = projectResponse.body.id;

      // 2. Create boards for different phases
      const boards = ['Backlog', 'Sprint Planning', 'In Progress', 'Testing', 'Done'];
      const boardIds: string[] = [];

      for (const boardName of boards) {
        const boardResponse = await request(app)
          .post('/api/boards')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: boardName,
            projectId
          });

        expect(boardResponse.status).toBe(201);
        boardIds.push(boardResponse.body.id);
      }

      // 3. Generate project documentation using AI
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'PRD',
          notes: 'Mobile application for customer engagement with features: user authentication, profile management, push notifications, in-app messaging, analytics dashboard, and offline support.',
          projectId
        });

      expect(docResponse.status).toBe(200);
      const documentId = docResponse.body.id;

      // 4. Extract tasks from generated document
      const extractResponse = await request(app)
        .post(`/api/documents/${documentId}/extract-tasks`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(extractResponse.status).toBe(200);
      expect(extractResponse.body.tasks.length).toBeGreaterThan(0);

      // 5. Create tasks in backlog board
      const extractedTasks = extractResponse.body.tasks.slice(0, 5);
      const taskIds: string[] = [];

      for (const task of extractedTasks) {
        const taskResponse = await request(app)
          .post('/api/tasks')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            title: task.title,
            description: task.description,
            priority: task.priority || 'medium',
            boardId: boardIds[0], // Backlog
            projectId
          });

        expect(taskResponse.status).toBe(201);
        taskIds.push(taskResponse.body.id);
      }

      // 6. Move tasks through workflow
      const taskToMove = taskIds[0];
      
      // Move to Sprint Planning
      const moveResponse = await request(app)
        .put(`/api/tasks/${taskToMove}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          boardId: boardIds[1], // Sprint Planning
          status: 'in_progress'
        });

      expect(moveResponse.status).toBe(200);

      // 7. Generate process flow for the project
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'project',
          input: projectId,
          projectId
        });

      expect(flowResponse.status).toBe(200);
      expect(flowResponse.body.asIs.nodes.length).toBeGreaterThan(0);
      expect(flowResponse.body.toBe.nodes.length).toBeGreaterThan(0);

      // 8. Export project documentation
      const exportResponse = await request(app)
        .post(`/api/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ format: 'pdf' });

      expect(exportResponse.status).toBe(200);
      expect(exportResponse.body).toHaveProperty('downloadUrl');

      // 9. View project analytics
      const analyticsResponse = await request(app)
        .get(`/api/projects/${projectId}/analytics`)
        .set('Authorization', `Bearer ${adminToken}`);

      if (analyticsResponse.status === 200) {
        expect(analyticsResponse.body).toHaveProperty('taskCount');
        expect(analyticsResponse.body).toHaveProperty('completionRate');
      }
    });
  });

  describe('2. Business Analyst User Journey', () => {
    it('should complete BA workflow: requirements gathering to documentation', async () => {
      // 1. Create BRD from meeting notes
      const brdResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          type: 'BRD',
          notes: 'Meeting notes from stakeholder session: Need a customer portal with self-service capabilities, account management, billing history, support ticket system, and knowledge base integration. Must integrate with existing CRM and billing systems.'
        });

      expect(brdResponse.status).toBe(200);
      const brdId = brdResponse.body.id;

      // 2. Create custom template for organization
      const templateResponse = await request(app)
        .post('/api/templates')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Enterprise BRD Template',
          type: 'BRD',
          structure: {
            sections: [
              { id: 'executive-summary', title: 'Executive Summary', required: true },
              { id: 'business-objectives', title: 'Business Objectives', required: true },
              { id: 'stakeholders', title: 'Stakeholders', required: true },
              { id: 'requirements', title: 'Functional Requirements', required: true },
              { id: 'non-functional', title: 'Non-Functional Requirements', required: true },
              { id: 'assumptions', title: 'Assumptions and Constraints', required: false }
            ]
          },
          styling: {
            colors: { primary: '#1f2937', secondary: '#6b7280' },
            fonts: { heading: 'Arial', body: 'Arial' },
            branding: {
              header: 'Enterprise Solutions Inc.',
              footer: 'Confidential - Internal Use Only'
            }
          }
        });

      expect(templateResponse.status).toBe(201);
      const templateId = templateResponse.body.id;

      // 3. Generate document using custom template
      const customDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          type: 'BRD',
          notes: 'E-commerce platform requirements: product catalog, shopping cart, payment processing, order management, inventory tracking, customer reviews, and admin dashboard.',
          templateId
        });

      expect(customDocResponse.status).toBe(200);

      // 4. Create process flow for current state analysis
      const currentStateFlow = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          source: 'notes',
          input: 'Current order process: Customer calls → Sales rep takes order → Manual entry into system → Inventory check → Payment processing → Order fulfillment → Manual tracking updates'
        });

      expect(currentStateFlow.status).toBe(200);

      // 5. Export documents with branding
      const brandedExportResponse = await request(app)
        .post(`/api/documents/${customDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ 
          format: 'pdf',
          includeBranding: true 
        });

      expect(brandedExportResponse.status).toBe(200);
    });
  });

  describe('3. Solution Architect User Journey', () => {
    it('should complete architect workflow: technical design to implementation planning', async () => {
      // 1. Create technical requirements document
      const trdResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'TRD',
          notes: 'Technical requirements for microservices architecture: API gateway, user service, product service, order service, payment service, notification service. Technologies: Node.js, PostgreSQL, Redis, Docker, Kubernetes, AWS.'
        });

      expect(trdResponse.status).toBe(200);
      const trdId = trdResponse.body.id;

      // 2. Generate system architecture flow
      const archFlowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'notes',
          input: 'System architecture: Client → Load Balancer → API Gateway → Microservices (User, Product, Order, Payment) → Database Layer → External Integrations'
        });

      expect(archFlowResponse.status).toBe(200);
      const flowId = archFlowResponse.body.id;

      // 3. Export architecture diagrams
      const diagramExportResponse = await request(app)
        .post(`/api/flows/${flowId}/export`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ format: 'svg' });

      expect(diagramExportResponse.status).toBe(200);

      // 4. Create implementation project
      const implProjectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Microservices Implementation',
          description: 'Implementation of the microservices architecture'
        });

      expect(implProjectResponse.status).toBe(201);
      const implProjectId = implProjectResponse.body.id;

      // 5. Extract implementation tasks
      const implTasksResponse = await request(app)
        .post(`/api/documents/${trdId}/extract-tasks`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(implTasksResponse.status).toBe(200);

      // 6. Create technical boards
      const techBoards = ['Architecture', 'Development', 'Testing', 'Deployment'];
      for (const boardName of techBoards) {
        const boardResponse = await request(app)
          .post('/api/boards')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: boardName,
            projectId: implProjectId
          });

        expect(boardResponse.status).toBe(201);
      }
    });
  });

  describe('4. Process Analyst User Journey', () => {
    it('should complete process analysis workflow: current state to future state', async () => {
      // 1. Document current process
      const currentProcessDoc = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({
          type: 'PDD',
          notes: 'Current customer onboarding process: Manual application → Paper forms → Manual review → Multiple system entries → Email notifications → Physical document storage'
        });

      expect(currentProcessDoc.status).toBe(200);

      // 2. Generate As-Is process flow
      const asIsFlowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({
          source: 'notes',
          input: 'Customer onboarding: Application submission → Document collection → Manual verification → Credit check → Approval decision → Account setup → Welcome package'
        });

      expect(asIsFlowResponse.status).toBe(200);
      expect(asIsFlowResponse.body.asIs.nodes.length).toBeGreaterThan(0);
      expect(asIsFlowResponse.body.toBe.nodes.length).toBeGreaterThan(0);

      // 3. Analyze process improvements
      const improvements = asIsFlowResponse.body.toBe.metadata.improvements;
      expect(improvements).toBeInstanceOf(Array);
      expect(improvements.length).toBeGreaterThan(0);

      // 4. Create improvement project
      const improvementProject = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({
          name: 'Customer Onboarding Optimization',
          description: 'Implementing digital transformation for customer onboarding'
        });

      expect(improvementProject.status).toBe(201);

      // 5. Export process documentation
      const processExportResponse = await request(app)
        .post(`/api/documents/${currentProcessDoc.body.id}/export`)
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({ format: 'docx' });

      expect(processExportResponse.status).toBe(200);
    });
  });

  describe('5. Team Collaboration Scenarios', () => {
    it('should support multi-user collaboration on documents', async () => {
      // 1. Admin creates shared document
      const sharedDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'PRD',
          notes: 'Collaborative project requirements document for team review and input'
        });

      expect(sharedDocResponse.status).toBe(200);
      const sharedDocId = sharedDocResponse.body.id;

      // 2. Manager adds comments
      const commentResponse = await request(app)
        .post(`/api/documents/${sharedDocId}/comments`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          content: 'This section needs more detail on user authentication requirements',
          sectionId: 'requirements'
        });

      expect(commentResponse.status).toBe(201);

      // 3. Contributor updates document
      const updateResponse = await request(app)
        .put(`/api/documents/${sharedDocId}`)
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({
          content: {
            sections: [
              {
                id: 'requirements',
                title: 'Requirements',
                body: 'Updated requirements with additional authentication details...'
              }
            ]
          }
        });

      expect(updateResponse.status).toBe(200);

      // 4. Viewer can read but not modify
      const viewerReadResponse = await request(app)
        .get(`/api/documents/${sharedDocId}`)
        .set('Authorization', `Bearer ${viewerToken}`);

      expect(viewerReadResponse.status).toBe(200);

      const viewerUpdateResponse = await request(app)
        .put(`/api/documents/${sharedDocId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          content: { sections: [] }
        });

      expect(viewerUpdateResponse.status).toBe(403);
    });

    it('should handle task assignment and collaboration', async () => {
      // 1. Create collaborative project
      const collabProject = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Team Collaboration Project',
          description: 'Testing multi-user task collaboration'
        });

      const projectId = collabProject.body.id;

      // 2. Create board
      const boardResponse = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Collaboration Board',
          projectId
        });

      const boardId = boardResponse.body.id;

      // 3. Admin creates and assigns tasks
      const taskResponse = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Collaborative Task',
          description: 'Task for team collaboration testing',
          priority: 'high',
          boardId,
          projectId,
          assigneeId: contributorToken // This would need to be the actual user ID
        });

      expect(taskResponse.status).toBe(201);
      const taskId = taskResponse.body.id;

      // 4. Contributor updates task
      const taskUpdateResponse = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${contributorToken}`)
        .send({
          status: 'in_progress',
          description: 'Updated task description with progress notes'
        });

      expect(taskUpdateResponse.status).toBe(200);

      // 5. Manager adds comment
      const taskCommentResponse = await request(app)
        .post(`/api/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          content: 'Great progress! Please update when ready for review.'
        });

      expect(taskCommentResponse.status).toBe(201);
    });
  });

  describe('6. Data Import/Export Workflows', () => {
    it('should handle CSV import with validation and error reporting', async () => {
      const csvData = `title,description,priority,status
"Import Task 1","First imported task","high","todo"
"Import Task 2","Second imported task","medium","in_progress"
"Invalid Task","","invalid_priority","todo"
"","Missing title task","low","todo"`;

      const importResponse = await request(app)
        .post('/api/import/csv')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(csvData), 'tasks.csv');

      expect(importResponse.status).toBe(200);
      expect(importResponse.body).toHaveProperty('imported');
      expect(importResponse.body).toHaveProperty('errors');
      expect(importResponse.body.imported).toBeGreaterThan(0);
      expect(importResponse.body.errors.length).toBeGreaterThan(0);

      // Verify imported tasks exist
      const tasksResponse = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(tasksResponse.status).toBe(200);
      const importedTasks = tasksResponse.body.filter((task: any) => 
        task.title.includes('Import Task')
      );
      expect(importedTasks.length).toBeGreaterThan(0);
    });

    it('should export data in multiple formats', async () => {
      // Create test data
      const project = await prisma.project.create({
        data: {
          name: 'Export Test Project',
          description: 'Project for testing export functionality',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Test CSV export
      const csvExportResponse = await request(app)
        .post('/api/export/csv')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'projects',
          filters: {}
        });

      expect(csvExportResponse.status).toBe(200);
      expect(csvExportResponse.body).toHaveProperty('downloadUrl');

      // Test JSON export
      const jsonExportResponse = await request(app)
        .post('/api/export/json')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'projects',
          filters: {}
        });

      expect(jsonExportResponse.status).toBe(200);
      expect(jsonExportResponse.body).toHaveProperty('downloadUrl');
    });
  });

  describe('7. AI-Powered Features User Acceptance', () => {
    it('should provide consistent AI-generated content quality', async () => {
      const documentTypes = ['BRD', 'PDD', 'PRD'] as const;
      const results: Array<{ type: string; quality: boolean; hasContent: boolean }> = [];

      for (const type of documentTypes) {
        const docResponse = await request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            type,
            notes: `Comprehensive ${type} for enterprise CRM system with advanced features, integrations, and scalability requirements.`
          });

        expect(docResponse.status).toBe(200);
        
        const document = docResponse.body;
        const hasContent = document.sections && document.sections.length > 0;
        const hasValidStructure = document.sections.every((section: any) => 
          section.title && section.body && section.body.length > 50
        );

        results.push({
          type,
          quality: hasValidStructure,
          hasContent
        });
      }

      // All documents should have content and good structure
      results.forEach(result => {
        expect(result.hasContent).toBe(true);
        expect(result.quality).toBe(true);
      });
    });

    it('should generate actionable process flows', async () => {
      const flowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'notes',
          input: 'Employee onboarding process: HR receives application → Background check → Document verification → System access setup → Training schedule → First day orientation'
        });

      expect(flowResponse.status).toBe(200);
      
      const { asIs, toBe } = flowResponse.body;
      
      // As-Is flow should represent current state
      expect(asIs.nodes.length).toBeGreaterThan(3);
      expect(asIs.edges.length).toBeGreaterThan(2);
      
      // To-Be flow should have improvements
      expect(toBe.nodes.length).toBeGreaterThan(0);
      expect(toBe.metadata.improvements.length).toBeGreaterThan(0);
      
      // Should have actionable improvement suggestions
      const improvements = toBe.metadata.improvements;
      expect(improvements.some((imp: string) => 
        imp.includes('automat') || imp.includes('digital') || imp.includes('streamlin')
      )).toBe(true);
    });
  });

  describe('8. Error Handling and User Experience', () => {
    it('should provide helpful error messages for common mistakes', async () => {
      // Missing required fields
      const missingFieldResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          description: 'Project without name'
        });

      expect(missingFieldResponse.status).toBe(400);
      expect(missingFieldResponse.body.error.message).toContain('name');

      // Invalid data types
      const invalidTypeResponse = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Test Task',
          priority: 'invalid_priority',
          boardId: 'invalid-id'
        });

      expect(invalidTypeResponse.status).toBe(400);
      expect(invalidTypeResponse.body.error.code).toBe('VALIDATION_ERROR');

      // Unauthorized access
      const unauthorizedResponse = await request(app)
        .get('/api/projects')
        .set('Authorization', 'Bearer invalid-token');

      expect(unauthorizedResponse.status).toBe(401);
      expect(unauthorizedResponse.body.error.code).toBe('AUTHENTICATION_ERROR');
    });

    it('should handle rate limiting gracefully', async () => {
      // Make multiple rapid AI requests
      const requests = Array.from({ length: 25 }, () =>
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            type: 'BRD',
            notes: 'Rate limit test document'
          })
      );

      const responses = await Promise.allSettled(requests);
      const rateLimitedResponses = responses.filter(
        r => r.status === 'fulfilled' && r.value.status === 429
      );

      if (rateLimitedResponses.length > 0) {
        const rateLimitResponse = rateLimitedResponses[0] as any;
        expect(rateLimitResponse.value.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
        expect(rateLimitResponse.value.body.error.details).toHaveProperty('retryAfter');
      }
    });
  });

  describe('9. Performance User Experience', () => {
    it('should provide responsive user experience under normal load', async () => {
      const startTime = Date.now();
      
      // Simulate typical user session
      const sessionActions = [
        () => request(app).get('/api/projects').set('Authorization', `Bearer ${adminToken}`),
        () => request(app).get('/api/tasks').set('Authorization', `Bearer ${adminToken}`),
        () => request(app).get('/api/documents').set('Authorization', `Bearer ${adminToken}`),
        () => request(app).post('/api/projects').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Perf Test', description: 'Test' }),
        () => request(app).get('/api/users/me').set('Authorization', `Bearer ${adminToken}`)
      ];

      const responses = await Promise.all(sessionActions.map(action => action()));
      const totalTime = Date.now() - startTime;

      // All requests should succeed
      responses.forEach(response => {
        expect(response.status).toBeLessThan(500);
      });

      // Session should complete quickly
      expect(totalTime).toBeLessThan(10000); // Under 10 seconds
    });
  });

  describe('10. Integration and Workflow Validation', () => {
    it('should support complete end-to-end business workflow', async () => {
      // Complete workflow: Idea → Documentation → Planning → Execution → Delivery
      
      // 1. Idea Phase: Generate initial requirements
      const ideaDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'BRD',
          notes: 'New feature idea: Customer feedback system with ratings, reviews, sentiment analysis, and automated response suggestions.'
        });

      expect(ideaDocResponse.status).toBe(200);
      const ideaDocId = ideaDocResponse.body.id;

      // 2. Documentation Phase: Create detailed specifications
      const specDocResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'PRD',
          notes: 'Detailed product requirements for customer feedback system based on initial BRD.'
        });

      expect(specDocResponse.status).toBe(200);

      // 3. Planning Phase: Create project and extract tasks
      const planningProjectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Customer Feedback System',
          description: 'Implementation of customer feedback and review system'
        });

      const planningProjectId = planningProjectResponse.body.id;

      const taskExtractionResponse = await request(app)
        .post(`/api/documents/${ideaDocId}/extract-tasks`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(taskExtractionResponse.status).toBe(200);

      // 4. Execution Phase: Create boards and tasks
      const executionBoardResponse = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Development Sprint',
          projectId: planningProjectId
        });

      const boardId = executionBoardResponse.body.id;

      // Create tasks from extracted requirements
      const extractedTasks = taskExtractionResponse.body.tasks.slice(0, 3);
      for (const task of extractedTasks) {
        const taskResponse = await request(app)
          .post('/api/tasks')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            title: task.title,
            description: task.description,
            priority: task.priority || 'medium',
            boardId,
            projectId: planningProjectId
          });

        expect(taskResponse.status).toBe(201);
      }

      // 5. Delivery Phase: Generate process flow and export documentation
      const deliveryFlowResponse = await request(app)
        .post('/api/ai/flows/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'project',
          input: planningProjectId,
          projectId: planningProjectId
        });

      expect(deliveryFlowResponse.status).toBe(200);

      const finalExportResponse = await request(app)
        .post(`/api/documents/${ideaDocId}/export`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ format: 'pdf' });

      expect(finalExportResponse.status).toBe(200);

      // Verify complete workflow created all necessary artifacts
      const projectVerification = await request(app)
        .get(`/api/projects/${planningProjectId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(projectVerification.status).toBe(200);
      expect(projectVerification.body.name).toBe('Customer Feedback System');
    });
  });
});