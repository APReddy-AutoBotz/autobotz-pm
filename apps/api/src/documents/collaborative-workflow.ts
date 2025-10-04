import { PrismaClient } from '@prisma/client';
import { DocumentService } from './service.js';
import { TaskService } from '../tasks/service.js';

export interface DocumentApprovalWorkflow {
  documentId: string;
  approvers: string[]; // User IDs
  requiredApprovals: number;
  currentApprovals: string[]; // User IDs who have approved
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  deadline?: Date;
}

export interface DocumentChangeNotification {
  documentId: string;
  changeType: 'CONTENT_UPDATE' | 'STATUS_CHANGE' | 'TASK_LINKED' | 'TASK_UNLINKED' | 'APPROVAL_REQUEST';
  changedBy: string;
  affectedUsers: string[];
  relatedTaskIds?: string[];
  message: string;
  timestamp: Date;
}

export interface CollaborativeSession {
  documentId: string;
  activeUsers: string[];
  lastActivity: Date;
  changes: DocumentChange[];
}

export interface DocumentChange {
  id: string;
  documentId: string;
  userId: string;
  changeType: 'SECTION_UPDATE' | 'TASK_CREATED' | 'TASK_LINKED' | 'STATUS_CHANGE';
  sectionId?: string;
  oldValue?: any;
  newValue?: any;
  timestamp: Date;
}

export class CollaborativeWorkflowService {
  private documentService: DocumentService;
  private taskService: TaskService;
  private activeSessions: Map<string, CollaborativeSession> = new Map();
  private approvalWorkflows: Map<string, DocumentApprovalWorkflow> = new Map();

  constructor(private prisma: PrismaClient) {
    this.documentService = new DocumentService(prisma);
    this.taskService = new TaskService();
  }

  /**
   * Start collaborative session for a document
   */
  async startCollaborativeSession(
    documentId: string,
    userId: string,
    orgId: string
  ): Promise<CollaborativeSession> {
    // Verify document exists and user has access
    const document = await this.documentService.getDocument(documentId, orgId);
    if (!document) {
      throw new Error('Document not found');
    }

    const sessionKey = `${documentId}_${orgId}`;
    let session = this.activeSessions.get(sessionKey);

    if (!session) {
      session = {
        documentId,
        activeUsers: [],
        lastActivity: new Date(),
        changes: []
      };
      this.activeSessions.set(sessionKey, session);
    }

    // Add user to active session if not already present
    if (!session.activeUsers.includes(userId)) {
      session.activeUsers.push(userId);
    }

    session.lastActivity = new Date();

    // Notify other users about new collaborator
    await this.notifyDocumentChange({
      documentId,
      changeType: 'CONTENT_UPDATE',
      changedBy: userId,
      affectedUsers: session.activeUsers.filter(id => id !== userId),
      message: 'User joined collaborative session',
      timestamp: new Date()
    });

    return session;
  }

  /**
   * End collaborative session for a user
   */
  async endCollaborativeSession(
    documentId: string,
    userId: string,
    orgId: string
  ): Promise<void> {
    const sessionKey = `${documentId}_${orgId}`;
    const session = this.activeSessions.get(sessionKey);

    if (session) {
      session.activeUsers = session.activeUsers.filter(id => id !== userId);
      session.lastActivity = new Date();

      // Remove session if no active users
      if (session.activeUsers.length === 0) {
        this.activeSessions.delete(sessionKey);
      } else {
        // Notify remaining users
        await this.notifyDocumentChange({
          documentId,
          changeType: 'CONTENT_UPDATE',
          changedBy: userId,
          affectedUsers: session.activeUsers,
          message: 'User left collaborative session',
          timestamp: new Date()
        });
      }
    }
  }

