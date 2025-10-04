import { PrismaClient } from '@prisma/client';
import type {
  CreateDocument,
  UpdateDocument,
  GenerateFromTranscript,
  DocumentQuery,
  DocumentContent,
  DocumentExport,
  CreateVersion,
  BulkDocument
} from './validation';
import type { ExtractedTranscriptData } from '@autobotz-pm/types';
import { trackDocumentGeneration } from '../middleware/performance-monitoring';
import { progressTracker } from '../services/progress-tracker';

export class DocumentService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new document
   */
  async createDocument(
    data: CreateDocument,
    authorId: string,
    orgId: string
  ) {
    // Validate template and project if provided
    if (data.templateId) {
      const template = await this.prisma.documentTemplate.findFirst({
        where: { id: data.templateId, orgId }
      });
      if (!template) {
        throw new Error('Template not found');
      }
    }

    if (data.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: data.projectId, orgId }
      });
      if (!project) {
        throw new Error('Project not found');
      }
    }

    const document = await this.prisma.document.create({
      data: {
        title: data.title,
        type: data.type,
        content: data.content || JSON.stringify({ sections: [], metadata: {} }),
        status: data.status,
        templateId: data.templateId,
        projectId: data.projectId,
        authorId,
        orgId,
        version: 1,
      },
      include: {
        author: {
          select: { id: true, name: true, email: true }
        },
        template: {
          select: { id: true, name: true, type: true }
        },
        project: {
          select: { id: true, name: true }
        },
        versions: {
          orderBy: { version: 'desc' },
          take: 5,
          include: {
            author: {
              select: { id: true, name: true, email: true }
            }
          }
        }
      }
    });

    // Create initial version
    await this.prisma.documentVersion.create({
      data: {
        documentId: document.id,
        version: 1,
        content: document.content,
        changes: 'Initial version',
        createdBy: authorId,
      }
    });

    return {
      ...document,
      content: JSON.parse(document.content),
    };
  }

  /**
   * Generate document from meeting transcript
   */
  async generateFromTranscript(
    data: GenerateFromTranscript,
    authorId: string,
    orgId: string
  ) {
    // Get transcript with extracted data
    const transcript = await this.prisma.meetingTranscript.findFirst({
      where: { id: data.transcriptId, orgId }
    });

    if (!transcript) {
      throw new Error('Transcript not found');
    }

    const extractedData: ExtractedTranscriptData = JSON.parse(transcript.extractedData);

    // Get template if provided
    let template = null;
    if (data.templateId) {
      template = await this.prisma.documentTemplate.findFirst({
        where: { id: data.templateId, orgId, type: data.documentType }
      });
      if (!template) {
        throw new Error('Template not found or type mismatch');
      }
    }

    // Generate document content based on type and extracted data
    const documentContent = await this.generateDocumentContent(
      data.documentType,
      extractedData,
      template
    );

    // Create the document
    const document = await this.createDocument(
      {
        title: data.title,
        type: data.documentType,
        content: JSON.stringify(documentContent),
        status: 'DRAFT',
        templateId: data.templateId,
        projectId: data.projectId,
      },
      authorId,
      orgId
    );

    // Link transcript to document
    await this.prisma.meetingTranscript.update({
      where: { id: data.transcriptId },
      data: { documentId: document.id }
    });

    // Generate tasks if requested
    if (data.generateTasks && data.projectId) {
      await this.generateTasksFromDocument(document.id, data.projectId, orgId);
    }

    return document;
  }

  /**
   * Get document by ID
   */
  async getDocument(id: string, orgId: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, orgId },
      include: {
        author: {
          select: { id: true, name: true, email: true }
        },
        template: {
          select: { id: true, name: true, type: true }
        },
        project: {
          select: { id: true, name: true }
        },
        versions: {
          orderBy: { version: 'desc' },
          take: 10,
          include: {
            author: {
              select: { id: true, name: true, email: true }
            }
          }
        },
        tasks: {
          select: { id: true, title: true, status: true, priority: true }
        },
        meetingTranscripts: {
          select: { id: true, filename: true, createdAt: true }
        }
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    return {
      ...document,
      content: JSON.parse(document.content),
    };
  }

  /**
   * List documents with filtering and pagination
   */
  async listDocuments(query: DocumentQuery, orgId: string) {
    const { page, limit, search, type, status, projectId, authorId, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: any = { orgId };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (type) where.type = type;
    if (status) where.status = status;
    if (projectId) where.projectId = projectId;
    if (authorId) where.authorId = authorId;

    const [documents, total] = await Promise.all([
      this.prisma.document.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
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
              tasks: true,
              meetingTranscripts: true
            }
          }
        }
      }),
      this.prisma.document.count({ where })
    ]);

    return {
      data: documents.map(doc => ({
        ...doc,
        content: JSON.parse(doc.content),
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + documents.length < total,
      }
    };
  }

  /**
   * Update document
   */
  async updateDocument(
    id: string,
    data: UpdateDocument,
    userId: string,
    orgId: string
  ) {
    const existingDoc = await this.prisma.document.findFirst({
      where: { id, orgId }
    });

    if (!existingDoc) {
      throw new Error('Document not found');
    }

    const updateData: any = {};
    if (data.title) updateData.title = data.title;
    if (data.type) updateData.type = data.type;
    if (data.content) updateData.content = data.content;
    if (data.status) updateData.status = data.status;
    if (data.templateId !== undefined) updateData.templateId = data.templateId;
    if (data.projectId !== undefined) updateData.projectId = data.projectId;

    // Increment version if content changed
    if (data.content && data.content !== existingDoc.content) {
      updateData.version = existingDoc.version + 1;
    }

    const document = await this.prisma.document.update({
      where: { id },
      data: updateData,
      include: {
        author: {
          select: { id: true, name: true, email: true }
        },
        template: {
          select: { id: true, name: true, type: true }
        },
        project: {
          select: { id: true, name: true }
        }
      }
    });

    // Create new version if content changed
    if (data.content && data.content !== existingDoc.content) {
      await this.prisma.documentVersion.create({
        data: {
          documentId: id,
          version: document.version,
          content: document.content,
          changes: 'Document updated',
          createdBy: userId,
        }
      });
    }

    return {
      ...document,
      content: JSON.parse(document.content),
    };
  }

  /**
   * Delete document
   */
  async deleteDocument(id: string, orgId: string) {
    const result = await this.prisma.document.deleteMany({
      where: { id, orgId }
    });

    if (result.count === 0) {
      throw new Error('Document not found or access denied');
    }

    return { success: true };
  }

  /**
   * Create document version with audit trail
   */
  async createVersion(
    documentId: string,
    data: CreateVersion,
    userId: string,
    orgId: string
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    const newVersion = document.version + 1;

    // Use transaction to ensure consistency
    const result = await this.prisma.$transaction(async (tx) => {
      // Update document version
      const updatedDocument = await tx.document.update({
        where: { id: documentId },
        data: { 
          version: newVersion,
          updatedAt: new Date()
        }
      });

      // Create version record
      const version = await tx.documentVersion.create({
        data: {
          documentId,
          version: newVersion,
          content: document.content,
          changes: data.changes,
          createdBy: userId,
        },
        include: {
          author: {
            select: { id: true, name: true, email: true }
          }
        }
      });

      // Create audit log entry
      await tx.auditLog.create({
        data: {
          action: 'DOCUMENT_VERSION_CREATED',
          entityType: 'Document',
          entityId: documentId,
          changes: JSON.stringify({
            previousVersion: document.version,
            newVersion: newVersion,
            changes: data.changes
          }),
          userId,
          orgId,
          metadata: JSON.stringify({
            documentTitle: document.title,
            documentType: document.type
          })
        }
      });

      return version;
    });

    return result;
  }

  /**
   * Export document
   */
  async exportDocument(
    id: string,
    format: DocumentExport,
    orgId: string
  ) {
    const document = await this.getDocument(id, orgId);

    // In a real implementation, this would generate actual files
    // For now, return the document data in the requested format structure
    const exportData = {
      document,
      format: format.format,
      exportedAt: new Date().toISOString(),
      metadata: format.includeMetadata ? {
        author: document.author.name,
        created: document.createdAt,
        updated: document.updatedAt,
        version: document.version,
        type: document.type,
        status: document.status,
      } : undefined,
      versionHistory: format.includeVersionHistory ? document.versions : undefined,
    };

    return exportData;
  }

  /**
   * Link document to tasks
   */
  async linkDocumentToTasks(
    documentId: string,
    taskIds: string[],
    orgId: string
  ) {
    // Verify document belongs to organization
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Verify all tasks belong to organization
    const tasks = await this.prisma.task.findMany({
      where: {
        id: { in: taskIds },
        list: { board: { project: { orgId } } }
      }
    });

    if (tasks.length !== taskIds.length) {
      throw new Error('Some tasks not found or access denied');
    }

    // Link document to tasks
    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        tasks: {
          connect: taskIds.map(id => ({ id }))
        }
      }
    });

    return {
      success: true,
      linkedTasks: tasks.length,
      message: `Document linked to ${tasks.length} tasks`
    };
  }

  /**
   * Unlink document from tasks
   */
  async unlinkDocumentFromTasks(
    documentId: string,
    taskIds: string[],
    orgId: string
  ) {
    // Verify document belongs to organization
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Unlink document from tasks
    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        tasks: {
          disconnect: taskIds.map(id => ({ id }))
        }
      }
    });

    return {
      success: true,
      unlinkedTasks: taskIds.length,
      message: `Document unlinked from ${taskIds.length} tasks`
    };
  }

  /**
   * Get tasks linked to a document
   */
  async getDocumentTasks(documentId: string, orgId: string) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId },
      include: {
        tasks: {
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
            _count: {
              select: {
                subtasks: true,
                comments: true,
                attachments: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    return document.tasks;
  }

  /**
   * Extract tasks from document sections and create them with automatic Kanban integration
   */
  async extractAndCreateTasks(
    documentId: string,
    projectId: string,
    sectionIds: string[] = [],
    orgId: string,
    userId: string
  ) {
    const document = await this.getDocument(documentId, orgId);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, orgId },
      include: { 
        boards: { 
          include: { 
            lists: { orderBy: { position: 'asc' } } 
          } 
        } 
      }
    });

    if (!project || !project.boards.length) {
      throw new Error('Project or board not found');
    }

    const board = project.boards[0];
    
    // Smart list selection - prefer backlog, todo, or first list
    const targetList = board.lists.find(l => 
      l.name.toLowerCase().includes('backlog') ||
      l.name.toLowerCase().includes('todo') ||
      l.name.toLowerCase().includes('to do')
    ) || board.lists[0];

    if (!targetList) {
      throw new Error('No suitable list found for task creation');
    }

    // Filter sections if specific section IDs provided
    const sectionsToProcess = sectionIds.length > 0 
      ? document.content.sections.filter(s => sectionIds.includes(s.id))
      : document.content.sections;

    const extractedTasks = this.extractTasksFromSections(sectionsToProcess);
    
    if (extractedTasks.length === 0) {
      return {
        success: true,
        createdTasks: [],
        totalTasks: 0,
        message: 'No actionable tasks found in document sections'
      };
    }

    // Get current max position in the target list
    const maxPosition = await this.prisma.task.findFirst({
      where: { listId: targetList.id },
      orderBy: { position: 'desc' },
      select: { position: true }
    });

    const startPosition = (maxPosition?.position || 0) + 1;
    const createdTasks = [];

    // Use transaction for consistency
    const result = await this.prisma.$transaction(async (tx) => {
      // Create tasks in the board
      for (let i = 0; i < extractedTasks.length; i++) {
        const taskData = extractedTasks[i];
        const task = await tx.task.create({
          data: {
            title: taskData.title,
            description: taskData.description,
            status: 'TODO',
            priority: taskData.priority,
            listId: targetList.id,
            position: startPosition + i,
            // Add metadata linking back to document section
            metadata: JSON.stringify({
              sourceDocument: documentId,
              sourceSection: taskData.sectionId,
              extractedAt: new Date().toISOString(),
              extractionMethod: 'ai_document_analysis'
            })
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

        createdTasks.push(task);
      }

      // Link document to created tasks (many-to-many relationship)
      if (createdTasks.length > 0) {
        await tx.document.update({
          where: { id: documentId },
          data: {
            tasks: {
              connect: createdTasks.map(task => ({ id: task.id }))
            }
          }
        });
      }

      // Create audit log entry
      await tx.auditLog.create({
        data: {
          action: 'DOCUMENT_TASKS_EXTRACTED',
          entityType: 'Document',
          entityId: documentId,
          changes: JSON.stringify({
            tasksCreated: createdTasks.length,
            targetList: targetList.name,
            targetBoard: board.name,
            sectionsProcessed: sectionsToProcess.length
          }),
          userId,
          orgId,
          metadata: JSON.stringify({
            documentTitle: document.title,
            projectName: project.name,
            taskTitles: createdTasks.map(t => t.title)
          })
        }
      });

      return createdTasks;
    });

    return {
      success: true,
      createdTasks: result,
      totalTasks: result.length,
      targetList: {
        id: targetList.id,
        name: targetList.name
      },
      targetBoard: {
        id: board.id,
        name: board.name
      },
      message: `Created ${result.length} tasks from document sections in ${targetList.name} list`
    };
  }

  /**
   * Sync task progress with document sections
   */
  async syncTaskProgress(documentId: string, orgId: string) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, orgId },
      include: {
        tasks: {
          include: {
            list: {
              select: { name: true }
            }
          }
        }
      }
    });

    if (!document) {
      throw new Error('Document not found');
    }

    // Calculate progress statistics
    const totalTasks = document.tasks.length;
    const completedTasks = document.tasks.filter(t => t.status === 'DONE').length;
    const inProgressTasks = document.tasks.filter(t => t.status === 'IN_PROGRESS').length;
    const blockedTasks = document.tasks.filter(t => t.status === 'BLOCKED').length;

    const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Update document content with progress information
    const content = JSON.parse(document.content);
    content.metadata = {
      ...content.metadata,
      taskProgress: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        blocked: blockedTasks,
        percentage: progressPercentage,
        lastUpdated: new Date().toISOString()
      }
    };

    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        content: JSON.stringify(content)
      }
    });

    return {
      success: true,
      progress: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        blocked: blockedTasks,
        percentage: progressPercentage
      }
    };
  }

  /**
   * Get document sections that can be converted to tasks
   */
  async getTaskableDocumentSections(documentId: string, orgId: string) {
    const document = await this.getDocument(documentId, orgId);
    
    const taskableSections = document.content.sections.filter(section => {
      const title = section.title.toLowerCase();
      const content = section.content.toLowerCase();
      
      // Look for sections that contain actionable items
      return (
        title.includes('action') ||
        title.includes('next steps') ||
        title.includes('requirements') ||
        title.includes('tasks') ||
        title.includes('deliverables') ||
        content.includes('implement') ||
        content.includes('develop') ||
        content.includes('create') ||
        content.includes('build') ||
        content.includes('design')
      );
    });

    // Extract potential tasks from each section
    const sectionsWithTasks = taskableSections.map(section => ({
      ...section,
      potentialTasks: this.extractTasksFromSections([section])
    }));

    return {
      success: true,
      taskableSections: sectionsWithTasks,
      totalSections: sectionsWithTasks.length,
      totalPotentialTasks: sectionsWithTasks.reduce((sum, section) => sum + section.potentialTasks.length, 0)
    };
  }

  /**
   * Bulk operations on documents
   */
  async bulkOperation(
    data: BulkDocument,
    userId: string,
    orgId: string
  ) {
    const { documentIds, operation } = data;

    // Verify all documents belong to the organization
    const documents = await this.prisma.document.findMany({
      where: {
        id: { in: documentIds },
        orgId
      }
    });

    if (documents.length !== documentIds.length) {
      throw new Error('Some documents not found or access denied');
    }

    const result: any = { success: true, processed: documents.length };

    switch (operation) {
      case 'delete':
        await this.prisma.document.deleteMany({
          where: {
            id: { in: documentIds },
            orgId
          }
        });
        result.message = `${documents.length} documents deleted`;
        break;

      case 'archive':
        await this.prisma.document.updateMany({
          where: {
            id: { in: documentIds },
            orgId
          },
          data: { status: 'ARCHIVED' }
        });
        result.message = `${documents.length} documents archived`;
        break;

      case 'publish':
        await this.prisma.document.updateMany({
          where: {
            id: { in: documentIds },
            orgId
          },
          data: { status: 'PUBLISHED' }
        });
        result.message = `${documents.length} documents published`;
        break;

      case 'export':
        // In a real implementation, this would create a zip file with all documents
        result.exportData = documents.map(doc => ({
          id: doc.id,
          title: doc.title,
          type: doc.type,
          content: JSON.parse(doc.content),
        }));
        result.message = `${documents.length} documents prepared for export`;
        break;
    }

    return result;
  }

  /**
   * Generate document content based on type and extracted data
   */
  private async generateDocumentContent(
    documentType: string,
    extractedData: ExtractedTranscriptData,
    template: any = null
  ): Promise<DocumentContent> {
    const sections: any[] = [];
    let sectionOrder = 1;

    // Common sections for all document types
    if (extractedData.stakeholders.length > 0) {
      sections.push({
        id: `section_${sectionOrder}`,
        title: 'Stakeholder Analysis',
        content: this.generateStakeholderContent(extractedData.stakeholders),
        order: sectionOrder++,
        type: 'text'
      });
    }

    // Document type specific sections
    switch (documentType) {
      case 'PDD': // Process Definition Document
        sections.push(
          {
            id: `section_${sectionOrder}`,
            title: 'Process Overview',
            content: this.generateProcessOverview(extractedData),
            order: sectionOrder++,
            type: 'text'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Current State Analysis',
            content: this.generateCurrentStateAnalysis(extractedData),
            order: sectionOrder++,
            type: 'text'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Automation Requirements',
            content: this.generateAutomationRequirements(extractedData.requirements),
            order: sectionOrder++,
            type: 'table'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Process Flow Design',
            content: this.generateProcessFlow(extractedData),
            order: sectionOrder++,
            type: 'text'
          }
        );
        break;

      case 'BRD': // Business Requirements Document
        sections.push(
          {
            id: `section_${sectionOrder}`,
            title: 'Business Objectives',
            content: this.generateBusinessObjectives(extractedData),
            order: sectionOrder++,
            type: 'text'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Functional Requirements',
            content: this.generateFunctionalRequirements(extractedData.requirements),
            order: sectionOrder++,
            type: 'table'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Business Rules',
            content: this.generateBusinessRules(extractedData),
            order: sectionOrder++,
            type: 'list'
          }
        );
        break;

      case 'PRD': // Product Requirements Document
        sections.push(
          {
            id: `section_${sectionOrder}`,
            title: 'Product Vision',
            content: this.generateProductVision(extractedData),
            order: sectionOrder++,
            type: 'text'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'User Stories',
            content: this.generateUserStories(extractedData.requirements),
            order: sectionOrder++,
            type: 'list'
          },
          {
            id: `section_${sectionOrder}`,
            title: 'Feature Specifications',
            content: this.generateFeatureSpecs(extractedData),
            order: sectionOrder++,
            type: 'table'
          }
        );
        break;
    }

    // Common closing sections
    if (extractedData.decisions.length > 0) {
      sections.push({
        id: `section_${sectionOrder}`,
        title: 'Key Decisions',
        content: this.generateDecisionsContent(extractedData.decisions),
        order: sectionOrder++,
        type: 'table'
      });
    }

    if (extractedData.risks.length > 0) {
      sections.push({
        id: `section_${sectionOrder}`,
        title: 'Risk Assessment',
        content: this.generateRiskAssessment(extractedData.risks),
        order: sectionOrder++,
        type: 'table'
      });
    }

    if (extractedData.actionItems.length > 0) {
      sections.push({
        id: `section_${sectionOrder}`,
        title: 'Next Steps',
        content: this.generateNextSteps(extractedData.actionItems),
        order: sectionOrder++,
        type: 'list'
      });
    }

    return {
      sections,
      metadata: {
        stakeholders: extractedData.stakeholders.map(s => s.name),
        requirements: extractedData.requirements.map(r => `${r.id}: ${r.description}`),
        decisions: extractedData.decisions.map(d => `${d.id}: ${d.description}`),
        risks: extractedData.risks.map(r => `${r.id}: ${r.description}`)
      }
    };
  }

  /**
   * Generate tasks from document content
   */
  private async generateTasksFromDocument(
    documentId: string,
    projectId: string,
    orgId: string
  ) {
    const document = await this.getDocument(documentId, orgId);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, orgId },
      include: { boards: { include: { lists: true } } }
    });

    if (!project || !project.boards.length) {
      return; // No board to create tasks in
    }

    const board = project.boards[0];
    const todoList = board.lists.find(l => l.name.toLowerCase().includes('todo')) || board.lists[0];

    if (!todoList) {
      return; // No list to create tasks in
    }

    // Extract actionable items from document content
    const tasks = this.extractTasksFromContent(document.content);

    // Create tasks in the board
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      await this.prisma.task.create({
        data: {
          title: task.title,
          description: task.description,
          status: 'TODO',
          priority: task.priority,
          listId: todoList.id,
          position: i + 1,
        }
      });
    }

    // Link document to tasks (many-to-many relationship)
    const createdTasks = await this.prisma.task.findMany({
      where: { listId: todoList.id },
      orderBy: { createdAt: 'desc' },
      take: tasks.length
    });

    await this.prisma.document.update({
      where: { id: documentId },
      data: {
        tasks: {
          connect: createdTasks.map(task => ({ id: task.id }))
        }
      }
    });
  }

  /**
   * Extract tasks from document content
   */
  private extractTasksFromContent(content: DocumentContent): Array<{
    title: string;
    description: string;
    priority: string;
  }> {
    return this.extractTasksFromSections(content.sections);
  }

  /**
   * Extract tasks from specific document sections with enhanced intelligence
   */
  private extractTasksFromSections(sections: any[]): Array<{
    title: string;
    description: string;
    priority: string;
    sectionId?: string;
    sectionTitle?: string;
  }> {
    const tasks: Array<{ 
      title: string; 
      description: string; 
      priority: string;
      sectionId?: string;
      sectionTitle?: string;
    }> = [];

    sections.forEach(section => {
      const sectionTitle = section.title.toLowerCase();
      const sectionContent = section.body || section.content || '';

      // Look for action items and next steps
      if (sectionTitle.includes('next steps') || 
          sectionTitle.includes('action') ||
          sectionTitle.includes('todo') ||
          sectionTitle.includes('deliverable')) {
        const actionItems = this.extractListItems(sectionContent);

        actionItems.forEach(item => {
          if (item.length > 10) {
            tasks.push({
              title: item.length > 60 ? item.substring(0, 60) + '...' : item,
              description: `${item}\n\nExtracted from: ${section.title}`,
              priority: this.determinePriority(item),
              sectionId: section.id,
              sectionTitle: section.title
            });
          }
        });
      }

      // Look for requirements that can be converted to tasks
      if (sectionTitle.includes('requirement') || 
          sectionTitle.includes('functional') ||
          sectionTitle.includes('specification')) {
        const reqLines = sectionContent.split('\n').filter(line => 
          line.trim().length > 10 && (
            line.includes('SHALL') || 
            line.includes('MUST') || 
            line.includes('SHOULD') ||
            line.toLowerCase().includes('implement') ||
            line.toLowerCase().includes('develop') ||
            line.toLowerCase().includes('create') ||
            line.toLowerCase().includes('build') ||
            line.toLowerCase().includes('design')
          )
        );

        reqLines.forEach(line => {
          const cleanLine = line.replace(/REQ-\d+|HIGH|MEDIUM|LOW|CRITICAL/gi, '').trim();
          if (cleanLine.length > 15) {
            const title = this.extractTaskTitle(cleanLine);
            tasks.push({
              title,
              description: `${cleanLine}\n\nExtracted from: ${section.title}`,
              priority: this.determinePriority(cleanLine),
              sectionId: section.id,
              sectionTitle: section.title
            });
          }
        });
      }

      // Look for implementation details
      if (sectionTitle.includes('implementation') ||
          sectionTitle.includes('development') ||
          sectionTitle.includes('technical')) {
        const implItems = this.extractImplementationTasks(sectionContent);
        
        implItems.forEach(item => {
          tasks.push({
            title: item.title,
            description: `${item.description}\n\nExtracted from: ${section.title}`,
            priority: item.priority,
            sectionId: section.id,
            sectionTitle: section.title
          });
        });
      }

      // Look for acceptance criteria that can become tasks
      if (sectionTitle.includes('acceptance') || 
          sectionTitle.includes('criteria') ||
          sectionTitle.includes('validation')) {
        const criteriaItems = this.extractListItems(sectionContent);
        
        criteriaItems.forEach(item => {
          if (item.length > 15) {
            tasks.push({
              title: `Validate: ${item.length > 50 ? item.substring(0, 50) + '...' : item}`,
              description: `Acceptance Criteria: ${item}\n\nExtracted from: ${section.title}`,
              priority: 'medium',
              sectionId: section.id,
              sectionTitle: section.title
            });
          }
        });
      }
    });

    // Remove duplicates based on similar titles
    return this.deduplicateTasks(tasks);
  }

  /**
   * Extract list items from content (bullets, numbers, etc.)
   */
  private extractListItems(content: string): string[] {
    const items: string[] = [];
    
    // Split by lines and look for list patterns
    const lines = content.split('\n');
    
    lines.forEach(line => {
      const trimmed = line.trim();
      
      // Match various list formats
      const listPatterns = [
        /^[-*•]\s+(.+)$/,           // - item, * item, • item
        /^\d+\.\s+(.+)$/,          // 1. item
        /^[a-zA-Z]\.\s+(.+)$/,     // a. item, A. item
        /^[ivx]+\.\s+(.+)$/i,      // i. item, iv. item
      ];
      
      for (const pattern of listPatterns) {
        const match = trimmed.match(pattern);
        if (match && match[1]) {
          items.push(match[1].trim());
          break;
        }
      }
    });
    
    return items;
  }

  /**
   * Extract implementation tasks from technical content
   */
  private extractImplementationTasks(content: string): Array<{
    title: string;
    description: string;
    priority: string;
  }> {
    const tasks: Array<{ title: string; description: string; priority: string }> = [];
    const lines = content.split('\n');
    
    lines.forEach(line => {
      const trimmed = line.trim().toLowerCase();
      
      // Look for implementation verbs
      const implementationVerbs = [
        'implement', 'develop', 'create', 'build', 'design', 'configure',
        'setup', 'install', 'deploy', 'test', 'validate', 'integrate'
      ];
      
      const hasImplementationVerb = implementationVerbs.some(verb => 
        trimmed.includes(verb)
      );
      
      if (hasImplementationVerb && trimmed.length > 20) {
        const title = this.extractTaskTitle(line);
        tasks.push({
          title,
          description: line.trim(),
          priority: this.determinePriority(line)
        });
      }
    });
    
    return tasks;
  }

  /**
   * Extract a concise task title from a longer description
   */
  private extractTaskTitle(description: string): string {
    // Remove common prefixes and clean up
    let title = description
      .replace(/^(REQ-\d+|WHEN|IF|THE SYSTEM|SYSTEM)\s*/gi, '')
      .replace(/\s+SHALL\s+/gi, ' ')
      .replace(/\s+MUST\s+/gi, ' ')
      .replace(/\s+SHOULD\s+/gi, ' ')
      .trim();
    
    // Take first sentence or first 60 characters
    const firstSentence = title.split('.')[0];
    if (firstSentence.length > 0 && firstSentence.length <= 60) {
      return firstSentence;
    }
    
    return title.length > 60 ? title.substring(0, 60) + '...' : title;
  }

  /**
   * Remove duplicate tasks based on title similarity
   */
  private deduplicateTasks(tasks: Array<{
    title: string;
    description: string;
    priority: string;
    sectionId?: string;
    sectionTitle?: string;
  }>): Array<{
    title: string;
    description: string;
    priority: string;
    sectionId?: string;
    sectionTitle?: string;
  }> {
    const uniqueTasks: typeof tasks = [];
    const seenTitles = new Set<string>();
    
    tasks.forEach(task => {
      const normalizedTitle = task.title.toLowerCase().replace(/[^a-z0-9\s]/g, '');
      
      // Check for similar titles
      let isDuplicate = false;
      for (const seenTitle of seenTitles) {
        if (this.calculateSimilarity(normalizedTitle, seenTitle) > 0.8) {
          isDuplicate = true;
          break;
        }
      }
      
      if (!isDuplicate) {
        uniqueTasks.push(task);
        seenTitles.add(normalizedTitle);
      }
    });
    
    return uniqueTasks;
  }

  /**
   * Calculate similarity between two strings (simple Jaccard similarity)
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.split(/\s+/));
    const words2 = new Set(str2.split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }

  /**
   * Determine task priority based on content
   */
  private determinePriority(content: string): string {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('urgent') || 
        lowerContent.includes('critical') || 
        lowerContent.includes('high') ||
        lowerContent.includes('asap') ||
        lowerContent.includes('immediately')) {
      return 'high';
    }
    
    if (lowerContent.includes('low') || 
        lowerContent.includes('nice to have') ||
        lowerContent.includes('optional')) {
      return 'low';
    }
    
    return 'medium';
  }

  // Content generation helper methods
  private generateStakeholderContent(stakeholders: any[]): string {
    return stakeholders.map(s => 
      `**${s.name}** (${s.role}${s.organization ? `, ${s.organization}` : ''})`
    ).join('\n\n');
  }

  private generateProcessOverview(extractedData: ExtractedTranscriptData): string {
    const overview = extractedData.requirements
      .filter(r => r.category === 'Process Automation')
      .map(r => r.description)
      .join(' ');
    
    return overview || 'Process automation initiative to improve efficiency and reduce manual effort.';
  }

  private generateCurrentStateAnalysis(extractedData: ExtractedTranscriptData): string {
    const issues = extractedData.risks
      .map(r => `- ${r.description}`)
      .join('\n');
    
    return `Current state challenges identified:\n\n${issues}`;
  }

  private generateAutomationRequirements(requirements: any[]): string {
    const automationReqs = requirements.filter(r => 
      r.category === 'Process Automation' || r.description.toLowerCase().includes('automat')
    );

    return automationReqs.map(r => 
      `${r.id} | ${r.description} | ${r.priority} | ${r.source}`
    ).join('\n');
  }

  private generateProcessFlow(extractedData: ExtractedTranscriptData): string {
    return 'Process flow diagram and detailed steps will be defined based on the automation requirements and current state analysis.';
  }

  private generateBusinessObjectives(extractedData: ExtractedTranscriptData): string {
    const objectives = extractedData.decisions
      .map(d => `- ${d.description} (${d.rationale})`)
      .join('\n');
    
    return `Business objectives for this initiative:\n\n${objectives}`;
  }

  private generateFunctionalRequirements(requirements: any[]): string {
    return requirements.map(r => 
      `${r.id} | ${r.description} | ${r.priority} | ${r.category}`
    ).join('\n');
  }

  private generateBusinessRules(extractedData: ExtractedTranscriptData): string {
    const rules = extractedData.decisions
      .map(d => `- ${d.description}`)
      .join('\n');
    
    return rules || '- Business rules will be defined based on stakeholder requirements';
  }

  private generateProductVision(extractedData: ExtractedTranscriptData): string {
    const vision = extractedData.requirements
      .filter(r => r.priority === 'HIGH')
      .map(r => r.description)
      .join(' ');
    
    return vision || 'Product vision to be defined based on user needs and business objectives.';
  }

  private generateUserStories(requirements: any[]): string {
    return requirements.map(r => 
      `- As a user, I want ${r.description.toLowerCase()}, so that I can achieve my goals efficiently.`
    ).join('\n');
  }

  private generateFeatureSpecs(extractedData: ExtractedTranscriptData): string {
    return extractedData.requirements.map(r => 
      `${r.id} | ${r.description} | ${r.priority} | ${r.category}`
    ).join('\n');
  }

  private generateDecisionsContent(decisions: any[]): string {
    return decisions.map(d => 
      `${d.id} | ${d.description} | ${d.decisionMaker} | ${d.rationale}`
    ).join('\n');
  }

  private generateRiskAssessment(risks: any[]): string {
    return risks.map(r => 
      `${r.id} | ${r.description} | ${r.impact} | ${r.probability} | ${r.mitigation || 'TBD'}`
    ).join('\n');
  }

  private generateNextSteps(actionItems: any[]): string {
    return actionItems.map(a => 
      `- ${a.description} (Assigned: ${a.assignee || 'TBD'}, Due: ${a.dueDate || 'TBD'})`
    ).join('\n');
  }
}
