import { PrismaClient } from '@prisma/client';

export interface ExportOptions {
  format: 'csv' | 'json';
  includeProjects?: boolean;
  includeBoards?: boolean;
  includeTasks?: boolean;
  includeComments?: boolean;
  includeAttachments?: boolean;
  projectIds?: string[];
  boardIds?: string[];
}

export interface ExportResult {
  data: string;
  filename: string;
  contentType: string;
}

export class ExportService {
  constructor(private prisma: PrismaClient) {}

  async exportOrganizationData(orgId: string, options: ExportOptions): Promise<ExportResult> {
    const data = await this.gatherExportData(orgId, options);
    
    if (options.format === 'csv') {
      return this.generateCSVExport(data, options);
    } else {
      return this.generateJSONExport(data, options);
    }
  }

  private async gatherExportData(orgId: string, options: ExportOptions) {
    const data: any = {
      organization: await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { id: true, name: true, createdAt: true, updatedAt: true }
      }),
      exportedAt: new Date().toISOString(),
      exportOptions: options
    };

    // Get projects with filtering
    if (options.includeProjects !== false) {
      const projectWhere = options.projectIds?.length 
        ? { orgId, id: { in: options.projectIds } }
        : { orgId };

      data.projects = await this.prisma.project.findMany({
        where: projectWhere,
        include: {
          boards: options.includeBoards !== false ? {
            include: {
              lists: {
                include: {
                  tasks: options.includeTasks !== false ? {
                    include: {
                      assignee: { select: { id: true, name: true, email: true } },
                      comments: options.includeComments !== false ? {
                        include: {
                          author: { select: { id: true, name: true, email: true } }
                        }
                      } : false,
                      attachments: options.includeAttachments !== false,
                      customValues: {
                        include: {
                          field: { select: { name: true, type: true } }
                        }
                      },
                      subtasks: {
                        include: {
                          assignee: { select: { id: true, name: true, email: true } }
                        }
                      }
                    }
                  } : false
                }
              }
            }
          } : false
        }
      });
    }

    return data;
  }

  private generateJSONExport(data: any, _options: ExportOptions): ExportResult {
    const timestamp = new Date().toISOString().split('T')[0];
    const orgName = data.organization?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'organization';
    
    return {
      data: JSON.stringify(data, null, 2),
      filename: `${orgName}_export_${timestamp}.json`,
      contentType: 'application/json'
    };
  }

  private generateCSVExport(data: any, _options: ExportOptions): ExportResult {
    const timestamp = new Date().toISOString().split('T')[0];
    const orgName = data.organization?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'organization';

    // For CSV, we'll export tasks as the primary entity with related data flattened
    const tasks = this.flattenTasksForCSV(data);
    
    const fields = [
      'taskId',
      'taskTitle',
      'taskDescription',
      'taskStatus',
      'taskPriority',
      'taskDueDate',
      'taskCreatedAt',
      'taskUpdatedAt',
      'assigneeName',
      'assigneeEmail',
      'projectName',
      'boardName',
      'listName',
      'parentTaskTitle',
      'customFields',
      'commentCount',
      'attachmentCount'
    ];

    const csvData = this.convertToCSV(tasks, fields);

    return {
      data: csvData,
      filename: `${orgName}_tasks_export_${timestamp}.csv`,
      contentType: 'text/csv'
    };
  }

  private flattenTasksForCSV(data: any): any[] {
    const tasks: any[] = [];

    if (!data.projects) return tasks;

    for (const project of data.projects) {
      if (!project.boards) continue;

      for (const board of project.boards) {
        if (!board.lists) continue;

        for (const list of board.lists) {
          if (!list.tasks) continue;

          for (const task of list.tasks) {
            const customFields = task.customValues?.map((cv: any) => 
              `${cv.field.name}: ${cv.value}`
            ).join('; ') || '';

            tasks.push({
              taskId: task.id,
              taskTitle: task.title,
              taskDescription: task.description || '',
              taskStatus: task.status,
              taskPriority: task.priority,
              taskDueDate: task.dueDate || '',
              taskCreatedAt: task.createdAt,
              taskUpdatedAt: task.updatedAt,
              assigneeName: task.assignee?.name || '',
              assigneeEmail: task.assignee?.email || '',
              projectName: project.name,
              boardName: board.name,
              listName: list.name,
              parentTaskTitle: task.parent?.title || '',
              customFields,
              commentCount: task.comments?.length || 0,
              attachmentCount: task.attachments?.length || 0
            });

            // Add subtasks as separate rows
            if (task.subtasks) {
              for (const subtask of task.subtasks) {
                tasks.push({
                  taskId: subtask.id,
                  taskTitle: subtask.title,
                  taskDescription: subtask.description || '',
                  taskStatus: subtask.status,
                  taskPriority: subtask.priority,
                  taskDueDate: subtask.dueDate || '',
                  taskCreatedAt: subtask.createdAt,
                  taskUpdatedAt: subtask.updatedAt,
                  assigneeName: subtask.assignee?.name || '',
                  assigneeEmail: subtask.assignee?.email || '',
                  projectName: project.name,
                  boardName: board.name,
                  listName: list.name,
                  parentTaskTitle: task.title,
                  customFields: '',
                  commentCount: 0,
                  attachmentCount: 0
                });
              }
            }
          }
        }
      }
    }

    return tasks;
  }

  private convertToCSV(data: any[], fields: string[]): string {
    const header = fields.join(',');
    const rows = data.map(row => 
      fields.map(field => {
        const value = row[field] || '';
        // Escape commas and quotes in CSV values
        if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }).join(',')
    );
    return [header, ...rows].join('\n');
  }

  async createExportJob(orgId: string, userId: string, _options: ExportOptions): Promise<string> {
    // For now, we'll process exports synchronously
    // In a production system, this would create a background job
    const jobId = `export_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    
    // Store job metadata (in a real system, this would go to a job queue)
    console.log(`Created export job ${jobId} for org ${orgId} by user ${userId}`);
    
    return jobId;
  }

  async getExportJobStatus(_jobId: string): Promise<{ status: string; progress?: number; error?: string }> {
    // Mock implementation - in production this would check actual job status
    return {
      status: 'completed',
      progress: 100
    };
  }
}
