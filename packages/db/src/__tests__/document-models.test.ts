import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '../generated';

// Use in-memory SQLite for testing
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file::memory:?cache=shared'
    }
  }
});

describe('Document Data Models', () => {
  let orgId: string;
  let userId: string;
  let projectId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization'
      }
    });
    orgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        name: 'Test User',
        role: 'ADMIN',
        orgId
      }
    });
    userId = user.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Project',
        description: 'Test project for document testing',
        orgId
      }
    });
    projectId = project.id;
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.processMetrics.deleteMany();
    await prisma.meetingTranscript.deleteMany();
    await prisma.documentVersion.deleteMany();
    await prisma.document.deleteMany();
    await prisma.documentTemplate.deleteMany();
    await prisma.customValue.deleteMany();
    await prisma.customField.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.comment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.list.deleteMany();
    await prisma.board.deleteMany();
    await prisma.project.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.apiToken.deleteMany();
    await prisma.savedView.deleteMany();
    await prisma.user.deleteMany();
    await prisma.organization.deleteMany();
  });

  describe('Document Model', () => {
    it('should create a document with required fields', async () => {
      const documentData = {
        title: 'Test PDD Document',
        type: 'PDD',
        content: JSON.stringify({
          sections: [
            {
              id: '1',
              title: 'Overview',
              content: 'This is a test document',
              order: 1,
              type: 'text'
            }
          ],
          metadata: {
            stakeholders: ['John Doe', 'Jane Smith'],
            requirements: ['REQ-001: System must be secure'],
            decisions: ['DEC-001: Use SQLite for development']
          }
        }),
        status: 'DRAFT',
        authorId: userId,
        orgId,
        version: 1
      };

      const document = await prisma.document.create({
        data: documentData
      });

      expect(document).toBeDefined();
      expect(document.id).toBeDefined();
      expect(document.title).toBe('Test PDD Document');
      expect(document.type).toBe('PDD');
      expect(document.status).toBe('DRAFT');
      expect(document.version).toBe(1);
      expect(document.authorId).toBe(userId);
      expect(document.orgId).toBe(orgId);
      expect(document.createdAt).toBeDefined();
      expect(document.updatedAt).toBeDefined();
    });

    it('should create a document with project association', async () => {
      const document = await prisma.document.create({
        data: {
          title: 'Project BRD',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'DRAFT',
          projectId,
          authorId: userId,
          orgId
        }
      });

      const documentWithProject = await prisma.document.findUnique({
        where: { id: document.id },
        include: { project: true }
      });

      expect(documentWithProject?.project).toBeDefined();
      expect(documentWithProject?.project?.id).toBe(projectId);
    });

    it('should support all document types', async () => {
      const documentTypes = ['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'];
      
      for (const type of documentTypes) {
        const document = await prisma.document.create({
          data: {
            title: `Test ${type} Document`,
            type,
            content: JSON.stringify({ sections: [], metadata: {} }),
            status: 'DRAFT',
            authorId: userId,
            orgId
          }
        });

        expect(document.type).toBe(type);
      }
    });

    it('should support all document statuses', async () => {
      const statuses = ['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'];
      
      for (const status of statuses) {
        const document = await prisma.document.create({
          data: {
            title: `Test Document - ${status}`,
            type: 'PDD',
            content: JSON.stringify({ sections: [], metadata: {} }),
            status,
            authorId: userId,
            orgId
          }
        });

        expect(document.status).toBe(status);
      }
    });
  });

  describe('DocumentTemplate Model', () => {
    it('should create a document template', async () => {
      const templateData = {
        name: 'Standard PDD Template',
        type: 'PDD',
        structure: JSON.stringify({
          sections: [
            {
              id: '1',
              title: 'Executive Summary',
              description: 'High-level overview of the process',
              required: true,
              order: 1,
              type: 'text',
              placeholder: 'Provide a brief executive summary...'
            },
            {
              id: '2',
              title: 'Process Flow',
              description: 'Detailed process flow diagram',
              required: true,
              order: 2,
              type: 'chart'
            }
          ],
          metadata: {
            documentType: 'PDD',
            version: '1.0',
            author: 'AutoBotZ PM'
          }
        }),
        styling: JSON.stringify({
          primaryColor: '#FF8C42',
          secondaryColor: '#1B365D',
          fontFamily: 'Arial, sans-serif',
          headerStyle: 'bold',
          logoUrl: '/assets/logo.png'
        }),
        orgId,
        isDefault: true,
        createdBy: userId
      };

      const template = await prisma.documentTemplate.create({
        data: templateData
      });

      expect(template).toBeDefined();
      expect(template.id).toBeDefined();
      expect(template.name).toBe('Standard PDD Template');
      expect(template.type).toBe('PDD');
      expect(template.isDefault).toBe(true);
      expect(template.createdBy).toBe(userId);
      expect(template.orgId).toBe(orgId);
    });

    it('should create template with organization scoping', async () => {
      const template = await prisma.documentTemplate.create({
        data: {
          name: 'Org-Specific Template',
          type: 'BRD',
          structure: JSON.stringify({ sections: [], metadata: {} }),
          styling: JSON.stringify({ primaryColor: '#4A90E2' }),
          orgId,
          createdBy: userId
        }
      });

      const templateWithOrg = await prisma.documentTemplate.findUnique({
        where: { id: template.id },
        include: { organization: true }
      });

      expect(templateWithOrg?.organization).toBeDefined();
      expect(templateWithOrg?.organization.id).toBe(orgId);
    });
  });

  describe('DocumentVersion Model', () => {
    it('should create document versions with unique constraint', async () => {
      // Create a document first
      const document = await prisma.document.create({
        data: {
          title: 'Versioned Document',
          type: 'PRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'DRAFT',
          authorId: userId,
          orgId
        }
      });

      // Create version 1
      const version1 = await prisma.documentVersion.create({
        data: {
          documentId: document.id,
          version: 1,
          content: JSON.stringify({ sections: [{ id: '1', title: 'V1 Content' }] }),
          changes: 'Initial version',
          createdBy: userId
        }
      });

      // Create version 2
      const version2 = await prisma.documentVersion.create({
        data: {
          documentId: document.id,
          version: 2,
          content: JSON.stringify({ sections: [{ id: '1', title: 'V2 Content' }] }),
          changes: 'Updated content',
          createdBy: userId
        }
      });

      expect(version1.version).toBe(1);
      expect(version2.version).toBe(2);
      expect(version1.documentId).toBe(document.id);
      expect(version2.documentId).toBe(document.id);

      // Test unique constraint - should fail if we try to create duplicate version
      await expect(
        prisma.documentVersion.create({
          data: {
            documentId: document.id,
            version: 1, // Duplicate version
            content: JSON.stringify({ sections: [] }),
            createdBy: userId
          }
        })
      ).rejects.toThrow();
    });
  });

  describe('MeetingTranscript Model', () => {
    it('should create a meeting transcript', async () => {
      const transcriptData = {
        filename: 'stakeholder-meeting-2024-01-15.txt',
        content: `
          John: We need to automate the invoice processing workflow.
          Jane: What are the current pain points?
          John: Manual data entry takes 2 hours per invoice.
          Jane: We should implement RPA for this process.
        `,
        extractedData: JSON.stringify({
          stakeholders: [
            { name: 'John Doe', role: 'Business Analyst', organization: 'Finance Dept' },
            { name: 'Jane Smith', role: 'Process Manager', organization: 'Operations' }
          ],
          requirements: [
            {
              id: 'REQ-001',
              description: 'Automate invoice processing workflow',
              priority: 'HIGH',
              category: 'Process Automation',
              source: 'John Doe'
            }
          ],
          decisions: [
            {
              id: 'DEC-001',
              description: 'Implement RPA solution for invoice processing',
              rationale: 'Reduce manual effort from 2 hours to 15 minutes per invoice',
              decisionMaker: 'Jane Smith',
              timestamp: '2024-01-15T10:30:00Z'
            }
          ],
          actionItems: [
            {
              id: 'ACT-001',
              description: 'Create PDD for invoice processing automation',
              assignee: 'John Doe',
              dueDate: '2024-01-30',
              priority: 'HIGH'
            }
          ],
          risks: [
            {
              id: 'RISK-001',
              description: 'Legacy system integration challenges',
              impact: 'MEDIUM',
              probability: 'HIGH',
              mitigation: 'Conduct technical feasibility study'
            }
          ]
        }),
        uploadedBy: userId,
        orgId
      };

      const transcript = await prisma.meetingTranscript.create({
        data: transcriptData
      });

      expect(transcript).toBeDefined();
      expect(transcript.id).toBeDefined();
      expect(transcript.filename).toBe('stakeholder-meeting-2024-01-15.txt');
      expect(transcript.content).toContain('automate the invoice processing');
      expect(transcript.uploadedBy).toBe(userId);
      expect(transcript.orgId).toBe(orgId);

      // Verify extracted data structure
      const extractedData = JSON.parse(transcript.extractedData);
      expect(extractedData.stakeholders).toHaveLength(2);
      expect(extractedData.requirements).toHaveLength(1);
      expect(extractedData.decisions).toHaveLength(1);
      expect(extractedData.actionItems).toHaveLength(1);
      expect(extractedData.risks).toHaveLength(1);
    });

    it('should link transcript to document', async () => {
      // Create document first
      const document = await prisma.document.create({
        data: {
          title: 'Invoice Processing PDD',
          type: 'PDD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'DRAFT',
          authorId: userId,
          orgId
        }
      });

      // Create transcript linked to document
      const transcript = await prisma.meetingTranscript.create({
        data: {
          filename: 'meeting-transcript.txt',
          content: 'Meeting content...',
          extractedData: JSON.stringify({ stakeholders: [], requirements: [] }),
          documentId: document.id,
          uploadedBy: userId,
          orgId
        }
      });

      const transcriptWithDocument = await prisma.meetingTranscript.findUnique({
        where: { id: transcript.id },
        include: { document: true }
      });

      expect(transcriptWithDocument?.document).toBeDefined();
      expect(transcriptWithDocument?.document?.id).toBe(document.id);
    });
  });

  describe('ProcessMetrics Model', () => {
    it('should create process metrics for board', async () => {
      // Create board first
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          type: 'KANBAN',
          projectId
        }
      });

      const metricsData = {
        boardId: board.id,
        metric: 'cycle_time',
        value: 5.5,
        period: 'weekly',
        date: new Date('2024-01-15')
      };

      const metrics = await prisma.processMetrics.create({
        data: metricsData
      });

      expect(metrics).toBeDefined();
      expect(metrics.boardId).toBe(board.id);
      expect(metrics.metric).toBe('cycle_time');
      expect(metrics.value).toBe(5.5);
      expect(metrics.period).toBe('weekly');
    });

    it('should create process metrics for specific task', async () => {
      // Create board and list first
      const board = await prisma.board.create({
        data: {
          name: 'Test Board',
          type: 'KANBAN',
          projectId
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'In Progress',
          position: 1,
          boardId: board.id
        }
      });

      const task = await prisma.task.create({
        data: {
          title: 'Test Task',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          listId: list.id,
          position: 1
        }
      });

      const metrics = await prisma.processMetrics.create({
        data: {
          boardId: board.id,
          taskId: task.id,
          metric: 'lead_time',
          value: 3.2,
          period: 'daily',
          date: new Date('2024-01-15')
        }
      });

      expect(metrics.taskId).toBe(task.id);
      expect(metrics.metric).toBe('lead_time');
      expect(metrics.value).toBe(3.2);
    });

    it('should support different metric types', async () => {
      const board = await prisma.board.create({
        data: {
          name: 'Metrics Board',
          type: 'PROCESS_FLOW',
          projectId
        }
      });

      const metricTypes = ['cycle_time', 'lead_time', 'throughput', 'bottleneck_score'];
      
      for (const metricType of metricTypes) {
        const metrics = await prisma.processMetrics.create({
          data: {
            boardId: board.id,
            metric: metricType,
            value: Math.random() * 10,
            period: 'daily',
            date: new Date()
          }
        });

        expect(metrics.metric).toBe(metricType);
      }
    });
  });

  describe('Document-Task Relationships', () => {
    it('should link documents to tasks', async () => {
      // Create board and list
      const board = await prisma.board.create({
        data: {
          name: 'Document Board',
          type: 'KANBAN',
          projectId
        }
      });

      const list = await prisma.list.create({
        data: {
          name: 'To Do',
          position: 1,
          boardId: board.id
        }
      });

      // Create document
      const document = await prisma.document.create({
        data: {
          title: 'Requirements Document',
          type: 'BRD',
          content: JSON.stringify({ sections: [], metadata: {} }),
          status: 'APPROVED',
          authorId: userId,
          orgId
        }
      });

      // Create tasks
      const task1 = await prisma.task.create({
        data: {
          title: 'Implement Feature A',
          status: 'TODO',
          priority: 'HIGH',
          listId: list.id,
          position: 1
        }
      });

      const task2 = await prisma.task.create({
        data: {
          title: 'Implement Feature B',
          status: 'TODO',
          priority: 'MEDIUM',
          listId: list.id,
          position: 2
        }
      });

      // Link document to tasks
      await prisma.document.update({
        where: { id: document.id },
        data: {
          tasks: {
            connect: [{ id: task1.id }, { id: task2.id }]
          }
        }
      });

      // Verify relationships
      const documentWithTasks = await prisma.document.findUnique({
        where: { id: document.id },
        include: { tasks: true }
      });

      expect(documentWithTasks?.tasks).toHaveLength(2);
      expect(documentWithTasks?.tasks.map(t => t.id)).toContain(task1.id);
      expect(documentWithTasks?.tasks.map(t => t.id)).toContain(task2.id);
    });
  });

  describe('Organization Data Scoping', () => {
    it('should scope documents by organization', async () => {
      // Create second organization
      const org2 = await prisma.organization.create({
        data: { name: 'Second Organization' }
      });

      const user2 = await prisma.user.create({
        data: {
          email: 'user2@example.com',
          passwordHash: 'hashedpassword',
          name: 'User Two',
          role: 'MEMBER',
          orgId: org2.id
        }
      });

      // Create documents in different organizations
      const doc1 = await prisma.document.create({
        data: {
          title: 'Org 1 Document',
          type: 'PDD',
          content: JSON.stringify({ sections: [] }),
          status: 'DRAFT',
          authorId: userId,
          orgId
        }
      });

      const doc2 = await prisma.document.create({
        data: {
          title: 'Org 2 Document',
          type: 'BRD',
          content: JSON.stringify({ sections: [] }),
          status: 'DRAFT',
          authorId: user2.id,
          orgId: org2.id
        }
      });

      // Query documents by organization
      const org1Docs = await prisma.document.findMany({
        where: { orgId }
      });

      const org2Docs = await prisma.document.findMany({
        where: { orgId: org2.id }
      });

      expect(org1Docs).toHaveLength(1);
      expect(org1Docs[0]?.id).toBe(doc1.id);
      expect(org2Docs).toHaveLength(1);
      expect(org2Docs[0]?.id).toBe(doc2.id);
    });
  });
});