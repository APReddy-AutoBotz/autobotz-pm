import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProcessMetricsService } from '../metrics-service.js';

// Mock PrismaClient
vi.mock('@autobotz-pm/db', () => ({
  PrismaClient: vi.fn(() => ({
    task: {
      findUnique: vi.fn()
    },
    processMetrics: {
      create: vi.fn(),
      upsert: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn()
    },
    auditLog: {
      findFirst: vi.fn(),
      count: vi.fn()
    },
    board: {
      findUnique: vi.fn()
    }
  }))
}));

describe('ProcessMetricsService', () => {
  let service: ProcessMetricsService;
  let mockPrisma: any;

  beforeEach(() => {
    service = new ProcessMetricsService();
    mockPrisma = (service as any).prisma;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('trackCycleTime', () => {
    it('should track cycle time when task is completed', async () => {
      const mockTask = {
        id: 'task1',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        list: {
          board: {
            id: 'board1'
          }
        }
      };

      mockPrisma.task.findUnique.mockResolvedValue(mockTask);
      mockPrisma.processMetrics.create.mockResolvedValue({});
      mockPrisma.processMetrics.findMany.mockResolvedValue([{ value: 5 }]);
      mockPrisma.processMetrics.upsert.mockResolvedValue({});

      // Mock current date to be 5 days after task creation
      const mockDate = new Date('2024-01-06T00:00:00Z');
      vi.setSystemTime(mockDate);

      await service.trackCycleTime('task1', 'board1');

      expect(mockPrisma.processMetrics.create).toHaveBeenCalledWith({
        data: {
          boardId: 'board1',
          taskId: 'task1',
          metric: 'cycle_time',
          value: 5, // 5 days
          period: 'daily',
          date: mockDate
        }
      });
    });

    it('should not track cycle time for wrong board', async () => {
      const mockTask = {
        id: 'task1',
        list: {
          board: {
            id: 'different-board'
          }
        }
      };

      mockPrisma.task.findUnique.mockResolvedValue(mockTask);

      await service.trackCycleTime('task1', 'board1');

      expect(mockPrisma.processMetrics.create).not.toHaveBeenCalled();
    });
  });

  describe('trackLeadTime', () => {
    it('should track lead time from task creation to completion', async () => {
      const mockTask = { id: 'task1' };
      const mockAuditLog = {
        createdAt: new Date('2024-01-01T00:00:00Z')
      };

      mockPrisma.task.findUnique.mockResolvedValue(mockTask);
      mockPrisma.auditLog.findFirst.mockResolvedValue(mockAuditLog);
      mockPrisma.processMetrics.create.mockResolvedValue({});
      mockPrisma.processMetrics.findMany.mockResolvedValue([{ value: 7 }]);
      mockPrisma.processMetrics.upsert.mockResolvedValue({});

      // Mock current date to be 7 days after task creation
      const mockDate = new Date('2024-01-08T00:00:00Z');
      vi.setSystemTime(mockDate);

      await service.trackLeadTime('task1', 'board1');

      expect(mockPrisma.processMetrics.create).toHaveBeenCalledWith({
        data: {
          boardId: 'board1',
          taskId: 'task1',
          metric: 'lead_time',
          value: 7, // 7 days
          period: 'daily',
          date: mockDate
        }
      });
    });
  });

  describe('trackThroughput', () => {
    it('should track throughput for different periods', async () => {
      mockPrisma.auditLog.count
        .mockResolvedValueOnce(2) // daily
        .mockResolvedValueOnce(10) // weekly
        .mockResolvedValueOnce(40); // monthly

      mockPrisma.processMetrics.upsert.mockResolvedValue({});

      const mockDate = new Date('2024-01-15T12:00:00Z');
      vi.setSystemTime(mockDate);

      await service.trackThroughput('board1');

      expect(mockPrisma.processMetrics.upsert).toHaveBeenCalledTimes(3);
      
      // Check daily throughput
      expect(mockPrisma.processMetrics.upsert).toHaveBeenCalledWith({
        where: {
          boardId_metric_period_date: {
            boardId: 'board1',
            metric: 'throughput',
            period: 'daily',
            date: new Date('2024-01-15T00:00:00Z')
          }
        },
        update: { value: 2 },
        create: {
          boardId: 'board1',
          metric: 'throughput',
          value: 2,
          period: 'daily',
          date: new Date('2024-01-15T00:00:00Z')
        }
      });
    });
  });

  describe('calculateBottleneckScores', () => {
    it('should calculate bottleneck scores for all lists', async () => {
      const mockBoard = {
        id: 'board1',
        lists: [
          {
            id: 'list1',
            tasks: [{ id: 'task1' }, { id: 'task2' }] // 2 tasks
          },
          {
            id: 'list2',
            tasks: [{ id: 'task3' }] // 1 task
          },
          {
            id: 'list3',
            tasks: [{ id: 'task4' }, { id: 'task5' }, { id: 'task6' }] // 3 tasks
          }
        ]
      };

      mockPrisma.board.findUnique.mockResolvedValue(mockBoard);
      mockPrisma.processMetrics.create.mockResolvedValue({});

      await service.calculateBottleneckScores('board1');

      expect(mockPrisma.processMetrics.create).toHaveBeenCalledTimes(3);
      
      // Average tasks per list = 6/3 = 2
      // List1: 2/2 = 1.0 score
      // List2: 1/2 = 0.5 score  
      // List3: 3/2 = 1.5 score
      expect(mockPrisma.processMetrics.create).toHaveBeenCalledWith({
        data: {
          boardId: 'board1',
          metric: 'bottleneck_score',
          value: 1.0,
          period: 'daily',
          date: expect.any(Date)
        }
      });
    });
  });

  describe('cleanupOldMetrics', () => {
    it('should delete metrics older than 90 days', async () => {
      mockPrisma.processMetrics.deleteMany.mockResolvedValue({ count: 5 });

      const mockDate = new Date('2024-04-01T00:00:00Z');
      vi.setSystemTime(mockDate);

      await service.cleanupOldMetrics();

      expect(mockPrisma.processMetrics.deleteMany).toHaveBeenCalledWith({
        where: {
          createdAt: { lt: new Date('2024-01-01T00:00:00Z') } // 90 days ago
        }
      });
    });
  });
});
