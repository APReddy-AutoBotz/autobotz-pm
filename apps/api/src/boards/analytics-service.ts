import { PrismaClient } from '@prisma/client';
import type { 
  BoardAnalytics, 
  ProcessFlowData, 
  ProcessFlowNode, 
  ProcessFlowEdge,
  BoardViewConfig,
  TimelineTask
} from '@autobotz-pm/types';

export class BoardAnalyticsService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  /**
   * Calculate comprehensive board analytics
   */
  async calculateBoardAnalytics(boardId: string, orgId: string): Promise<BoardAnalytics> {
    // Get board with lists and tasks
    const board = await this.prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      },
      include: {
        lists: {
          include: {
            tasks: {
              include: {
                processMetrics: true
              }
            }
          }
        },
        processMetrics: true
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    // Calculate cycle time metrics
    const cycleTimeMetrics = await this.calculateCycleTimeMetrics(boardId);
    
    // Calculate lead time metrics
    const leadTimeMetrics = await this.calculateLeadTimeMetrics(boardId);
    
    // Calculate throughput metrics
    const throughputMetrics = await this.calculateThroughputMetrics(boardId);
    
    // Identify bottlenecks
    const bottlenecks = await this.identifyBottlenecks(board);
    
    // Calculate efficiency score and suggestions
    const efficiency = this.calculateEfficiencyScore(
      cycleTimeMetrics,
      leadTimeMetrics,
      throughputMetrics,
      bottlenecks
    );

    return {
      cycleTime: cycleTimeMetrics,
      leadTime: leadTimeMetrics,
      throughput: throughputMetrics,
      bottlenecks,
      efficiency
    };
  }

  /**
   * Generate process flow visualization data
   */
  async generateProcessFlowData(boardId: string, orgId: string): Promise<ProcessFlowData> {
    const board = await this.prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      },
      include: {
        lists: {
          include: {
            tasks: true
          },
          orderBy: { position: 'asc' }
        }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    const nodes: ProcessFlowNode[] = [];
    const edges: ProcessFlowEdge[] = [];
    const bottlenecks: string[] = [];

    // Create nodes for each list
    for (let i = 0; i < board.lists.length; i++) {
      const list = board.lists[i];
      const taskCount = list.tasks.length;
      
      // Calculate bottleneck score based on task accumulation
      const avgTasksPerList = board.lists.reduce((sum, l) => sum + l.tasks.length, 0) / board.lists.length;
      const bottleneckScore = taskCount > avgTasksPerList * 1.5 ? taskCount / avgTasksPerList : 0;
      
      if (bottleneckScore > 1.5) {
        bottlenecks.push(list.id);
      }

      // Calculate average cycle time for this list
      const avgCycleTime = await this.calculateListCycleTime(list.id);

      const nodeType = i === 0 ? 'start' : 
                      i === board.lists.length - 1 ? 'end' : 
                      list.name.toLowerCase().includes('review') || list.name.toLowerCase().includes('test') ? 'decision' : 
                      'process';

      nodes.push({
        id: list.id,
        listId: list.id,
        name: list.name,
        position: { x: i * 200, y: 100 },
        type: nodeType,
        bottleneckScore,
        avgCycleTime,
        taskCount
      });

      // Create edges between consecutive lists
      if (i > 0) {
        const throughput = await this.calculateListThroughput(board.lists[i - 1].id, list.id);
        edges.push({
          id: `${board.lists[i - 1].id}-${list.id}`,
          source: board.lists[i - 1].id,
          target: list.id,
          throughput
        });
      }
    }

    return {
      nodes,
      edges,
      bottlenecks
    };
  }

  /**
   * Generate timeline view data
   */
  async generateTimelineData(boardId: string, orgId: string): Promise<TimelineTask[]> {
    const board = await this.prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      },
      include: {
        lists: {
          include: {
            tasks: {
              include: {
                assignee: true
              }
            }
          }
        }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    const timelineTasks: TimelineTask[] = [];

    for (const list of board.lists) {
      for (const task of list.tasks) {
        // Calculate start date (creation date or earliest dependency completion)
        const startDate = task.createdAt;
        
        // Calculate end date based on due date or estimated completion
        const endDate = task.dueDate || this.estimateTaskCompletion(task);
        
        // Calculate duration in days
        const duration = endDate ? Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) : undefined;
        
        // Calculate progress based on status
        const progress = this.calculateTaskProgress(task.status);

        timelineTasks.push({
          id: task.id,
          title: task.title,
          startDate,
          endDate,
          duration,
          progress,
          assigneeId: task.assigneeId || undefined,
          priority: task.priority,
          status: task.status,
          dependencies: [] // TODO: Implement task dependencies
        });
      }
    }

    return timelineTasks.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }

  /**
   * Update board view configuration
   */
  async updateBoardViewConfig(boardId: string, viewConfig: BoardViewConfig, orgId: string): Promise<void> {
    const board = await this.prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    await this.prisma.board.update({
      where: { id: boardId },
      data: {
        viewConfig: JSON.stringify(viewConfig)
      }
    });
  }

  /**
   * Get board view configuration
   */
  async getBoardViewConfig(boardId: string, orgId: string): Promise<BoardViewConfig | null> {
    const board = await this.prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!board || !board.viewConfig) {
      return null;
    }

    try {
      return JSON.parse(board.viewConfig) as BoardViewConfig;
    } catch {
      return null;
    }
  }

  // Private helper methods

  private async calculateCycleTimeMetrics(boardId: string) {
    const metrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'cycle_time'
      },
      orderBy: { date: 'desc' },
      take: 30 // Last 30 data points
    });

    if (metrics.length === 0) {
      return { average: 0, median: 0, trend: 'stable' as const };
    }

    const values = metrics.map(m => m.value);
    const average = values.reduce((sum, val) => sum + val, 0) / values.length;
    const median = this.calculateMedian(values);
    const trend = this.calculateTrend(values);

    return { average, median, trend };
  }

  private async calculateLeadTimeMetrics(boardId: string) {
    const metrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'lead_time'
      },
      orderBy: { date: 'desc' },
      take: 30
    });

    if (metrics.length === 0) {
      return { average: 0, median: 0, trend: 'stable' as const };
    }

    const values = metrics.map(m => m.value);
    const average = values.reduce((sum, val) => sum + val, 0) / values.length;
    const median = this.calculateMedian(values);
    const trend = this.calculateTrend(values);

    return { average, median, trend };
  }

  private async calculateThroughputMetrics(boardId: string) {
    const dailyMetrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'throughput',
        period: 'daily'
      },
      orderBy: { date: 'desc' },
      take: 7
    });

    const weeklyMetrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'throughput',
        period: 'weekly'
      },
      orderBy: { date: 'desc' },
      take: 4
    });

    const monthlyMetrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'throughput',
        period: 'monthly'
      },
      orderBy: { date: 'desc' },
      take: 3
    });

    const daily = dailyMetrics.length > 0 ? dailyMetrics[0].value : 0;
    const weekly = weeklyMetrics.length > 0 ? weeklyMetrics[0].value : 0;
    const monthly = monthlyMetrics.length > 0 ? monthlyMetrics[0].value : 0;

    const trend = this.calculateTrend(dailyMetrics.map(m => m.value));

    return { daily, weekly, monthly, trend };
  }

  private async identifyBottlenecks(board: any) {
    const bottlenecks = [];

    for (const list of board.lists) {
      const taskCount = list.tasks.length;
      const avgTasksPerList = board.lists.reduce((sum: number, l: any) => sum + l.tasks.length, 0) / board.lists.length;
      
      if (taskCount > avgTasksPerList * 1.5) {
        const score = taskCount / avgTasksPerList;
        let reason = 'High task accumulation';
        
        if (score > 3) {
          reason = 'Critical bottleneck - tasks backing up significantly';
        } else if (score > 2) {
          reason = 'Major bottleneck - review process capacity';
        }

        bottlenecks.push({
          listId: list.id,
          listName: list.name,
          score,
          reason
        });
      }
    }

    return bottlenecks;
  }

  private calculateEfficiencyScore(cycleTime: any, leadTime: any, throughput: any, bottlenecks: any[]) {
    let score = 100;
    const suggestions: string[] = [];

    // Penalize for high cycle time
    if (cycleTime.average > 7) {
      score -= 20;
      suggestions.push('Reduce cycle time by breaking down large tasks');
    }

    // Penalize for high lead time
    if (leadTime.average > 14) {
      score -= 15;
      suggestions.push('Improve lead time by reducing work in progress');
    }

    // Penalize for low throughput
    if (throughput.daily < 1) {
      score -= 15;
      suggestions.push('Increase throughput by removing blockers');
    }

    // Penalize for bottlenecks
    score -= bottlenecks.length * 10;
    if (bottlenecks.length > 0) {
      suggestions.push(`Address ${bottlenecks.length} identified bottleneck(s)`);
    }

    // Penalize for negative trends
    if (cycleTime.trend === 'up') {
      score -= 10;
      suggestions.push('Cycle time is increasing - investigate causes');
    }

    if (throughput.trend === 'down') {
      score -= 10;
      suggestions.push('Throughput is decreasing - review team capacity');
    }

    return {
      score: Math.max(0, score),
      suggestions
    };
  }

  private async calculateListCycleTime(listId: string): Promise<number> {
    const metrics = await this.prisma.processMetrics.findMany({
      where: {
        metric: 'cycle_time',
        task: {
          listId
        }
      },
      take: 10
    });

    if (metrics.length === 0) return 0;
    return metrics.reduce((sum, m) => sum + m.value, 0) / metrics.length;
  }

  private async calculateListThroughput(sourceListId: string, targetListId: string): Promise<number> {
    // Calculate how many tasks moved from source to target in the last week
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const auditLogs = await this.prisma.auditLog.findMany({
      where: {
        action: 'UPDATE',
        entityType: 'Task',
        createdAt: { gte: oneWeekAgo },
        changes: {
          contains: `"listId":"${targetListId}"`
        }
      }
    });

    return auditLogs.length;
  }

  private estimateTaskCompletion(task: any): Date {
    const now = new Date();
    const daysToAdd = task.priority === 'HIGH' ? 3 : 
                     task.priority === 'MEDIUM' ? 7 : 14;
    
    const estimatedDate = new Date(now);
    estimatedDate.setDate(estimatedDate.getDate() + daysToAdd);
    return estimatedDate;
  }

  private calculateTaskProgress(status: string): number {
    switch (status) {
      case 'TODO': return 0;
      case 'IN_PROGRESS': return 50;
      case 'DONE': return 100;
      case 'BLOCKED': return 25;
      default: return 0;
    }
  }

  private calculateMedian(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 
      ? (sorted[mid - 1] + sorted[mid]) / 2 
      : sorted[mid];
  }

  private calculateTrend(values: number[]): 'up' | 'down' | 'stable' {
    if (values.length < 2) return 'stable';
    
    const recent = values.slice(0, Math.ceil(values.length / 2));
    const older = values.slice(Math.ceil(values.length / 2));
    
    const recentAvg = recent.reduce((sum, val) => sum + val, 0) / recent.length;
    const olderAvg = older.reduce((sum, val) => sum + val, 0) / older.length;
    
    const change = (recentAvg - olderAvg) / olderAvg;
    
    if (change > 0.1) return 'up';
    if (change < -0.1) return 'down';
    return 'stable';
  }
}
