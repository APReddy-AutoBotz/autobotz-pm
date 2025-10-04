import { db } from '../lib/db';
import { ProcessMetricsService } from '../boards/metrics-service';
import type { 
  CreateTaskRequest, 
  UpdateTaskRequest,
  MoveTaskRequest,
  ReorderTasksRequest,
  GetTasksQuery,
  GetTaskQuery,
  CreateCustomFieldRequest,
  UpdateCustomFieldRequest,
  SetCustomValueRequest,
  GetCustomFieldsQuery
} from './validation';

const prisma = db;

export class TaskService {
  private metricsService: ProcessMetricsService;

  constructor() {
    this.metricsService = new ProcessMetricsService();
  }
  /**
   * Create a new task
   */
  async createTask(data: CreateTaskRequest, orgId: string, userId: string) {
    // Verify list belongs to organization
    const list = await prisma.list.findFirst({
      where: { 
        id: data.listId,
        board: { project: { orgId } }
      }
    });

    if (!list) {
      throw new Error('List not found');
    }

    // If assigneeId provided, verify user belongs to organization
    if (data.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: data.assigneeId, orgId }
      });

      if (!assignee) {
        throw new Error('Assignee not found in organization');
      }
    }

    // If parentId provided, verify parent task exists and belongs to organization
    if (data.parentId) {
      const parentTask = await prisma.task.findFirst({
        where: { 
          id: data.parentId,
          list: { board: { project: { orgId } } }
        }
      });

      if (!parentTask) {
        throw new Error('Parent task not found');
      }
    }

    // If position not provided, add to end of list
    let position = data.position;
    if (position === undefined) {
      const maxPosition = await prisma.task.findFirst({
        where: { listId: data.listId },
        orderBy: { position: 'desc' },
        select: { position: true }
      });
      position = (maxPosition?.position ?? -1) + 1;
    }

    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate,
        assigneeId: data.assigneeId,
        listId: data.listId,
        parentId: data.parentId,
        position
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        },
        list: {
          select: { id: true, name: true }
        },
        parent: {
          select: { id: true, title: true }
        }
      }
    });

    // Create audit log
    await this.createAuditLog('CREATE', 'TASK', task.id, null, task, userId, orgId);

    return task;
  }

  /**
   * Get tasks with filtering and pagination
   */
  async getTasks(query: GetTasksQuery, orgId: string) {
    const where: any = {
      list: { board: { project: { orgId } } }
    };

    // Apply filters
    if (query.listId) {
      where.listId = query.listId;
    }

    if (query.boardId) {
      where.list = { ...where.list, boardId: query.boardId };
    }

    if (query.projectId) {
      where.list = { 
        ...where.list, 
        board: { 
          ...where.list.board, 
          projectId: query.projectId 
        } 
      };
    }

    if (query.assigneeId) {
      where.assigneeId = query.assigneeId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.priority) {
      where.priority = query.priority;
    }

    if (query.parentId) {
      where.parentId = query.parentId;
    } else if (!query.includeSubtasks) {
      where.parentId = null; // Only show top-level tasks
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' as const } },
        { description: { contains: query.search, mode: 'insensitive' as const } }
      ];
    }

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: {
          assignee: {
            select: { id: true, name: true, email: true }
          },
          list: {
            select: { id: true, name: true, board: { select: { id: true, name: true } } }
          },
          parent: {
            select: { id: true, title: true }
          },
          _count: {
            select: {
              subtasks: true,
              comments: true,
              attachments: true
            }
          }
        },
        orderBy: [
          { position: 'asc' },
          { createdAt: 'desc' }
        ],
        take: query.limit,
        skip: query.offset
      }),
      prisma.task.count({ where })
    ]);

    return {
      tasks,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + query.limit < total
      }
    };
  }

  /**
   * Get task by ID with organization scoping
   */
  async getTask(taskId: string, query: GetTaskQuery, orgId: string) {
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        },
        list: {
          select: { 
            id: true, 
            name: true, 
            board: { 
              select: { 
                id: true, 
                name: true, 
                project: { 
                  select: { id: true, name: true } 
                } 
              } 
            } 
          }
        },
        parent: {
          select: { id: true, title: true }
        },
        subtasks: query.includeSubtasks ? {
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            position: true,
            assignee: {
              select: { id: true, name: true, email: true }
            }
          },
          orderBy: { position: 'asc' }
        } : false,
        comments: query.includeComments ? {
          include: {
            author: {
              select: { id: true, name: true, email: true }
            }
          },
          orderBy: { createdAt: 'asc' }
        } : false,
        attachments: query.includeAttachments ? true : false,
        customValues: {
          include: {
            field: {
              select: { id: true, name: true, type: true }
            }
          }
        }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    return task;
  }

  /**
   * Update task
   */
  async updateTask(taskId: string, data: UpdateTaskRequest, orgId: string, userId: string) {
    // Verify task belongs to organization
    const existingTask = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!existingTask) {
      throw new Error('Task not found');
    }

    // If assigneeId provided, verify user belongs to organization
    if (data.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: data.assigneeId, orgId }
      });

      if (!assignee) {
        throw new Error('Assignee not found in organization');
      }
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data,
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        },
        list: {
          select: { id: true, name: true }
        },
        parent: {
          select: { id: true, title: true }
        }
      }
    });

    // Create audit log
    await this.createAuditLog('UPDATE', 'TASK', task.id, existingTask, task, userId, orgId);

    // Track metrics if task status changed to DONE
    if (data.status === 'DONE' && existingTask.status !== 'DONE') {
      const boardId = await this.getBoardIdForTask(taskId);
      if (boardId) {
        await this.metricsService.trackCycleTime(taskId, boardId);
        await this.metricsService.trackLeadTime(taskId, boardId);
        await this.metricsService.trackThroughput(boardId);
      }
    }

    return task;
  }

  /**
   * Move task to different list
   */
  async moveTask(taskId: string, data: MoveTaskRequest, orgId: string, userId: string) {
    // Verify task belongs to organization
    const existingTask = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!existingTask) {
      throw new Error('Task not found');
    }

    // Verify target list belongs to organization
    const targetList = await prisma.list.findFirst({
      where: { 
        id: data.listId,
        board: { project: { orgId } }
      }
    });

    if (!targetList) {
      throw new Error('Target list not found');
    }

    return await prisma.$transaction(async (tx) => {
      // Update task position and list
      const task = await tx.task.update({
        where: { id: taskId },
        data: {
          listId: data.listId,
          position: data.position
        },
        include: {
          assignee: {
            select: { id: true, name: true, email: true }
          },
          list: {
            select: { id: true, name: true }
          }
        }
      });

      // Reorder other tasks in the target list
      await tx.task.updateMany({
        where: {
          listId: data.listId,
          id: { not: taskId },
          position: { gte: data.position }
        },
        data: {
          position: { increment: 1 }
        }
      });

      // Create audit log
      await this.createAuditLog('MOVE', 'TASK', task.id, existingTask, task, userId, orgId);

      // Track throughput metrics when task moves
      const boardId = await this.getBoardIdForTask(taskId);
      if (boardId) {
        await this.metricsService.trackThroughput(boardId);
        await this.metricsService.calculateBottleneckScores(boardId);
      }

      return task;
    });
  }

  /**
   * Delete task
   */
  async deleteTask(taskId: string, orgId: string, userId: string) {
    // Verify task belongs to organization
    const existingTask = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!existingTask) {
      throw new Error('Task not found');
    }

    // Check if task has subtasks
    const subtaskCount = await prisma.task.count({
      where: { parentId: taskId }
    });

    if (subtaskCount > 0) {
      throw new Error('Cannot delete task with existing subtasks');
    }

    await prisma.task.delete({
      where: { id: taskId }
    });

    // Create audit log
    await this.createAuditLog('DELETE', 'TASK', taskId, existingTask, null, userId, orgId);

    return { success: true };
  }

  /**
   * Reorder tasks within a list
   */
  async reorderTasks(listId: string, data: ReorderTasksRequest, orgId: string, userId: string) {
    // Verify list belongs to organization
    const list = await prisma.list.findFirst({
      where: { 
        id: listId,
        board: { project: { orgId } }
      }
    });

    if (!list) {
      throw new Error('List not found');
    }

    // Verify all tasks belong to the list
    const taskIds = data.tasks.map(t => t.id);
    const existingTasks = await prisma.task.findMany({
      where: { 
        id: { in: taskIds },
        listId
      }
    });

    if (existingTasks.length !== taskIds.length) {
      throw new Error('One or more tasks not found in this list');
    }

    // Update positions in a transaction
    await prisma.$transaction(
      data.tasks.map(task => 
        prisma.task.update({
          where: { id: task.id },
          data: { position: task.position }
        })
      )
    );

    // Create audit log for reorder operation
    await this.createAuditLog('REORDER', 'TASK_LIST', listId, null, data, userId, orgId);

    // Return updated tasks
    return await prisma.task.findMany({
      where: { listId },
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { position: 'asc' }
    });
  }

  /**
   * Create audit log entry
   */
  private async createAuditLog(
    action: string, 
    entityType: string, 
    entityId: string, 
    oldData: any, 
    newData: any, 
    userId: string, 
    orgId: string
  ) {
    const changes = {
      old: oldData,
      new: newData
    };

    await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId,
        changes: JSON.stringify(changes),
        userId,
        orgId
      }
    });
  }

  /**
   * Create a custom field for an organization
   */
  async createCustomField(data: CreateCustomFieldRequest, orgId: string, userId: string) {
    const customField = await prisma.customField.create({
      data: {
        name: data.name,
        type: data.type,
        orgId
      }
    });

    // Create audit log
    await this.createAuditLog('CREATE', 'CUSTOM_FIELD', customField.id, null, customField, userId, orgId);

    return customField;
  }

  /**
   * Get custom fields for an organization
   */
  async getCustomFields(query: GetCustomFieldsQuery, orgId: string) {
    const where: any = { orgId };

    if (query.type) {
      where.type = query.type;
    }

    const [customFields, total] = await Promise.all([
      prisma.customField.findMany({
        where,
        include: {
          _count: {
            select: {
              values: true
            }
          }
        },
        orderBy: { name: 'asc' },
        take: query.limit,
        skip: query.offset
      }),
      prisma.customField.count({ where })
    ]);

    return {
      customFields,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + query.limit < total
      }
    };
  }

  /**
   * Get custom field by ID with organization scoping
   */
  async getCustomField(fieldId: string, orgId: string) {
    const customField = await prisma.customField.findFirst({
      where: { id: fieldId, orgId },
      include: {
        _count: {
          select: {
            values: true
          }
        }
      }
    });

    if (!customField) {
      throw new Error('Custom field not found');
    }

    return customField;
  }

  /**
   * Update custom field
   */
  async updateCustomField(fieldId: string, data: UpdateCustomFieldRequest, orgId: string, userId: string) {
    // Verify custom field belongs to organization
    const existingField = await prisma.customField.findFirst({
      where: { id: fieldId, orgId }
    });

    if (!existingField) {
      throw new Error('Custom field not found');
    }

    const customField = await prisma.customField.update({
      where: { id: fieldId },
      data
    });

    // Create audit log
    await this.createAuditLog('UPDATE', 'CUSTOM_FIELD', customField.id, existingField, customField, userId, orgId);

    return customField;
  }

  /**
   * Delete custom field
   */
  async deleteCustomField(fieldId: string, orgId: string, userId: string) {
    // Verify custom field belongs to organization
    const existingField = await prisma.customField.findFirst({
      where: { id: fieldId, orgId }
    });

    if (!existingField) {
      throw new Error('Custom field not found');
    }

    // Check if custom field has any values
    const valueCount = await prisma.customValue.count({
      where: { fieldId }
    });

    if (valueCount > 0) {
      throw new Error('Cannot delete custom field with existing values');
    }

    await prisma.customField.delete({
      where: { id: fieldId }
    });

    // Create audit log
    await this.createAuditLog('DELETE', 'CUSTOM_FIELD', fieldId, existingField, null, userId, orgId);

    return { success: true };
  }

  /**
   * Set custom field value for a task
   */
  async setCustomValue(taskId: string, data: SetCustomValueRequest, orgId: string, userId: string) {
    // Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    // Verify custom field belongs to organization
    const customField = await prisma.customField.findFirst({
      where: { id: data.fieldId, orgId }
    });

    if (!customField) {
      throw new Error('Custom field not found');
    }

    // Validate value based on field type
    this.validateCustomFieldValue(data.value, customField.type);

    // Upsert custom value
    const customValue = await prisma.customValue.upsert({
      where: {
        fieldId_taskId: {
          fieldId: data.fieldId,
          taskId: taskId
        }
      },
      update: {
        value: data.value
      },
      create: {
        fieldId: data.fieldId,
        taskId: taskId,
        value: data.value
      },
      include: {
        field: {
          select: { id: true, name: true, type: true }
        }
      }
    });

    // Create audit log
    await this.createAuditLog('SET_CUSTOM_VALUE', 'TASK', taskId, null, { fieldId: data.fieldId, value: data.value }, userId, orgId);

    return customValue;
  }

  /**
   * Remove custom field value from a task
   */
  async removeCustomValue(taskId: string, fieldId: string, orgId: string, userId: string) {
    // Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    // Verify custom field belongs to organization
    const customField = await prisma.customField.findFirst({
      where: { id: fieldId, orgId }
    });

    if (!customField) {
      throw new Error('Custom field not found');
    }

    // Check if custom value exists
    const existingValue = await prisma.customValue.findUnique({
      where: {
        fieldId_taskId: {
          fieldId: fieldId,
          taskId: taskId
        }
      }
    });

    if (!existingValue) {
      throw new Error('Custom value not found');
    }

    await prisma.customValue.delete({
      where: {
        fieldId_taskId: {
          fieldId: fieldId,
          taskId: taskId
        }
      }
    });

    // Create audit log
    await this.createAuditLog('REMOVE_CUSTOM_VALUE', 'TASK', taskId, existingValue, null, userId, orgId);

    return { success: true };
  }

  /**
   * Validate custom field value based on type
   */
  private validateCustomFieldValue(value: string, type: string) {
    switch (type) {
      case 'NUMBER':
        if (isNaN(Number(value))) {
          throw new Error('Invalid number value for custom field');
        }
        break;
      case 'DATE':
        if (isNaN(Date.parse(value))) {
          throw new Error('Invalid date value for custom field');
        }
        break;
      // TEXT, SELECT, MULTI_SELECT don't need additional validation
      default:
        break;
    }
  }

  /**
   * Get documents linked to a task
   */
  async getTaskDocuments(taskId: string, orgId: string) {
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      },
      include: {
        documents: {
          include: {
            author: {
              select: { id: true, name: true, email: true }
            },
            project: {
              select: { id: true, name: true }
            },
            _count: {
              select: {
                versions: true,
                tasks: true
              }
            }
          },
          orderBy: { updatedAt: 'desc' }
        }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    return task.documents;
  }

  /**
   * Link task to documents
   */
  async linkTaskToDocuments(
    taskId: string,
    documentIds: string[],
    orgId: string
  ) {
    // Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    // Verify all documents belong to organization
    const documents = await prisma.document.findMany({
      where: {
        id: { in: documentIds },
        orgId
      }
    });

    if (documents.length !== documentIds.length) {
      throw new Error('Some documents not found or access denied');
    }

    // Link task to documents
    await prisma.task.update({
      where: { id: taskId },
      data: {
        documents: {
          connect: documentIds.map(id => ({ id }))
        }
      }
    });

    // Create audit log (userId will be added when available)
    // await this.createAuditLog('LINK_DOCUMENTS', 'TASK', taskId, null, { documentIds }, userId, orgId);

    return {
      success: true,
      linkedDocuments: documents.length,
      message: `Task linked to ${documents.length} documents`
    };
  }

  /**
   * Unlink task from documents
   */
  async unlinkTaskFromDocuments(
    taskId: string,
    documentIds: string[],
    orgId: string
  ) {
    // Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    // Unlink task from documents
    await prisma.task.update({
      where: { id: taskId },
      data: {
        documents: {
          disconnect: documentIds.map(id => ({ id }))
        }
      }
    });

    // Create audit log (userId will be added when available)
    // await this.createAuditLog('UNLINK_DOCUMENTS', 'TASK', taskId, null, { documentIds }, userId, orgId);

    return {
      success: true,
      unlinkedDocuments: documentIds.length,
      message: `Task unlinked from ${documentIds.length} documents`
    };
  }

  /**
   * Update task status and sync with linked documents
   */
  async updateTaskWithDocumentSync(
    taskId: string, 
    data: UpdateTaskRequest, 
    orgId: string, 
    userId: string
  ) {
    // Update the task normally
    const updatedTask = await this.updateTask(taskId, data, orgId, userId);

    // If status changed, sync progress with linked documents
    if (data.status) {
      const task = await prisma.task.findFirst({
        where: { id: taskId },
        include: {
          documents: {
            select: { id: true }
          }
        }
      });

      if (task && task.documents.length > 0) {
        // Import DocumentService to sync progress
        const { DocumentService } = await import('../documents/service.js');
        const documentService = new DocumentService(prisma);

        // Sync progress for each linked document
        for (const doc of task.documents) {
          try {
            await documentService.syncTaskProgress(doc.id, orgId);
          } catch (error) {
            // Log error but don't fail the task update
            console.error(`Failed to sync progress for document ${doc.id}:`, error);
          }
        }
      }
    }

    return updatedTask;
  }

  /**
   * Create task from document section
   */
  async createTaskFromDocumentSection(
    listId: string,
    documentId: string,
    sectionData: {
      title: string;
      description: string;
      priority: 'LOW' | 'MEDIUM' | 'HIGH';
      sourceSection: string;
    },
    orgId: string,
    userId: string
  ) {
    // Verify list belongs to organization
    const list = await prisma.list.findFirst({
      where: { 
        id: listId,
        board: { project: { orgId } }
      }
    });

    if (!list) {
      throw new Error('List not found');
    }

    // Verify document belongs to organization
    const document = await prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Get next position in list
    const maxPosition = await prisma.task.findFirst({
      where: { listId },
      orderBy: { position: 'desc' },
      select: { position: true }
    });
    const position = (maxPosition?.position ?? -1) + 1;

    // Create task first
    const task = await prisma.task.create({
      data: {
        title: sectionData.title,
        description: sectionData.description,
        priority: sectionData.priority,
        listId,
        position
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        },
        list: {
          select: { id: true, name: true }
        }
      }
    });

    // Then link to document
    await prisma.task.update({
      where: { id: task.id },
      data: {
        documents: {
          connect: { id: documentId }
        }
      }
    });

    return {
      success: true,
      task
    };
  }

  /**
   * Update task document progress
   */
  async updateTaskDocumentProgress(taskId: string, orgId: string) {
    // Get task with linked documents
    const task = await prisma.task.findFirst({
      where: { 
        id: taskId,
        list: { board: { project: { orgId } } }
      },
      include: {
        documents: {
          select: { id: true }
        }
      }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    let updatedDocuments = 0;

    // Update each linked document's metadata
    for (const doc of task.documents) {
      try {
        const document = await prisma.document.findUnique({
          where: { id: doc.id }
        });

        if (document) {
          const content = JSON.parse(document.content);
          
          // Update metadata with task status
          content.metadata = content.metadata || {};
          content.metadata.lastTaskUpdate = new Date().toISOString();
          content.metadata.linkedTasksStatus = content.metadata.linkedTasksStatus || [];
          
          // Update or add this task's status
          const taskStatusIndex = content.metadata.linkedTasksStatus.findIndex(
            (ts: any) => ts.taskId === taskId
          );
          
          const taskStatus = {
            taskId,
            status: task.status,
            updatedAt: new Date().toISOString()
          };

          if (taskStatusIndex >= 0) {
            content.metadata.linkedTasksStatus[taskStatusIndex] = taskStatus;
          } else {
            content.metadata.linkedTasksStatus.push(taskStatus);
          }

          await prisma.document.update({
            where: { id: doc.id },
            data: {
              content: JSON.stringify(content)
            }
          });

          updatedDocuments++;
        }
      } catch (error) {
        console.error(`Failed to update document ${doc.id}:`, error);
      }
    }

    return {
      success: true,
      updatedDocuments
    };
  }

  /**
   * Get tasks derived from a specific document
   */
  async getDocumentDerivedTasks(documentId: string, orgId: string) {
    // Verify document belongs to organization
    const document = await prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Find tasks that were created from this document
    const tasks = await prisma.task.findMany({
      where: {
        list: { board: { project: { orgId } } },
        documents: {
          some: {
            id: documentId
          }
        }
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true }
        },
        list: {
          select: { id: true, name: true }
        },
        _count: {
          select: {
            subtasks: true,
            comments: true,
            attachments: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return tasks;
  }

  /**
   * Get board ID for a task
   */
  private async getBoardIdForTask(taskId: string): Promise<string | null> {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        list: {
          include: {
            board: true
          }
        }
      }
    });

    return task?.list.board.id || null;
  }
}

export const taskService = new TaskService();
