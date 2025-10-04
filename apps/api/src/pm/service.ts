import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../documents/service';

const prisma = new PrismaClient();

export interface ProductMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
}

export interface Epic {
  id: string;
  title: string;
  description?: string;
  status: string;
  progress: number;
  stories: Story[];
  stakeholders: string[];
  projectId: string;
  priority: string;
}

export interface Story {
  id: string;
  title: string;
  status: string;
  points: number;
  tasks: Task[];
  epicId: string;
}

export interface Task {
  id: string;
  title: string;
  status: string;
  assignee?: string;
  priority: string;
  storyId?: string;
}

export interface StakeholderUpdate {
  id: string;
  stakeholder: string;
  lastUpdate: string;
  status: 'pending' | 'sent' | 'acknowledged';
  content?: string;
}

export class PMService {
  private documentService = new DocumentService();

  async getProductMetrics(orgId: string): Promise<ProductMetric[]> {
    // Get various product metrics
    const [
      totalTasks,
      completedTasks,
      activeProjects,
      overdueItems,
      previousPeriodTasks,
      previousCompletedTasks
    ] = await Promise.all([
      prisma.task.count({
        where: {
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: 'DONE',
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.project.count({
        where: { orgId }
      }),
      prisma.task.count({
        where: {
          dueDate: { lt: new Date() },
          status: { not: 'DONE' },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      // Previous period metrics for trend calculation
      prisma.task.count({
        where: {
          createdAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30 days ago
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: 'DONE',
          updatedAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      })
    ]);

    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    const previousCompletionRate = previousPeriodTasks > 0 ? 
      (previousCompletedTasks / previousPeriodTasks) * 100 : 0;

    return [
      {
        id: 'total-features',
        name: 'Total Features',
        value: totalTasks,
        change: previousPeriodTasks > 0 ? 
          ((totalTasks - previousPeriodTasks) / previousPeriodTasks) * 100 : 0,
        trend: totalTasks > previousPeriodTasks ? 'up' : 
               totalTasks < previousPeriodTasks ? 'down' : 'stable'
      },
      {
        id: 'completion-rate',
        name: 'Completion Rate',
        value: Math.round(completionRate),
        change: completionRate - previousCompletionRate,
        trend: completionRate > previousCompletionRate ? 'up' : 
               completionRate < previousCompletionRate ? 'down' : 'stable'
      },
      {
        id: 'active-projects',
        name: 'Active Projects',
        value: activeProjects,
        change: 0, // Would need historical data
        trend: 'stable'
      },
      {
        id: 'overdue-items',
        name: 'Overdue Items',
        value: overdueItems,
        change: 0, // Would need historical data
        trend: overdueItems > 0 ? 'down' : 'stable' // Fewer overdue is better
      }
    ];
  }

  async getEpicsHierarchy(orgId: string): Promise<Epic[]> {
    // Get tasks that represent epics (parent tasks with subtasks)
    const epics = await prisma.task.findMany({
      where: {
        parentId: null, // Top-level tasks (epics)
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        subtasks: {
          include: {
            subtasks: true, // Tasks under stories
            assignee: true
          }
        },
        list: {
          include: {
            board: {
              include: {
                project: true
              }
            }
          }
        },
        assignee: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return epics.map(epic => {
      const stories = epic.subtasks.filter(task => task.subtasks.length > 0);
      const directTasks = epic.subtasks.filter(task => task.subtasks.length === 0);
      
      // Calculate progress
      const allTasks = [...directTasks, ...stories.flatMap(story => story.subtasks)];
      const completedTasks = allTasks.filter(task => task.status === 'DONE');
      const progress = allTasks.length > 0 ? 
        Math.round((completedTasks.length / allTasks.length) * 100) : 0;

      return {
        id: epic.id,
        title: epic.title,
        description: epic.description || undefined,
        status: epic.status.toLowerCase(),
        progress,
        projectId: epic.list.board.project.id,
        priority: epic.priority,
        stories: stories.map(story => ({
          id: story.id,
          title: story.title,
          status: story.status.toLowerCase(),
          points: story.subtasks.length, // Using task count as story points
          epicId: epic.id,
          tasks: story.subtasks.map(task => ({
            id: task.id,
            title: task.title,
            status: task.status.toLowerCase(),
            assignee: task.assignee?.name,
            priority: task.priority,
            storyId: story.id
          }))
        })),
        stakeholders: [epic.assignee?.name].filter(Boolean) as string[]
      };
    });
  }

  async createEpic(orgId: string, data: {
    title: string;
    description?: string;
    projectId: string;
    stakeholders?: string[];
    priority: string;
  }): Promise<Epic> {
    // Find the backlog list in the project
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, orgId },
      include: {
        boards: {
          include: {
            lists: true
          }
        }
      }
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const backlogList = project.boards[0]?.lists.find(list => 
      list.name.toLowerCase().includes('backlog') || 
      list.name.toLowerCase().includes('todo')
    );

    if (!backlogList) {
      throw new Error('No backlog list found in project');
    }

    // Get the next position
    const lastTask = await prisma.task.findFirst({
      where: { listId: backlogList.id },
      orderBy: { position: 'desc' }
    });

    const epic = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        listId: backlogList.id,
        priority: data.priority as any,
        position: (lastTask?.position || 0) + 1,
        status: 'TODO'
      },
      include: {
        subtasks: {
          include: {
            subtasks: true,
            assignee: true
          }
        },
        assignee: true
      }
    });

    return {
      id: epic.id,
      title: epic.title,
      description: epic.description || undefined,
      status: epic.status.toLowerCase(),
      progress: 0,
      projectId: data.projectId,
      priority: epic.priority,
      stories: [],
      stakeholders: data.stakeholders || []
    };
  }

  async getStakeholderUpdates(orgId: string): Promise<StakeholderUpdate[]> {
    // This would typically come from a dedicated stakeholder updates table
    // For now, we'll simulate with recent project activity
    const recentActivity = await prisma.auditLog.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        user: true
      }
    });

    // Group by user and create stakeholder updates
    const stakeholderMap = new Map<string, StakeholderUpdate>();
    
    recentActivity.forEach(activity => {
      if (!stakeholderMap.has(activity.user.id)) {
        stakeholderMap.set(activity.user.id, {
          id: activity.user.id,
          stakeholder: activity.user.name,
          lastUpdate: activity.createdAt.toISOString(),
          status: 'pending' as const,
          content: `Recent activity: ${activity.action}`
        });
      }
    });

    return Array.from(stakeholderMap.values());
  }

  async sendStakeholderUpdate(orgId: string, updateId: string, userId: string): Promise<{ success: boolean }> {
    // In a real implementation, this would send emails or notifications
    // For now, we'll just log the action
    await prisma.auditLog.create({
      data: {
        action: 'STAKEHOLDER_UPDATE_SENT',
        entityType: 'StakeholderUpdate',
        entityId: updateId,
        userId,
        orgId,
        changes: {
          recipient: updateId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async getProductRoadmap(orgId: string) {
    const projects = await prisma.project.findMany({
      where: { orgId },
      include: {
        boards: {
          include: {
            lists: {
              include: {
                tasks: {
                  where: { parentId: null }, // Only epics
                  include: {
                    subtasks: true
                  }
                }
              }
            }
          }
        }
      }
    });

    return projects.map(project => ({
      id: project.id,
      name: project.name,
      description: project.description,
      epics: project.boards.flatMap(board =>
        board.lists.flatMap(list =>
          list.tasks.map(task => ({
            id: task.id,
            title: task.title,
            status: task.status,
            progress: task.subtasks.length > 0 ? 
              Math.round((task.subtasks.filter(t => t.status === 'DONE').length / task.subtasks.length) * 100) : 0,
            dueDate: task.dueDate
          }))
        )
      )
    }));
  }

  async generatePRDFromEpic(orgId: string, userId: string, data: {
    epicId: string;
    templateId?: string;
    includeStories: boolean;
    includeTasks: boolean;
  }) {
    const epic = await prisma.task.findFirst({
      where: {
        id: data.epicId,
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        subtasks: {
          include: {
            subtasks: true,
            assignee: true
          }
        },
        list: {
          include: {
            board: {
              include: {
                project: true
              }
            }
          }
        }
      }
    });

    if (!epic) {
      throw new Error('Epic not found');
    }

    // Generate PRD content from epic data
    const prdContent = {
      title: `PRD: ${epic.title}`,
      sections: [
        {
          title: 'Overview',
          content: epic.description || 'Product requirements document generated from epic.'
        },
        {
          title: 'User Stories',
          content: data.includeStories ? 
            epic.subtasks.map(story => `- ${story.title}`).join('\n') :
            'User stories to be defined.'
        },
        {
          title: 'Acceptance Criteria',
          content: data.includeTasks ?
            epic.subtasks.flatMap(story => 
              story.subtasks.map(task => `- ${task.title}`)
            ).join('\n') :
            'Acceptance criteria to be defined.'
        },
        {
          title: 'Technical Requirements',
          content: 'Technical requirements to be defined based on user stories.'
        }
      ]
    };

    // Create the document
    const document = await this.documentService.createDocument(orgId, userId, {
      title: prdContent.title,
      type: 'PRD',
      content: prdContent,
      projectId: epic.list.board.project.id,
      templateId: data.templateId
    });

    return document;
  }

  async getPMAnalytics(orgId: string) {
    const [
      velocityData,
      burndownData,
      featureHealth
    ] = await Promise.all([
      this.getVelocityMetrics(orgId),
      this.getBurndownData(orgId),
      this.getFeatureHealth(orgId)
    ]);

    return {
      velocity: velocityData,
      burndown: burndownData,
      featureHealth
    };
  }

  private async getVelocityMetrics(orgId: string) {
    // Calculate team velocity over the last 6 sprints/periods
    const periods = [];
    const now = new Date();
    
    for (let i = 0; i < 6; i++) {
      const periodStart = new Date(now.getTime() - (i + 1) * 14 * 24 * 60 * 60 * 1000); // 2 weeks
      const periodEnd = new Date(now.getTime() - i * 14 * 24 * 60 * 60 * 1000);
      
      const completedTasks = await prisma.task.count({
        where: {
          status: 'DONE',
          updatedAt: {
            gte: periodStart,
            lt: periodEnd
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      });

      periods.unshift({
        period: `Sprint ${6 - i}`,
        completed: completedTasks,
        date: periodEnd.toISOString().split('T')[0]
      });
    }

    return periods;
  }

  private async getBurndownData(orgId: string) {
    // Get current sprint/period burndown
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const totalTasks = await prisma.task.count({
      where: {
        createdAt: { gte: thirtyDaysAgo },
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });

    const completedByDay = [];
    for (let i = 0; i < 30; i++) {
      const day = new Date(thirtyDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const completed = await prisma.task.count({
        where: {
          status: 'DONE',
          updatedAt: { lte: day },
          createdAt: { gte: thirtyDaysAgo },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      });

      completedByDay.push({
        date: day.toISOString().split('T')[0],
        remaining: totalTasks - completed,
        ideal: Math.max(0, totalTasks - (totalTasks / 30) * (i + 1))
      });
    }

    return completedByDay;
  }

  private async getFeatureHealth(orgId: string) {
    const features = await prisma.task.findMany({
      where: {
        parentId: null, // Epics/Features
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        subtasks: true
      }
    });

    return features.map(feature => {
      const totalSubtasks = feature.subtasks.length;
      const completedSubtasks = feature.subtasks.filter(t => t.status === 'DONE').length;
      const progress = totalSubtasks > 0 ? (completedSubtasks / totalSubtasks) * 100 : 0;
      
      let health: 'healthy' | 'at-risk' | 'blocked' = 'healthy';
      if (progress < 25) health = 'blocked';
      else if (progress < 75) health = 'at-risk';

      return {
        id: feature.id,
        title: feature.title,
        progress: Math.round(progress),
        health,
        dueDate: feature.dueDate,
        subtaskCount: totalSubtasks
      };
    });
  }
}