  /**
   * Update document with real-time collaboration tracking
   */
  async updateDocumentCollaboratively(
    documentId: string,
    updateData: any,
    userId: string,
    orgId: string
  ): Promise<any> {
    const sessionKey = `${documentId}_${orgId}`;
    const session = this.activeSessions.get(sessionKey);

    // Get current document state
    const currentDocument = await this.documentService.getDocument(documentId, orgId);

    // Update document
    const updatedDocument = await this.documentService.updateDocument(
      documentId,
      updateData,
      userId,
      orgId
    );

    // Track change in session
    if (session) {
      const change: DocumentChange = {
        id: `change_${Date.now()}_${userId}`,
        documentId,
        userId,
        changeType: 'SECTION_UPDATE',
        oldValue: currentDocument.content,
        newValue: updatedDocument.content,
        timestamp: new Date()
      };

      session.changes.push(change);
      session.lastActivity = new Date();

      // Keep only last 50 changes
      if (session.changes.length > 50) {
        session.changes = session.changes.slice(-50);
      }
    }

    // Notify collaborators about the change
    const affectedUsers = session?.activeUsers.filter(id => id !== userId) || [];
    if (affectedUsers.length > 0) {
      await this.notifyDocumentChange({
        documentId,
        changeType: 'CONTENT_UPDATE',
        changedBy: userId,
        affectedUsers,
        message: 'Document content updated',
        timestamp: new Date()
      });
    }

    // Sync with linked tasks if content changed
    if (updateData.content) {
      await this.syncDocumentTaskProgress(documentId, orgId);
    }

    return updatedDocument;
  }

  /**
   * Create approval workflow for document
   */
  async createApprovalWorkflow(
    documentId: string,
    approvers: string[],
    requiredApprovals: number,
    deadline?: Date,
    orgId: string,
    requestedBy: string
  ): Promise<DocumentApprovalWorkflow> {
    // Verify document exists
    const document = await this.documentService.getDocument(documentId, orgId);
    if (!document) {
      throw new Error('Document not found');
    }

    // Verify all approvers belong to organization
    const users = await this.prisma.user.findMany({
      where: {
        id: { in: approvers },
        orgId
      }
    });

    if (users.length !== approvers.length) {
      throw new Error('Some approvers not found in organization');
    }

    const workflow: DocumentApprovalWorkflow = {
      documentId,
      approvers,
      requiredApprovals,
      currentApprovals: [],
      status: 'PENDING',
      deadline
    };

    this.approvalWorkflows.set(documentId, workflow);

    // Update document status to REVIEW
    await this.documentService.updateDocument(
      documentId,
      { status: 'REVIEW' },
      requestedBy,
      orgId
    );

    // Notify approvers
    await this.notifyDocumentChange({
      documentId,
      changeType: 'APPROVAL_REQUEST',
      changedBy: requestedBy,
      affectedUsers: approvers,
      message: `Document approval requested. ${requiredApprovals} approvals needed.`,
      timestamp: new Date()
    });

    return workflow;
  }

  /**
   * Submit approval for document
   */
  async submitApproval(
    documentId: string,
    userId: string,
    approved: boolean,
    comments?: string,
    orgId: string
  ): Promise<DocumentApprovalWorkflow> {
    const workflow = this.approvalWorkflows.get(documentId);
    if (!workflow) {
      throw new Error('No approval workflow found for document');
    }

    if (!workflow.approvers.includes(userId)) {
      throw new Error('User not authorized to approve this document');
    }

    if (workflow.currentApprovals.includes(userId)) {
      throw new Error('User has already submitted approval');
    }

    if (approved) {
      workflow.currentApprovals.push(userId);

      // Check if we have enough approvals
      if (workflow.currentApprovals.length >= workflow.requiredApprovals) {
        workflow.status = 'APPROVED';

        // Update document status to APPROVED
        await this.documentService.updateDocument(
          documentId,
          { status: 'APPROVED' },
          userId,
          orgId
        );

        // Notify all stakeholders
        const allUsers = [...workflow.approvers, ...workflow.currentApprovals];
        await this.notifyDocumentChange({
          documentId,
          changeType: 'STATUS_CHANGE',
          changedBy: userId,
          affectedUsers: [...new Set(allUsers)],
          message: 'Document has been approved and is ready for implementation',
          timestamp: new Date()
        });

        // Auto-generate tasks if document is approved
        await this.autoGenerateTasksFromApprovedDocument(documentId, orgId, userId);
      }
    } else {
      workflow.status = 'REJECTED';

      // Update document status back to DRAFT
      await this.documentService.updateDocument(
        documentId,
        { status: 'DRAFT' },
        userId,
        orgId
      );

      // Notify all stakeholders
      await this.notifyDocumentChange({
        documentId,
        changeType: 'STATUS_CHANGE',
        changedBy: userId,
        affectedUsers: workflow.approvers,
        message: `Document approval rejected. ${comments || 'No comments provided.'}`,
        timestamp: new Date()
      });
    }

    return workflow;
  }

