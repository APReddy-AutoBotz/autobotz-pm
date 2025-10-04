import { PrismaClient } from '@prisma/client';

export class ProcessMetricsService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  /**
   * Track task cycle time when task moves to done
   */
  async trackCycleTime(taskId: string, boardId: string): Promise<void> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        list: {
          include: {
            board: true
          }
        }
      }
    });

    if (!task || task.list.board.id !== boardId) {
      return;
    }

    // Calculate cycle time from task creation to completion
    const cycleTimeHours = (new Date().getTime() - task.createdAt.getTime()) / (1000 * 60 * 60);
    const cycleTimeDays = cycleTimeHours / 24;

    await this.prisma.processMetrics.create({
      data: {
        boardId,
        taskId,
        metric: 'cycle_time',
        value: cycleTimeDays,
        period: 'daily',
        date: new Date()
      }
    });

    // Also update board-level metrics
    await this.updateBoardCycleTimeMetrics(boardId);
  }

  /**
   * Track lead time when task moves from first list to done
   */
  async trackLeadTime(taskId: string, boardId: string): Promise<void> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!task) {
      return;
    }

    // Get the first audit log entry for this task (when it was created)
    const firstEntry = await this.prisma.auditLog.findFirst({
      where: {
        entityType: 'Task',
        entityId: taskId,
        action: 'CREATE'
      },
      orderBy: { createdAt: 'asc' }
    });

    if (!firstEntry) {
      return;
    }

    const leadTimeHours = (new Date().getTime() - firstEntry.createdAt.getTime()) / (1000 * 60 * 60);
    const leadTimeDays = leadTimeHours / 24;

    await this.prisma.processMetrics.create({
      data: {
        boardId,
        taskId,
        metric: 'lead_time',
        value: leadTimeDays,
        period: 'daily',
        date: new Date()
      }
    });

    // Also update board-level metrics
    await this.updateBoardLeadTimeMetrics(boardId);
  }

  /**
   * Track throughput (tasks completed per period)
   */
  async trackThroughput(boardId: string): Promise<void> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfWeek = new Date(startOfDay);
    startOfWeek.setDate(startOfDay.getDate() - startOfDay.getDay());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Count tasks completed today
    const dailyThroughput = await this.prisma.auditLog.count({
      where: {
        entityType: 'Task',
        action: 'UPDATE',
        createdAt: { gte: startOfDay },
        changes: {
          contains: '"status":"DONE"'
        }
      }
    });

    // Count tasks completed this week
    const weeklyThroughput = await this.prisma.auditLog.count({
      where: {
        entityType: 'Task',
        action: 'UPDATE',
        createdAt: { gte: startOfWeek },
        changes: {
          contains: '"status":"DONE"'
        }
      }
    });

    // Count tasks completed this month
    const monthlyThroughput = await this.prisma.auditLog.count({
      where: {
        entityType: 'Task',
        action: 'UPDATE',
        createdAt: { gte: startOfMonth },
        changes: {
          contains: '"status":"DONE"'
        }
      }
    });

    // Store metrics
    await Promise.all([
      this.prisma.processMetrics.upsert({
        where: {
          boardId_metric_period_date: {
            boardId,
            metric: 'throughput',
            period: 'daily',
            date: startOfDay
          }
        },
        update: { value: dailyThroughput },
        create: {
          boardId,
          metric: 'throughput',
          value: dailyThroughput,
          period: 'daily',
          date: startOfDay
        }
      }),
      this.prisma.processMetrics.upsert({
        where: {
          boardId_metric_period_date: {
            boardId,
            metric: 'throughput',
            period: 'weekly',
            date: startOfWeek
          }
        },
        update: { value: weeklyThroughput },
        create: {
          boardId,
          metric: 'throughput',
          value: weeklyThroughput,
          period: 'weekly',
          date: startOfWeek
        }
      }),
      this.prisma.processMetrics.upsert({
        where: {
          boardId_metric_period_date: {
            boardId,
            metric: 'throughput',
            period: 'monthly',
            date: startOfMonth
          }
        },
        update: { value: monthlyThroughput },
        create: {
          boardId,
          metric: 'throughput',
          value: monthlyThroughput,
          period: 'monthly',
          date: startOfMonth
        }
      })
    ]);
  }

  /**
   * Calculate and store bottleneck scores for lists
   */
  async calculateBottleneckScores(boardId: string): Promise<void> {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      include: {
        lists: {
          include: {
            tasks: true
          }
        }
      }
    });

    if (!board) {
      return;
    }

    const totalTasks = board.lists.reduce((sum, list) => sum + list.tasks.length, 0);
    const avgTasksPerList = totalTasks / board.lists.length;

    for (const list of board.lists) {
      const taskCount = list.tasks.length;
      const bottleneckScore = avgTasksPerList > 0 ? taskCount / avgTasksPerList : 0;

      await this.prisma.processMetrics.create({
        data: {
          boardId,
          metric: 'bottleneck_score',
          value: bottleneckScore,
          period: 'daily',
          date: new Date()
        }
      });
    }
  }

  /**
   * Clean up old metrics (keep last 90 days)
   */
  async cleanupOldMetrics(): Promise<void> {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    await this.prisma.processMetrics.deleteMany({
      where: {
        createdAt: { lt: ninetyDaysAgo }
      }
    });
  }

  // Private helper methods

  private async updateBoardCycleTimeMetrics(boardId: string): Promise<void> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // Calculate average cycle time for today
    const todayMetrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'cycle_time',
        date: { gte: startOfDay }
      }
    });

    if (todayMetrics.length === 0) {
      return;
    }

    const avgCycleTime = todayMetrics.reduce((sum, m) => sum + m.value, 0) / todayMetrics.length;

    await this.prisma.processMetrics.upsert({
      where: {
        boardId_metric_period_date: {
          boardId,
          metric: 'avg_cycle_time',
          period: 'daily',
          date: startOfDay
        }
      },
      update: { value: avgCycleTime },
      create: {
        boardId,
        metric: 'avg_cycle_time',
        value: avgCycleTime,
        period: 'daily',
        date: startOfDay
      }
    });
  }

  private async updateBoardLeadTimeMetrics(boardId: string): Promise<void> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // Calculate average lead time for today
    const todayMetrics = await this.prisma.processMetrics.findMany({
      where: {
        boardId,
        metric: 'lead_time',
        date: { gte: startOfDay }
      }
    });

    if (todayMetrics.length === 0) {
      return;
    }

    const avgLeadTime = todayMetrics.reduce((sum, m) => sum + m.value, 0) / todayMetrics.length;

    await this.prisma.processMetrics.upsert({
      where: {
        boardId_metric_period_date: {
          boardId,
          metric: 'avg_lead_time',
          period: 'daily',
          date: startOfDay
        }
      },
      update: { value: avgLeadTime },
      create: {
        boardId,
        metric: 'avg_lead_time',
        value: avgLeadTime,
        period: 'daily',
        date: startOfDay
      }
    });
  }
}
