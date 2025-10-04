import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { CollaborativeWorkflowService } from '../collaborative-workflow';
import { DocumentService } from '../service';
import { TaskService } from '../../tasks/service';

const prisma = new PrismaClient();
const collaborativeService = new CollaborativeWorkflowService(prisma);
const documentService = new DocumentService(prisma);
const taskService = new TaskService();

describe('Collaborative Document-Task Workflow Integration', () => {
  let testOrgId: string;
  let testUserId: string;
  let testApprover1Id: string;
  let testApprover2Id: string;
  let testProjectId: string;
  let testBoardId: string;
  let testListId: string;
  let testDocumentId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org for Collaborative Workflow',
      },
    });
    testOrgId = org.id;

    // Create test users
    const user = await prisma.user.create({
      data: {
        email: 'author@example.com',
        passwordHash: 'hashedpassword',
        name: 'Document Author',
        orgId: testOrgId,
      },
    });
    testUserId = user.id;

    const approver1 = await prisma.user.create({
      data: {
        email: 'approver1@example.com',
        passwordHash: 'hashedpassword',
        name: 'Approver One',
        role: 'ADMIN',
        orgId: testOrgId,
      },
    });
    testApprover1Id = approver1.id;

    const approver2 = await prisma.user.create({
      data: {
        email: 'approver2@example.com',
        passwordHash: 'hashedpassword',
        name: 'Approver Two',
        role: 'ADMIN',
        orgId: testOrgId,
      },
    });
    testApprover2Id = approver2.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Collaborative Test Project',
        description: 'Project for testing collaborative workflows',
        orgId: testOrgId,
      },
    });
    testProjectId = project.id;

    // Create test board
    const board = await prisma.board.create({
      data: {
        name: 'Test Board',
        projectId: testProjectId,
      },
    });
    testBoardId = board.id;

    // Create test lists
    const todoList = await prisma.list.create({
      data: {
        name: 'To Do',
        position: 0,
        boardId: testBoardId,
      },
    });
    testListId = todoList.id;

    await prisma.list.create({
      data: {
        name: 'In Progress',
        position: 1,
        boardId: testBoardId,
      },
    });

    await prisma.list.create({
      data: {
        name: 'Done',
        position: 2,
        boardId: testBoardId,
      },
    });

    // Create test document with rich content
    const document = await prisma.document.create({
      data: {
        title: 'Product Requirements Document - User Management System',
        type: 'PRD',
        content: JSON.stringify({
          sections: [
            {
              id: 'section_1',
              title: 'Executive Summary',
              content: 'This document outlines the requirements for implementing a comprehensive user management system with role-based access control.',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'Functional Requirements',
              content: 'REQ-001: The system SHALL provide secure user authentication\nREQ-002: The system MUST support role-based access control\nREQ-003: The system SHALL implement password reset functionality\nREQ-004: The system MUST provide user profile management',
              order: 2,
              type: 'text'
            },
            {
              id: 'section_3',
              title: 'Implementation Tasks',
              content: '- Implement user registration and login endpoints\n- Create JWT token management system\n- Build role-based middleware\n- Design user profile interface\n- Implement password reset workflow\n- Create user management dashboard',
              order: 3,
              type: 'text'
            },
            {
              id: 'section_4',
              title: 'Phase 1: Core Authentication',
              content: 'Milestone: Complete basic authentication system including registration, login, and JWT token management.',
              order: 4,
              type: 'text'
            },
            {
              id: 'section_5',
              title: 'Phase 2: Role Management',
              content: 'Milestone: Implement role-based access control and user permission system.',
              order: 5,
              type: 'text'
            },
            {
              id: 'section_6',
              title: 'Deliverables',
              content: '• Authentication API endpoints\n• User management interface\n• Role assignment system\n• Security audit report\n• User documentation',
              order: 6,
              type: 'text'
            }
          ],
          metadata: {
            priority: 'HIGH',
            estimatedEffort: '4 weeks',
            stakeholders: ['Product Manager', 'Engineering Team', 'Security Team']
          }
        }),
        status: 'DRAFT',
        projectId: testProjectId,
        authorId: testUserId,
        orgId: testOrgId,
      },
    });
    testDocumentId = document.id;
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.task.deleteMany({ where: { list: { board: { project: { orgId: testOrgId } } } } });
    await prisma.list.deleteMany({ where: { board: { project: { orgId: testOrgId } } } });
    await prisma.board.deleteMany({ where: { project: { orgId: testOrgId } } });
    await prisma.document.deleteMany({ where: { orgId: testOrgId } });
    await prisma.project.deleteMany({ where: { orgId: testOrgId } });
    await prisma.auditLog.deleteMany({ where: { orgId: testOrgId } });
    await prisma.user.deleteMany({ where: { orgId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
  });

  describe('Complete Collaborative Workflow', () => {
    it('should execute full document-to-task collaborative workflow', async () => {
      // Step 1: Start collaborative session
      console.log('Step 1: Starting collaborative session...');
      const session = await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      expect(session.documentId).toBe(testDocumentId);
      expect(session.activeUsers).toContain(testUserId);
      expect(session.changes).toEqual([]);

      // Step 2: Add collaborators to session
      console.log('Step 2: Adding collaborators...');
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testApprover1Id,
        testOrgId
      );

      const updatedSession = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(updatedSession!.activeUsers).toHaveLength(2);
      expect(updatedSession!.activeUsers).toContain(testUserId);
      expect(updatedSession!.activeUsers).toContain(testApprover1Id);

      // Step 3: Collaboratively update document
      console.log('Step 3: Updating document collaboratively...');
      const updatedDocument = await collaborativeService.updateDocumentCollaboratively(
        testDocumentId,
        {
          content: JSON.stringify({
            sections: [
              {
                id: 'section_1',
                title: 'Executive Summary',
                content: 'This document outlines the requirements for implementing a comprehensive user management system with role-based access control. Updated with additional security requirements.',
                order: 1,
                type: 'text'
              },
              {
                id: 'section_2',
                title: 'Functional Requirements',
                content: 'REQ-001: The system SHALL provide secure user authentication with MFA\nREQ-002: The system MUST support role-based access control\nREQ-003: The system SHALL implement password reset functionality\nREQ-004: The system MUST provide user profile management\nREQ-005: The system SHALL implement session management',
                order: 2,
                type: 'text'
              }
            ],
            metadata: {
              priority: 'HIGH',
              estimatedEffort: '5 weeks', // Updated estimate
              stakeholders: ['Product Manager', 'Engineering Team', 'Security Team']
            }
          })
        },
        testApprover1Id,
        testOrgId
      );

      expect(updatedDocument).toBeDefined();

      // Verify change was tracked
      const sessionWithChanges = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(sessionWithChanges!.changes).toHaveLength(1);
      expect(sessionWithChanges!.changes[0].changeType).toBe('SECTION_UPDATE');
      expect(sessionWithChanges!.changes[0].userId).toBe(testApprover1Id);

      // Step 4: Create approval workflow
      console.log('Step 4: Creating approval workflow...');
      const approvalWorkflow = await collaborativeService.createApprovalWorkflow(
        testDocumentId,
        [testApprover1Id, testApprover2Id],
        2, // Require both approvers
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week deadline
        testOrgId,
        testUserId
      );

      expect(approvalWorkflow.documentId).toBe(testDocumentId);
      expect(approvalWorkflow.approvers).toEqual([testApprover1Id, testApprover2Id]);
      expect(approvalWorkflow.requiredApprovals).toBe(2);
      expect(approvalWorkflow.status).toBe('PENDING');
      expect(approvalWorkflow.currentApprovals).toEqual([]);

      // Verify document status changed to REVIEW
      const documentInReview = await documentService.getDocument(testDocumentId, testOrgId);
      expect(documentInReview.status).toBe('REVIEW');

      // Step 5: Submit first approval
      console.log('Step 5: Submitting first approval...');
      const firstApproval = await collaborativeService.submitApproval(
        testDocumentId,
        testApprover1Id,
        true,
        'Requirements look comprehensive. Approved for implementation.',
        testOrgId
      );

      expect(firstApproval.currentApprovals).toContain(testApprover1Id);
      expect(firstApproval.status).toBe('PENDING'); // Still pending second approval

      // Step 6: Submit second approval (should trigger document approval)
      console.log('Step 6: Submitting second approval...');
      const secondApproval = await collaborativeService.submitApproval(
        testDocumentId,
        testApprover2Id,
        true,
        'Security requirements are well defined. Approved.',
        testOrgId
      );

      expect(secondApproval.currentApprovals).toHaveLength(2);
      expect(secondApproval.currentApprovals).toContain(testApprover1Id);
      expect(secondApproval.currentApprovals).toContain(testApprover2Id);
      expect(secondApproval.status).toBe('APPROVED');

      // Verify document status changed to APPROVED
      const approvedDocument = await documentService.getDocument(testDocumentId, testOrgId);
      expect(approvedDocument.status).toBe('APPROVED');

      // Step 7: Create project plan from approved document
      console.log('Step 7: Creating project plan from approved document...');
      const projectPlan = await collaborativeService.createProjectPlanFromDocument(
        testDocumentId,
        testProjectId,
        {
          generateTasks: true,
          assignDefaultOwners: false,
          setDueDates: false,
          createMilestones: true
        },
        testUserId,
        testOrgId
      );

      expect(projectPlan.success).toBe(true);
      expect(projectPlan.tasksCreated).toBeGreaterThan(0);
      expect(projectPlan.milestonesCreated).toBeGreaterThan(0);

      // Step 8: Verify tasks were created and linked to document
      console.log('Step 8: Verifying task creation and linking...');
      const linkedTasks = await documentService.getDocumentTasks(testDocumentId, testOrgId);
      expect(linkedTasks.length).toBeGreaterThan(0);

      // Verify tasks contain expected content from document sections
      const taskTitles = linkedTasks.map(task => task.title.toLowerCase());
      expect(taskTitles.some(title => 
        title.includes('authentication') || 
        title.includes('jwt') || 
        title.includes('role')
      )).toBe(true);

      // Step 9: Update task status and verify document sync
      console.log('Step 9: Updating task status with document sync...');
      const firstTask = linkedTasks[0];
      const updatedTask = await collaborativeService.updateTaskWithDocumentSync(
        firstTask.id,
        { 
          status: 'IN_PROGRESS',
          assigneeId: testUserId 
        },
        testUserId,
        testOrgId
      );

      expect(updatedTask.status).toBe('IN_PROGRESS');
      expect(updatedTask.assigneeId).toBe(testUserId);

      // Step 10: Complete task and verify document progress sync
      console.log('Step 10: Completing task and syncing progress...');
      await collaborativeService.updateTaskWithDocumentSync(
        firstTask.id,
        { status: 'DONE' },
        testUserId,
        testOrgId
      );

      // Verify document progress was updated
      const documentWithProgress = await documentService.getDocument(testDocumentId, testOrgId);
      const content = documentWithProgress.content;
      expect(content.metadata.taskProgress).toBeDefined();
      expect(content.metadata.taskProgress.total).toBeGreaterThan(0);
      expect(content.metadata.taskProgress.completed).toBeGreaterThan(0);
      expect(content.metadata.taskProgress.percentage).toBeGreaterThan(0);

      // Step 11: Create additional task and link to document
      console.log('Step 11: Creating and linking additional task...');
      const additionalTask = await taskService.createTask(
        {
          title: 'Security Audit and Penetration Testing',
          description: 'Conduct comprehensive security audit of the user management system',
          priority: 'HIGH',
          listId: testListId
        },
        testOrgId,
        testUserId
      );

      await collaborativeService.linkTaskToDocumentCollaboratively(
        additionalTask.id,
        testDocumentId,
        testUserId,
        testOrgId
      );

      // Verify task was linked
      const updatedLinkedTasks = await documentService.getDocumentTasks(testDocumentId, testOrgId);
      expect(updatedLinkedTasks.length).toBe(linkedTasks.length + 1);
      expect(updatedLinkedTasks.some(task => task.id === additionalTask.id)).toBe(true);

      // Step 12: Verify collaborative session tracked all changes
      console.log('Step 12: Verifying change tracking...');
      const finalSession = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(finalSession!.changes.length).toBeGreaterThan(1);

      const changeTypes = finalSession!.changes.map(change => change.changeType);
      expect(changeTypes).toContain('SECTION_UPDATE');
      expect(changeTypes).toContain('TASK_LINKED');

      // Step 13: End collaborative sessions
      console.log('Step 13: Ending collaborative sessions...');
      await collaborativeService.endCollaborativeSession(testDocumentId, testUserId, testOrgId);
      await collaborativeService.endCollaborativeSession(testDocumentId, testApprover1Id, testOrgId);

      // Verify session was cleaned up
      const endedSession = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(endedSession).toBeNull();

      console.log('✅ Complete collaborative workflow executed successfully!');
      console.log(`📊 Final Results:
        - Document Status: ${approvedDocument.status}
        - Tasks Created: ${projectPlan.tasksCreated}
        - Milestones Created: ${projectPlan.milestonesCreated}
        - Total Linked Tasks: ${updatedLinkedTasks.length}
        - Document Progress: ${content.metadata.taskProgress?.percentage || 0}%
        - Collaborative Changes Tracked: ${finalSession?.changes.length || 0}
      `);
    });

    it('should handle approval rejection workflow', async () => {
      console.log('Testing approval rejection workflow...');

      // Start collaborative session
      await collaborativeService.startCollaborativeSession(
        testDocumentId,
        testUserId,
        testOrgId
      );

      // Create approval workflow
      const approvalWorkflow = await collaborativeService.createApprovalWorkflow(
        testDocumentId,
        [testApprover1Id],
        1,
        undefined,
        testOrgId,
        testUserId
      );

      expect(approvalWorkflow.status).toBe('PENDING');

      // Reject the document
      const rejectedWorkflow = await collaborativeService.submitApproval(
        testDocumentId,
        testApprover1Id,
        false,
        'Requirements need more detail. Please revise sections 2 and 3.',
        testOrgId
      );

      expect(rejectedWorkflow.status).toBe('REJECTED');

      // Verify document status changed back to DRAFT
      const rejectedDocument = await documentService.getDocument(testDocumentId, testOrgId);
      expect(rejectedDocument.status).toBe('DRAFT');

      console.log('✅ Approval rejection workflow completed successfully!');
    });

    it('should handle concurrent collaborative editing', async () => {
      console.log('Testing concurrent collaborative editing...');

      // Start sessions for multiple users
      await collaborativeService.startCollaborativeSession(testDocumentId, testUserId, testOrgId);
      await collaborativeService.startCollaborativeSession(testDocumentId, testApprover1Id, testOrgId);
      await collaborativeService.startCollaborativeSession(testDocumentId, testApprover2Id, testOrgId);

      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session!.activeUsers).toHaveLength(3);

      // Simulate concurrent updates
      const update1Promise = collaborativeService.updateDocumentCollaboratively(
        testDocumentId,
        { title: 'Updated by User 1' },
        testUserId,
        testOrgId
      );

      const update2Promise = collaborativeService.updateDocumentCollaboratively(
        testDocumentId,
        { 
          content: JSON.stringify({
            sections: [{ id: '1', title: 'Updated by User 2', content: 'New content' }]
          })
        },
        testApprover1Id,
        testOrgId
      );

      // Wait for both updates to complete
      const [result1, result2] = await Promise.all([update1Promise, update2Promise]);

      expect(result1).toBeDefined();
      expect(result2).toBeDefined();

      // Verify changes were tracked
      const updatedSession = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(updatedSession!.changes.length).toBeGreaterThanOrEqual(2);

      console.log('✅ Concurrent collaborative editing handled successfully!');
    });

    it('should sync task progress across multiple linked documents', async () => {
      console.log('Testing task progress sync across multiple documents...');

      // Create second document
      const secondDocument = await prisma.document.create({
        data: {
          title: 'Technical Specification - User Management API',
          type: 'TRD',
          content: JSON.stringify({
            sections: [
              {
                id: 'tech_1',
                title: 'API Endpoints',
                content: 'POST /auth/register\nPOST /auth/login\nGET /users/profile',
                order: 1,
                type: 'text'
              }
            ],
            metadata: {}
          }),
          status: 'DRAFT',
          projectId: testProjectId,
          authorId: testUserId,
          orgId: testOrgId,
        },
      });

      // Create a task
      const sharedTask = await taskService.createTask(
        {
          title: 'Implement User Authentication API',
          description: 'Create secure authentication endpoints',
          priority: 'HIGH',
          listId: testListId
        },
        testOrgId,
        testUserId
      );

      // Link task to both documents
      await collaborativeService.linkTaskToDocumentCollaboratively(
        sharedTask.id,
        testDocumentId,
        testUserId,
        testOrgId
      );

      await collaborativeService.linkTaskToDocumentCollaboratively(
        sharedTask.id,
        secondDocument.id,
        testUserId,
        testOrgId
      );

      // Update task status
      await collaborativeService.updateTaskWithDocumentSync(
        sharedTask.id,
        { status: 'DONE' },
        testUserId,
        testOrgId
      );

      // Verify both documents were updated
      const doc1Updated = await documentService.getDocument(testDocumentId, testOrgId);
      const doc2Updated = await documentService.getDocument(secondDocument.id, testOrgId);

      // Both documents should have task progress metadata
      expect(doc1Updated.content.metadata.taskProgress).toBeDefined();
      expect(doc2Updated.content.metadata.taskProgress).toBeDefined();

      console.log('✅ Task progress sync across multiple documents completed successfully!');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle approval workflow with insufficient approvers', async () => {
      // Try to create workflow requiring more approvals than approvers
      await expect(
        collaborativeService.createApprovalWorkflow(
          testDocumentId,
          [testApprover1Id], // Only 1 approver
          2, // But requiring 2 approvals
          undefined,
          testOrgId,
          testUserId
        )
      ).resolves.toBeDefined(); // Should still create workflow, just won't be completable

      const workflow = collaborativeService.getApprovalWorkflow(testDocumentId);
      expect(workflow!.requiredApprovals).toBe(2);
      expect(workflow!.approvers).toHaveLength(1);
    });

    it('should handle session cleanup correctly', async () => {
      // Start session
      await collaborativeService.startCollaborativeSession(testDocumentId, testUserId, testOrgId);
      
      let session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeDefined();

      // Cleanup with 0 minutes (should remove all sessions)
      collaborativeService.cleanupInactiveSessions(0);

      session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeNull();
    });

    it('should handle document updates without active session', async () => {
      // Update document without starting collaborative session
      const result = await collaborativeService.updateDocumentCollaboratively(
        testDocumentId,
        { title: 'Updated Without Session' },
        testUserId,
        testOrgId
      );

      expect(result).toBeDefined();
      expect(result.title).toBe('Updated Without Session');

      // Should not have created a session
      const session = collaborativeService.getCollaborativeSession(testDocumentId, testOrgId);
      expect(session).toBeNull();
    });
  });
});