  /**
   * Link task to document with collaboration tracking
   */
  async linkTaskToDocumentCollaboratively(
    taskId: string,
    documentId: string,
    userId: string,
    orgId: string
  ): Promise<void> {
    // Link task to document
    await this.taskService.linkTaskToDocuments(taskId, [documentId], orgId);

    // Track change in collaborative session
    const sessionKey = `${documentId}_${orgId}`;
    const session = this.activeSessions.get(sessionKey);

    if (session) {
      const change: DocumentChange = {
        id: `change_${Date.now()}_${userId}`,
        documentId,
        userId,
        changeType: 'TASK_LINKED',
        newValue: { taskId },
        timestamp: new Date()
      };

      session.changes.push(change);
      session.lastActivity = new Date();
    }

    // Get task details for notification
    const task = await this.taskService.getTask(taskId, {}, orgId);

    // Notify collaborators
    const affectedUsers = session?.activeUsers.filter(id => id !== userId) || [];
    await this.notifyDocumentChange({
      documentId,
      changeType: 'TASK_LINKED',
      changedBy: userId,
      affectedUsers,
      relatedTaskIds: [taskId],
      message: `Task "${task.title}" linked to document`,
      timestamp: new Date()
    });

    // Sync document progress
    await this.syncDocumentTaskProgress(documentId, orgId);
  }

  /**
   * Update task status with document synchronization
   */
  async updateTaskWithDocumentSync(
    taskId: string,
    updateData: any,
    userId: string,
    orgId: string
  ): Promise<any> {
    // Update task
    const updatedTask = await this.taskService.updateTaskWithDocumentSync(
      taskId,
      updateData,
      orgId,
      userId
    );

    // Get linked documents
    const linkedDocuments = await this.taskService.getTaskDocuments(taskId, orgId);

    // Notify document collaborators about task status change
    for (const document of linkedDocuments) {
      const sessionKey = `${document.id}_${orgId}`;
      const session = this.activeSessions.get(sessionKey);

      if (session && session.activeUsers.length > 0) {
        await this.notifyDocumentChange({
          documentId: document.id,
          changeType: 'CONTENT_UPDATE',
          changedBy: userId,
          affectedUsers: session.activeUsers.filter(id => id !== userId),
          relatedTaskIds: [taskId],
          message: `Linked task "${updatedTask.title}" status changed to ${updateData.status || 'updated'}`,
          timestamp: new Date()
        });
      }

      // Sync document progress
      await this.syncDocumentTaskProgress(document.id, orgId);
    }

    return updatedTask;
  }

  /**
   * Auto-generate tasks from approved document
   */
  private async autoGenerateTasksFromApprovedDocument(
    documentId: string,
    orgId: string,
    userId: string
  ): Promise<void> {
    try {
      const document = await this.documentService.getDocument(documentId, orgId);
      
      if (document.projectId) {
        // Extract and create tasks from document
        const result = await this.documentService.extractAndCreateTasks(
          documentId,
          document.projectId,
          [], // Extract from all sections
          orgId,
          userId
        );

        if (result.totalTasks > 0) {
          // Notify about auto-generated tasks
          const sessionKey = `${documentId}_${orgId}`;
          const session = this.activeSessions.get(sessionKey);
          const affectedUsers = session?.activeUsers || [];

          await this.notifyDocumentChange({
            documentId,
            changeType: 'TASK_CREATED',
            changedBy: userId,
            affectedUsers,
            relatedTaskIds: result.createdTasks.map(t => t.id),
            message: `${result.totalTasks} tasks automatically generated from approved document`,
            timestamp: new Date()
          });
        }
      }
    } catch (error) {
      console.error('Failed to auto-generate tasks from approved document:', error);
    }
  }

  /**
   * Sync document task progress
   */
  private async syncDocumentTaskProgress(
    documentId: string,
    orgId: string
  ): Promise<void> {
    try {
      await this.documentService.syncTaskProgress(documentId, orgId);
    } catch (error) {
      console.error('Failed to sync document task progress:', error);
    }
  }

  /**
   * Send notification about document changes
   */
  private async notifyDocumentChange(
    notification: DocumentChangeNotification
  ): Promise<void> {
    // In a real implementation, this would send notifications via:
    // - WebSocket for real-time updates
    // - Email for important changes
    // - In-app notifications
    // - Slack/Teams integration

    console.log('Document Change Notification:', {
      documentId: notification.documentId,
      changeType: notification.changeType,
      message: notification.message,
      affectedUsers: notification.affectedUsers.length,
      relatedTasks: notification.relatedTaskIds?.length || 0
    });

    // Store notification in database for persistence
    try {
      await this.prisma.auditLog.create({
        data: {
          action: 'DOCUMENT_NOTIFICATION',
          entityType: 'DOCUMENT',
          entityId: notification.documentId,
          changes: JSON.stringify({
            changeType: notification.changeType,
            message: notification.message,
            affectedUsers: notification.affectedUsers,
            relatedTaskIds: notification.relatedTaskIds
          }),
          userId: notification.changedBy,
          orgId: 'system' // Will be updated when we have proper org context
        }
      });
    } catch (error) {
      console.error('Failed to store notification in audit log:', error);
    }
  }

