import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../documents/service';

const prisma = new PrismaClient();

export interface ProcessMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
  unit?: string;
}

export interface WorkflowEfficiency {
  id: string;
  processName: string;
  cycleTime: number;
  leadTime: number;
  throughput: number;
  efficiency: number;
  bottlenecks: string[];
  status: 'optimal' | 'needs-attention' | 'critical';
}

export interface ProcessBottleneck {
  id: string;
  process: string;
  stage: string;
  impact: 'low' | 'medium' | 'high';
  waitTime: number;
  frequency: number;
  recommendations: string[];
}

export interface ProcessOptimization {
  id: string;
  process: string;
  currentEfficiency: number;
  proposedEfficiency: number;
  estimatedROI: number;
  implementationEffort: 'low' | 'medium' | 'high';
  recommendations: string[];
  priority: 'low' | 'medium' | 'high';
}

export interface ProcessMap {
  id: string;
  processName: string;
  description?: string;
  steps: ProcessStep[];
  stakeholders: string[];
  createdBy: string;
  createdAt: string;
}

export interface ProcessStep {
  name: string;
  duration: number;
  resources?: string[];
  dependencies?: string[];
}

export class ProcessAnalystService {
  private documentService = new DocumentService();

  async getProcessMetrics(orgId: string): Promise<ProcessMetric[]> {
    const [
      totalProcesses,
      activeProcesses,
      avgCycleTime,
      avgThroughput,
      previousPeriodProcesses,
      previousCycleTime
    ] = await Promise.all([
      // Using boards as processes
      prisma.board.count({
        where: { project: { orgId } }
      }),
      prisma.board.count({
        where: {
          project: { orgId },
          lists: {
            some: {
              tasks: {
                some: {
                  status: 'IN_PROGRESS'
                }
              }
            }
          }
        }
      }),
      this.calculateAverageCycleTime(orgId),
      this.calculateAverageThroughput(orgId),
      // Previous period for trend calculation
      prisma.board.count({
        where: {
          project: { orgId },
          createdAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          }
        }
      }),
      this.calculateAverageCycleTime(orgId, 30) // 30 days ago
    ]);

