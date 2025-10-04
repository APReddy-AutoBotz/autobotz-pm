import { ProcessMetricsService } from './metrics-service';
import { PrismaClient } from '@prisma/client';

export class MetricsScheduler {
  private metricsService: ProcessMetricsService;
  private prisma: PrismaClient;
  private intervalId: NodeJS.Timeout | null = null;

  constructor() {
    this.metricsService = new ProcessMetricsService();
    this.prisma = new PrismaClient();
  }

  /**
   * Start the metrics scheduler
   */
  start(): void {
    if (this.intervalId) {
      console.log('Metrics scheduler is already running');
      return;
    }

    console.log('Starting metrics scheduler...');
    
    // Run immediately
    this.runMetricsCalculation();
    
    // Then run every hour
    this.intervalId = setInterval(() => {
      this.runMetricsCalculation();
    }, 60 * 60 * 1000); // 1 hour
  }

  /**
   * Stop the metrics scheduler
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Metrics scheduler stopped');
    }
  }

  /**
   * Run metrics calculation for all boards
   */
  private async runMetricsCalculation(): Promise<void> {
    try {
      console.log('Running scheduled metrics calculation...');

      // Get all boards
      const boards = await this.prisma.board.findMany({
        select: { id: true, name: true }
      });

      // Calculate metrics for each board
      for (const board of boards) {
        try {
          await this.metricsService.trackThroughput(board.id);
          await this.metricsService.calculateBottleneckScores(board.id);
          console.log(`Metrics calculated for board: ${board.name}`);
        } catch (error) {
          console.error(`Error calculating metrics for board ${board.name}:`, error);
        }
      }

      // Clean up old metrics (run once per day)
      const now = new Date();
      if (now.getHours() === 2) { // Run at 2 AM
        await this.metricsService.cleanupOldMetrics();
        console.log('Old metrics cleaned up');
      }

      console.log('Scheduled metrics calculation completed');
    } catch (error) {
      console.error('Error in scheduled metrics calculation:', error);
    }
  }

  /**
   * Run metrics calculation for a specific board
   */
  async calculateBoardMetrics(boardId: string): Promise<void> {
    try {
      await this.metricsService.trackThroughput(boardId);
      await this.metricsService.calculateBottleneckScores(boardId);
      console.log(`Metrics calculated for board: ${boardId}`);
    } catch (error) {
      console.error(`Error calculating metrics for board ${boardId}:`, error);
      throw error;
    }
  }

  /**
   * Get scheduler status
   */
  getStatus(): { running: boolean; nextRun?: Date } {
    return {
      running: this.intervalId !== null,
      nextRun: this.intervalId ? new Date(Date.now() + 60 * 60 * 1000) : undefined
    };
  }
}

// Export singleton instance
export const metricsScheduler = new MetricsScheduler();