  /**
   * Get collaborative session for document
   */
  getCollaborativeSession(documentId: string, orgId: string): CollaborativeSession | null {
    const sessionKey = `${documentId}_${orgId}`;
    return this.activeSessions.get(sessionKey) || null;
  }

  /**
   * Get approval workflow for document
   */
  getApprovalWorkflow(documentId: string): DocumentApprovalWorkflow | null {
    return this.approvalWorkflows.get(documentId) || null;
  }

  /**
   * Get document change history
   */
  getDocumentChangeHistory(documentId: string, orgId: string): DocumentChange[] {
    const sessionKey = `${documentId}_${orgId}`;
    const session = this.activeSessions.get(sessionKey);
    return session?.changes || [];
  }

  /**
   * Clean up inactive sessions (should be called periodically)
   */
  cleanupInactiveSessions(maxInactiveMinutes: number = 30): void {
    const cutoffTime = new Date(Date.now() - maxInactiveMinutes * 60 * 1000);

    for (const [sessionKey, session] of this.activeSessions.entries()) {
      if (session.lastActivity < cutoffTime) {
        this.activeSessions.delete(sessionKey);
      }
    }
  }

  /**
   * Create project plan from document with automatic task generation
   */
  async createProjectPlanFromDocument(
    documentId: string,
    projectId: string,
    planConfig: {
      generateTasks: boolean;
      assignDefaultOwners: boolean;
      setDueDates: boolean;
      createMilestones: boolean;
    },
    userId: string,
    orgId: string
  ): Promise<{
    success: boolean;
    tasksCreated: number;
    milestonesCreated: number;
    message: string;
  }> {
    const document = await this.documentService.getDocument(documentId, orgId);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, orgId },
      include: { boards: { include: { lists: true } } }
    });

    if (!project || !project.boards.length) {
      throw new Error('Project or board not found');
    }

    let tasksCreated = 0;
    let milestonesCreated = 0;

    if (planConfig.generateTasks) {
      // Extract and create tasks from document
      const result = await this.documentService.extractAndCreateTasks(
        documentId,
        projectId,
        [], // All sections
        orgId,
        userId
      );
      tasksCreated = result.totalTasks;
    }

    if (planConfig.createMilestones) {
      // Create milestones based on document sections
      const milestones = this.extractMilestonesFromDocument(document.content);
      milestonesCreated = milestones.length;

      // In a real implementation, create milestone tasks or separate milestone entities
      for (const milestone of milestones) {
        const board = project.boards[0];
        const milestoneList = board.lists.find(l => l.name.toLowerCase().includes('milestone')) || board.lists[0];

        await this.prisma.task.create({
          data: {
            title: `Milestone: ${milestone.title}`,
            description: milestone.description,
            priority: 'HIGH',
            listId: milestoneList.id,
            position: milestone.order
          }
        });
      }
    }

    // Notify about project plan creation
    await this.notifyDocumentChange({
      documentId,
      changeType: 'TASK_CREATED',
      changedBy: userId,
      affectedUsers: [], // Will be populated with project team members
      message: `Project plan created: ${tasksCreated} tasks and ${milestonesCreated} milestones generated`,
      timestamp: new Date()
    });

    return {
      success: true,
      tasksCreated,
      milestonesCreated,
      message: `Project plan created successfully with ${tasksCreated} tasks and ${milestonesCreated} milestones`
    };
  }

  /**
   * Extract milestones from document content
   */
  private extractMilestonesFromDocument(content: any): Array<{
    title: string;
    description: string;
    order: number;
  }> {
    const milestones: Array<{ title: string; description: string; order: number }> = [];

    content.sections.forEach((section: any, index: number) => {
      const title = section.title.toLowerCase();
      
      if (title.includes('milestone') || 
          title.includes('phase') || 
          title.includes('deliverable') ||
          title.includes('release')) {
        
        milestones.push({
          title: section.title,
          description: section.content.substring(0, 200) + '...',
          order: index + 1
        });
      }
    });

    return milestones;
  }
}