    return [
      {
        id: 'total-processes',
        name: 'Total Processes',
        value: totalProcesses,
        change: previousPeriodProcesses > 0 ? 
          ((totalProcesses - previousPeriodProcesses) / previousPeriodProcesses) * 100 : 0,
        trend: totalProcesses > previousPeriodProcesses ? 'up' : 
               totalProcesses < previousPeriodProcesses ? 'down' : 'stable'
      },
      {
        id: 'active-processes',
        name: 'Active Processes',
        value: activeProcesses,
        change: 0, // Would need historical data
        trend: 'stable'
      },
      {
        id: 'avg-cycle-time',
        name: 'Avg Cycle Time',
        value: Math.round(avgCycleTime),
        change: previousCycleTime > 0 ? 
          ((avgCycleTime - previousCycleTime) / previousCycleTime) * 100 : 0,
        trend: avgCycleTime < previousCycleTime ? 'up' : // Lower cycle time is better
               avgCycleTime > previousCycleTime ? 'down' : 'stable',
        unit: 'h'
      },
      {
        id: 'avg-throughput',
        name: 'Avg Throughput',
        value: Math.round(avgThroughput),
        change: 0, // Would need historical data
        trend: 'stable',
        unit: '/day'
      }
    ];
  }

  private async calculateAverageCycleTime(orgId: string, daysAgo: number = 0): Promise<number> {
    const cutoffDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    
    const completedTasks = await prisma.task.findMany({
      where: {
        status: 'DONE',
        updatedAt: daysAgo > 0 ? { lt: cutoffDate } : undefined,
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      select: {
        createdAt: true,
        updatedAt: true
      }
    });

    if (completedTasks.length === 0) return 0;

    const totalCycleTime = completedTasks.reduce((sum, task) => {
      const cycleTime = task.updatedAt.getTime() - task.createdAt.getTime();
      return sum + (cycleTime / (1000 * 60 * 60)); // Convert to hours
    }, 0);

    return totalCycleTime / completedTasks.length;
  }

  private async calculateAverageThroughput(orgId: string): Promise<number> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const completedTasks = await prisma.task.count({
      where: {
        status: 'DONE',
        updatedAt: { gte: thirtyDaysAgo },
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });

    return completedTasks / 30; // Tasks per day
  }

  async getWorkflowEfficiency(orgId: string): Promise<WorkflowEfficiency[]> {
    const boards = await prisma.board.findMany({
      where: { project: { orgId } },
      include: {
        lists: {
          include: {
            tasks: {
              include: {
                subtasks: true
              }
            }
          }
        },
        project: true
      }
    });

    return Promise.all(boards.map(async (board) => {
      const allTasks = board.lists.flatMap(list => list.tasks);
      const completedTasks = allTasks.filter(task => task.status === 'DONE');
      const inProgressTasks = allTasks.filter(task => task.status === 'IN_PROGRESS');
      
      // Calculate cycle time for this board
      const cycleTime = await this.calculateBoardCycleTime(board.id);
      const leadTime = cycleTime * 1.2; // Estimate lead time as 20% more than cycle time
      const throughput = await this.calculateBoardThroughput(board.id);
      
      // Calculate efficiency based on completion rate and cycle time
      const completionRate = allTasks.length > 0 ? (completedTasks.length / allTasks.length) * 100 : 0;
      const cycleTimeEfficiency = Math.max(0, 100 - (cycleTime / 24) * 10); // Penalize long cycle times
      const efficiency = Math.round((completionRate + cycleTimeEfficiency) / 2);
      
      // Identify bottlenecks
      const bottlenecks = this.identifyBoardBottlenecks(board);
      
      // Determine status
      let status: 'optimal' | 'needs-attention' | 'critical' = 'optimal';
      if (efficiency < 50 || bottlenecks.length > 3) status = 'critical';
      else if (efficiency < 75 || bottlenecks.length > 1) status = 'needs-attention';

      return {
        id: board.id,
        processName: `${board.project.name} - ${board.name}`,
        cycleTime: Math.round(cycleTime),
        leadTime: Math.round(leadTime),
        throughput: Math.round(throughput),
        efficiency,
        bottlenecks,
        status
      };
    }));
  }

  private async calculateBoardCycleTime(boardId: string): Promise<number> {
    const completedTasks = await prisma.task.findMany({
      where: {
        status: 'DONE',
        list: { boardId }
      },
      select: {
        createdAt: true,
        updatedAt: true
      },
      take: 20 // Last 20 completed tasks
    });

    if (completedTasks.length === 0) return 0;

    const totalCycleTime = completedTasks.reduce((sum, task) => {
      const cycleTime = task.updatedAt.getTime() - task.createdAt.getTime();
      return sum + (cycleTime / (1000 * 60 * 60)); // Convert to hours
    }, 0);

    return totalCycleTime / completedTasks.length;
  }

  private async calculateBoardThroughput(boardId: string): Promise<number> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const completedTasks = await prisma.task.count({
      where: {
        status: 'DONE',
        updatedAt: { gte: thirtyDaysAgo },
        list: { boardId }
      }
    });

    return completedTasks / 30; // Tasks per day
  }

  private identifyBoardBottlenecks(board: any): string[] {
    const bottlenecks: string[] = [];
    
    board.lists.forEach((list: any) => {
      const tasks = list.tasks;
      const inProgressTasks = tasks.filter((task: any) => task.status === 'IN_PROGRESS');
      const blockedTasks = tasks.filter((task: any) => task.status === 'BLOCKED');
      
      // High number of in-progress tasks indicates bottleneck
      if (inProgressTasks.length > 5) {
        bottlenecks.push(`${list.name}: Too many in-progress items`);
      }
      
      // Blocked tasks are clear bottlenecks
      if (blockedTasks.length > 0) {
        bottlenecks.push(`${list.name}: ${blockedTasks.length} blocked items`);
      }
      
      // Tasks with no assignee
      const unassignedTasks = tasks.filter((task: any) => !task.assigneeId);
      if (unassignedTasks.length > 2) {
        bottlenecks.push(`${list.name}: Unassigned tasks`);
      }
    });
    
    return bottlenecks;
  }

  async getProcessBottlenecks(orgId: string): Promise<ProcessBottleneck[]> {
    // Mock data for now - in a real implementation, this would analyze actual process data
    return [
      {
        id: 'bottleneck1',
        process: 'User Onboarding',
        stage: 'Account Verification',
        impact: 'high',
        waitTime: 24,
        frequency: 15,
        recommendations: [
          'Implement automated verification',
          'Add self-service verification options',
          'Increase verification team capacity'
        ]
      },
      {
        id: 'bottleneck2',
        process: 'Feature Development',
        stage: 'Code Review',
        impact: 'medium',
        waitTime: 8,
        frequency: 25,
        recommendations: [
          'Add more senior reviewers',
          'Implement automated code quality checks',
          'Create review guidelines and templates'
        ]
      },
      {
        id: 'bottleneck3',
        process: 'Bug Resolution',
        stage: 'Testing',
        impact: 'medium',
        waitTime: 12,
        frequency: 20,
        recommendations: [
          'Expand QA team',
          'Implement automated testing',
          'Create better bug reproduction steps'
        ]
      },
      {
        id: 'bottleneck4',
        process: 'Customer Support',
        stage: 'Escalation Handling',
        impact: 'low',
        waitTime: 4,
        frequency: 8,
        recommendations: [
          'Create escalation playbooks',
          'Train more staff on complex issues',
          'Implement better ticket routing'
        ]
      }
    ];
  }

  async getProcessOptimizations(orgId: string): Promise<ProcessOptimization[]> {
    // Mock data for now - in a real implementation, this would analyze processes and suggest optimizations
    return [
      {
        id: 'opt1',
        process: 'User Onboarding',
        currentEfficiency: 65,
        proposedEfficiency: 85,
        estimatedROI: 125000,
        implementationEffort: 'medium',
        priority: 'high',
        recommendations: [
          'Automate document verification',
          'Implement progressive onboarding',
          'Add onboarding progress tracking',
          'Create self-service help center'
        ]
      },
      {
        id: 'opt2',
        process: 'Feature Development',
        currentEfficiency: 72,
        proposedEfficiency: 88,
        estimatedROI: 200000,
        implementationEffort: 'high',
        priority: 'high',
        recommendations: [
          'Implement CI/CD pipeline',
          'Add automated testing suite',
          'Create feature flag system',
          'Standardize development workflows'
        ]
      },
      {
        id: 'opt3',
        process: 'Customer Support',
        currentEfficiency: 78,
        proposedEfficiency: 90,
        estimatedROI: 75000,
        implementationEffort: 'low',
        priority: 'medium',
        recommendations: [
          'Implement chatbot for common queries',
          'Create knowledge base',
          'Add ticket auto-routing',
          'Implement customer satisfaction tracking'
        ]
      },
      {
        id: 'opt4',
        process: 'Data Processing',
        currentEfficiency: 55,
        proposedEfficiency: 82,
        estimatedROI: 150000,
        implementationEffort: 'medium',
        priority: 'medium',
        recommendations: [
          'Implement data pipeline automation',
          'Add data quality monitoring',
          'Create data processing templates',
          'Implement parallel processing'
        ]
      }
    ];
  }

  async implementOptimization(orgId: string, optimizationId: string, userId: string): Promise<{ success: boolean }> {
    // Log the optimization implementation
    await prisma.auditLog.create({
      data: {
        action: 'OPTIMIZATION_IMPLEMENTED',
        entityType: 'ProcessOptimization',
        entityId: optimizationId,
        userId,
        orgId,
        changes: {
          status: 'implemented',
          implementedBy: userId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async createProcessMap(orgId: string, userId: string, data: {
    processName: string;
    description?: string;
    steps: ProcessStep[];
    stakeholders?: string[];
  }): Promise<ProcessMap> {
    // Log the process map creation
    await prisma.auditLog.create({
      data: {
        action: 'PROCESS_MAP_CREATED',
        entityType: 'ProcessMap',
        entityId: `map_${Date.now()}`,
        userId,
        orgId,
        changes: data
      }
    });

    return {
      id: `map_${Date.now()}`,
      ...data,
      stakeholders: data.stakeholders || [],
      createdBy: userId,
      createdAt: new Date().toISOString()
    };
  }

  async generatePDDFromProcess(orgId: string, userId: string, data: {
    processId: string;
    templateId?: string;
    includeBottlenecks: boolean;
    includeOptimizations: boolean;
    includeROIAnalysis: boolean;
  }) {
    // Get process data (using board as process)
    const process = await prisma.board.findFirst({
      where: {
        id: data.processId,
        project: { orgId }
      },
      include: {
        lists: {
          include: {
            tasks: {
              include: {
                assignee: true,
                subtasks: true
              }
            }
          }
        },
        project: true
      }
    });

    if (!process) {
      throw new Error('Process not found');
    }

    // Generate PDD content
    const pddContent = {
      title: `PDD: ${process.project.name} - ${process.name} Process`,
      sections: [
        {
          title: 'Process Overview',
          content: `Process definition document for ${process.name} within ${process.project.name} project.`
        },
        {
          title: 'Process Steps',
          content: process.lists.map(list => 
            `**${list.name}**\n${list.tasks.map(task => `- ${task.title}`).join('\n')}`
          ).join('\n\n')
        },
        {
          title: 'Process Flow',
          content: process.lists.map((list, index) => 
            `${index + 1}. ${list.name} (${list.tasks.length} tasks)`
          ).join('\n')
        }
      ]
    };

    if (data.includeBottlenecks) {
      const bottlenecks = await this.getProcessBottlenecks(orgId);
      const processBottlenecks = bottlenecks.filter(b => 
        b.process.toLowerCase().includes(process.name.toLowerCase())
      );
      
      if (processBottlenecks.length > 0) {
        pddContent.sections.push({
          title: 'Identified Bottlenecks',
          content: processBottlenecks.map(bottleneck => 
            `**${bottleneck.stage}**: ${bottleneck.impact} impact, ${bottleneck.waitTime}h wait time\n` +
            `Recommendations: ${bottleneck.recommendations.join(', ')}`
          ).join('\n\n')
        });
      }
    }

    if (data.includeOptimizations) {
      const optimizations = await this.getProcessOptimizations(orgId);
      const processOptimizations = optimizations.filter(opt => 
        opt.process.toLowerCase().includes(process.name.toLowerCase())
      );
      
      if (processOptimizations.length > 0) {
        pddContent.sections.push({
          title: 'Optimization Opportunities',
          content: processOptimizations.map(opt => 
            `**Current Efficiency**: ${opt.currentEfficiency}%\n` +
            `**Proposed Efficiency**: ${opt.proposedEfficiency}%\n` +
            `**Estimated ROI**: $${opt.estimatedROI.toLocaleString()}\n` +
            `**Recommendations**: ${opt.recommendations.join(', ')}`
          ).join('\n\n')
        });
      }
    }

    if (data.includeROIAnalysis) {
      pddContent.sections.push({
        title: 'ROI Analysis',
        content: 'ROI analysis based on process optimization recommendations and implementation costs.'
      });
    }

    // Create the document
    const document = await this.documentService.createDocument(orgId, userId, {
      title: pddContent.title,
      type: 'PDD',
      content: pddContent,
      projectId: process.project.id,
      templateId: data.templateId
    });

    return document;
  }

  async getProcessAnalytics(orgId: string) {
    const [
      efficiencyTrend,
      bottleneckAnalysis,
      optimizationImpact
    ] = await Promise.all([
      this.getEfficiencyTrend(orgId),
      this.getBottleneckAnalysis(orgId),
      this.getOptimizationImpact(orgId)
    ]);

    return {
      efficiencyTrend,
      bottleneckAnalysis,
      optimizationImpact
    };
  }

  private async getEfficiencyTrend(orgId: string) {
    const periods = [];
    const now = new Date();
    
    for (let i = 0; i < 6; i++) {
      const periodStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000); // 1 week
      const periodEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      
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

      const totalTasks = await prisma.task.count({
        where: {
          createdAt: { lte: periodEnd },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      });

      const efficiency = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      periods.unshift({
        period: `Week ${6 - i}`,
        efficiency,
        completed: completedTasks,
        total: totalTasks,
        date: periodEnd.toISOString().split('T')[0]
      });
    }

    return periods;
  }

  private async getBottleneckAnalysis(orgId: string) {
    const bottlenecks = await this.getProcessBottlenecks(orgId);
    
    const impactCounts = bottlenecks.reduce((acc, bottleneck) => {
      acc[bottleneck.impact] = (acc[bottleneck.impact] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      total: bottlenecks.length,
      byImpact: impactCounts,
      avgWaitTime: bottlenecks.reduce((sum, b) => sum + b.waitTime, 0) / bottlenecks.length,
      mostFrequent: bottlenecks.sort((a, b) => b.frequency - a.frequency).slice(0, 3)
    };
  }

  private async getOptimizationImpact(orgId: string) {
    const optimizations = await this.getProcessOptimizations(orgId);
    
    const totalCurrentEfficiency = optimizations.reduce((sum, opt) => sum + opt.currentEfficiency, 0);
    const totalProposedEfficiency = optimizations.reduce((sum, opt) => sum + opt.proposedEfficiency, 0);
    const totalROI = optimizations.reduce((sum, opt) => sum + opt.estimatedROI, 0);

    return {
      totalOptimizations: optimizations.length,
      avgCurrentEfficiency: Math.round(totalCurrentEfficiency / optimizations.length),
      avgProposedEfficiency: Math.round(totalProposedEfficiency / optimizations.length),
      totalEstimatedROI: totalROI,
      highPriorityCount: optimizations.filter(opt => opt.priority === 'high').length
    };
  }

  async calculateROI(data: {
    processId: string;
    currentCost: number;
    proposedCost: number;
    implementationCost: number;
    timeframe: number;
  }) {
    const monthlySavings = data.currentCost - data.proposedCost;
    const totalSavings = monthlySavings * data.timeframe;
    const netROI = totalSavings - data.implementationCost;
    const roiPercentage = data.implementationCost > 0 ? 
      (netROI / data.implementationCost) * 100 : 0;
    const paybackPeriod = monthlySavings > 0 ? 
      Math.ceil(data.implementationCost / monthlySavings) : 0;

    return {
      monthlySavings,
      totalSavings,
      implementationCost: data.implementationCost,
      netROI,
      roiPercentage: Math.round(roiPercentage),
      paybackPeriod,
      breakEvenMonth: paybackPeriod
    };
  }

  async identifyBottlenecks(orgId: string) {
    const boards = await prisma.board.findMany({
      where: { project: { orgId } },
      include: {
        lists: {
          include: {
            tasks: {
              where: {
                OR: [
                  { status: 'BLOCKED' },
                  { status: 'IN_PROGRESS' },
                  { assigneeId: null }
                ]
              }
            }
          }
        }
      }
    });

    const bottlenecks = [];

    for (const board of boards) {
      for (const list of board.lists) {
        const blockedTasks = list.tasks.filter(task => task.status === 'BLOCKED');
        const inProgressTasks = list.tasks.filter(task => task.status === 'IN_PROGRESS');
        const unassignedTasks = list.tasks.filter(task => !task.assigneeId);

        if (blockedTasks.length > 0) {
          bottlenecks.push({
            type: 'blocked_tasks',
            location: `${board.name} - ${list.name}`,
            count: blockedTasks.length,
            severity: blockedTasks.length > 3 ? 'high' : 'medium',
            recommendation: 'Review and resolve blocked tasks'
          });
        }

        if (inProgressTasks.length > 5) {
          bottlenecks.push({
            type: 'wip_limit_exceeded',
            location: `${board.name} - ${list.name}`,
            count: inProgressTasks.length,
            severity: 'medium',
            recommendation: 'Implement WIP limits and focus on completion'
          });
        }

        if (unassignedTasks.length > 2) {
          bottlenecks.push({
            type: 'unassigned_tasks',
            location: `${board.name} - ${list.name}`,
            count: unassignedTasks.length,
            severity: 'low',
            recommendation: 'Assign tasks to team members'
          });
        }
      }
    }

    return {
      total: bottlenecks.length,
      bottlenecks: bottlenecks.sort((a, b) => {
        const severityOrder = { high: 3, medium: 2, low: 1 };
        return severityOrder[b.severity as keyof typeof severityOrder] - 
               severityOrder[a.severity as keyof typeof severityOrder];
      })
    };
  }
}
