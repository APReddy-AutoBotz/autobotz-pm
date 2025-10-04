import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MetricsScheduler } from '../metrics-scheduler.js';

// Mock ProcessMetricsService
vi.mock('../metrics-service.js', () => ({
  ProcessMetricsService: vi.fn(() => ({
    trackThroughput: vi.fn(),
    calculateBottleneckScores: vi.fn(),
    cleanupOldMetrics: vi.fn()
  }))
}));

// Mock PrismaClient
vi.mock('@autobotz-pm/db/src/generated/index.js', () => ({
  PrismaClient: vi.fn(() => ({
    board: {
      findMany: vi.fn()
    }
  }))
}));

describe('MetricsScheduler', () => {
  let scheduler: MetricsScheduler;
  let mockMetricsService: any;
  let mockPrisma: any;

  beforeEach(() => {
    scheduler = new MetricsScheduler();
    mockMetricsService = (scheduler as any).metricsService;
    mockPrisma = (scheduler as any).prisma;
    
    // Mock console methods
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    scheduler.stop();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('start', () => {
    it('should start the scheduler', () => {
      const status = scheduler.getStatus();
      expect(status.running).toBe(false);

      scheduler.start();

      const newStatus = scheduler.getStatus();
      expect(newStatus.running).toBe(true);
      expect(console.log).toHaveBeenCalledWith('Starting metrics scheduler...');
    });

    it('should not start if already running', () => {
      scheduler.start();
      scheduler.start();

      expect(console.log).toHaveBeenCalledWith('Metrics scheduler is already running');
    });
  });

  describe('stop', () => {
    it('should stop the scheduler', () => {
      scheduler.start();
      expect(scheduler.getStatus().running).toBe(true);

      scheduler.stop();
      expect(scheduler.getStatus().running).toBe(false);
      expect(console.log).toHaveBeenCalledWith('Metrics scheduler stopped');
    });

    it('should handle stop when not running', () => {
      scheduler.stop();
      // Should not throw error
    });
  });

  describe('calculateBoardMetrics', () => {
    it('should calculate metrics for a specific board', async () => {
      mockMetricsService.trackThroughput.mockResolvedValue(undefined);
      mockMetricsService.calculateBottleneckScores.mockResolvedValue(undefined);

      await scheduler.calculateBoardMetrics('board1');

      expect(mockMetricsService.trackThroughput).toHaveBeenCalledWith('board1');
      expect(mockMetricsService.calculateBottleneckScores).toHaveBeenCalledWith('board1');
      expect(console.log).toHaveBeenCalledWith('Metrics calculated for board: board1');
    });

    it('should handle errors in board metrics calculation', async () => {
      const error = new Error('Metrics calculation failed');
      mockMetricsService.trackThroughput.mockRejectedValue(error);

      await expect(scheduler.calculateBoardMetrics('board1')).rejects.toThrow('Metrics calculation failed');
      expect(console.error).toHaveBeenCalledWith('Error calculating metrics for board board1:', error);
    });
  });

  describe('runMetricsCalculation', () => {
    it('should calculate metrics for all boards', async () => {
      const mockBoards = [
        { id: 'board1', name: 'Board 1' },
        { id: 'board2', name: 'Board 2' }
      ];

      mockPrisma.board.findMany.mockResolvedValue(mockBoards);
      mockMetricsService.trackThroughput.mockResolvedValue(undefined);
      mockMetricsService.calculateBottleneckScores.mockResolvedValue(undefined);

      // Access private method for testing
      await (scheduler as any).runMetricsCalculation();

      expect(mockPrisma.board.findMany).toHaveBeenCalled();
      expect(mockMetricsService.trackThroughput).toHaveBeenCalledTimes(2);
      expect(mockMetricsService.calculateBottleneckScores).toHaveBeenCalledTimes(2);
      expect(console.log).toHaveBeenCalledWith('Running scheduled metrics calculation...');
      expect(console.log).toHaveBeenCalledWith('Scheduled metrics calculation completed');
    });

    it('should handle errors for individual boards', async () => {
      const mockBoards = [
        { id: 'board1', name: 'Board 1' },
        { id: 'board2', name: 'Board 2' }
      ];

      mockPrisma.board.findMany.mockResolvedValue(mockBoards);
      mockMetricsService.trackThroughput
        .mockResolvedValueOnce(undefined) // First board succeeds
        .mockRejectedValueOnce(new Error('Board 2 failed')); // Second board fails

      await (scheduler as any).runMetricsCalculation();

      expect(console.error).toHaveBeenCalledWith(
        'Error calculating metrics for board Board 2:',
        expect.any(Error)
      );
      expect(console.log).toHaveBeenCalledWith('Scheduled metrics calculation completed');
    });

    it('should cleanup old metrics at 2 AM', async () => {
      const mockBoards = [];
      mockPrisma.board.findMany.mockResolvedValue(mockBoards);
      mockMetricsService.cleanupOldMetrics.mockResolvedValue(undefined);

      // Mock date to be 2 AM
      const mockDate = new Date('2024-01-01T02:00:00Z');
      vi.setSystemTime(mockDate);

      await (scheduler as any).runMetricsCalculation();

      expect(mockMetricsService.cleanupOldMetrics).toHaveBeenCalled();
      expect(console.log).toHaveBeenCalledWith('Old metrics cleaned up');
    });

    it('should not cleanup old metrics at other times', async () => {
      const mockBoards = [];
      mockPrisma.board.findMany.mockResolvedValue(mockBoards);

      // Mock date to be 10 AM
      const mockDate = new Date('2024-01-01T10:00:00Z');
      vi.setSystemTime(mockDate);

      await (scheduler as any).runMetricsCalculation();

      expect(mockMetricsService.cleanupOldMetrics).not.toHaveBeenCalled();
    });
  });

  describe('getStatus', () => {
    it('should return correct status when not running', () => {
      const status = scheduler.getStatus();
      expect(status.running).toBe(false);
      expect(status.nextRun).toBeUndefined();
    });

    it('should return correct status when running', () => {
      scheduler.start();
      const status = scheduler.getStatus();
      expect(status.running).toBe(true);
      expect(status.nextRun).toBeInstanceOf(Date);
    });
  });
});
