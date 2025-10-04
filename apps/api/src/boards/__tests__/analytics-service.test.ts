import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BoardAnalyticsService } from '../analytics-service.js';
import type { BoardType } from '@autobotz-pm/types';

// Mock PrismaClient
vi.mock('@autobotz-pm/db', () => ({
  PrismaClient: vi.fn(() => ({
    board: {
      findFirst: vi.fn(),
      update: vi.fn()
    },
    processMetrics: {
      findMany: vi.fn(),
      create: vi.fn(),
      upsert: vi.fn()
    },
    auditLog: {
      findMany: vi.fn(),
      findFirst: vi.fn()
    }
  }))
}));

describe('BoardAnalyticsService', () => {
  let service: BoardAnalyticsService;
  let mockPrisma: any;

  beforeEach(() => {
    service = new BoardAnalyticsService();
    mockPrisma = (service as any).prisma;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateBoardAnalytics', () => {
    it('should calculate comprehensive board analytics', async () => {
      const mockBoard = {
        id: 'board1',
        name: 'Test Board',
        type: 'KANBAN',
        lists: [
          {
            id: 'list1',
            name: 'To Do',
            tasks: [
              { id: 'task1', title: 'Task 1', status: 'TODO' },
              { id: 'task2', title: 'Task 2', status: 'TODO' }
            ]
          },
          {
            id: 'list2',
            name: 'In Progress',
            tasks: [
              { id: 'task3', title: 'Task 3', status: 'IN_PROGRESS' }
            ]
          },
          {
            id: 'list3',
            name: 'Done',
            tasks: [
              { id: 'task4', title: 'Task 4', status: 'DONE' }
            ]
          }
        ],
        processMetrics: []
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);
      mockPrisma.processMetrics.findMany
        .mockResolvedValueOnce([{ value: 5 }, { value: 7 }, { value: 3 }]) // cycle time
        .mockResolvedValueOnce([{ value: 10 }, { value: 14 }, { value: 8 }]) // lead time
        .mockResolvedValueOnce([{ value: 2 }]) // daily throughput
        .mockResolvedValueOnce([{ value: 10 }]) // weekly throughput
        .mockResolvedValueOnce([{ value: 40 }]); // monthly throughput

      const analytics = await service.calculateBoardAnalytics('board1', 'org1');

      expect(analytics).toHaveProperty('cycleTime');
      expect(analytics).toHaveProperty('leadTime');
      expect(analytics).toHaveProperty('throughput');
      expect(analytics).toHaveProperty('bottlenecks');
      expect(analytics).toHaveProperty('efficiency');

      expect(analytics.cycleTime.average).toBe(5);
      expect(analytics.leadTime.average).toBeCloseTo(10.67, 1);
      expect(analytics.throughput.daily).toBe(2);
      expect(analytics.efficiency.score).toBeGreaterThan(0);
    });

    it('should handle board not found', async () => {
      mockPrisma.board.findFirst.mockResolvedValue(null);

      await expect(service.calculateBoardAnalytics('nonexistent', 'org1'))
        .rejects.toThrow('Board not found');
    });
  });

  describe('generateProcessFlowData', () => {
    it('should generate process flow visualization data', async () => {
      const mockBoard = {
        id: 'board1',
        lists: [
          {
            id: 'list1',
            name: 'To Do',
            tasks: [{ id: 'task1' }, { id: 'task2' }]
          },
          {
            id: 'list2',
            name: 'In Progress',
            tasks: [{ id: 'task3' }]
          },
          {
            id: 'list3',
            name: 'Done',
            tasks: [{ id: 'task4' }]
          }
        ]
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);
      mockPrisma.processMetrics.findMany.mockResolvedValue([{ value: 3 }]);
      mockPrisma.auditLog.findMany.mockResolvedValue([{}, {}]); // 2 throughput events

      const processFlow = await service.generateProcessFlowData('board1', 'org1');

      expect(processFlow).toHaveProperty('nodes');
      expect(processFlow).toHaveProperty('edges');
      expect(processFlow).toHaveProperty('bottlenecks');

      expect(processFlow.nodes).toHaveLength(3);
      expect(processFlow.edges).toHaveLength(2);
      expect(processFlow.nodes[0].type).toBe('start');
      expect(processFlow.nodes[2].type).toBe('end');
    });
  });

  describe('generateTimelineData', () => {
    it('should generate timeline view data', async () => {
      const mockBoard = {
        id: 'board1',
        lists: [
          {
            id: 'list1',
            tasks: [
              {
                id: 'task1',
                title: 'Task 1',
                createdAt: new Date('2024-01-01'),
                dueDate: new Date('2024-01-10'),
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                assigneeId: 'user1'
              }
            ]
          }
        ]
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);

      const timeline = await service.generateTimelineData('board1', 'org1');

      expect(timeline).toHaveLength(1);
      expect(timeline[0]).toHaveProperty('id', 'task1');
      expect(timeline[0]).toHaveProperty('title', 'Task 1');
      expect(timeline[0]).toHaveProperty('startDate');
      expect(timeline[0]).toHaveProperty('endDate');
      expect(timeline[0]).toHaveProperty('progress', 50); // IN_PROGRESS = 50%
    });
  });

  describe('updateBoardViewConfig', () => {
    it('should update board view configuration', async () => {
      const mockBoard = { id: 'board1' };
      const viewConfig = {
        type: BoardType.PROCESS_FLOW,
        processFlow: {
          nodes: [],
          edges: [],
          bottlenecks: []
        }
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);
      mockPrisma.board.update.mockResolvedValue(mockBoard);

      await service.updateBoardViewConfig('board1', viewConfig, 'org1');

      expect(mockPrisma.board.update).toHaveBeenCalledWith({
        where: { id: 'board1' },
        data: {
          viewConfig: JSON.stringify(viewConfig)
        }
      });
    });
  });

  describe('getBoardViewConfig', () => {
    it('should get board view configuration', async () => {
      const viewConfig = {
        type: BoardType.KANBAN,
        filters: { priority: ['HIGH'] }
      };
      const mockBoard = {
        id: 'board1',
        viewConfig: JSON.stringify(viewConfig)
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);

      const result = await service.getBoardViewConfig('board1', 'org1');

      expect(result).toEqual(viewConfig);
    });

    it('should return null for invalid JSON', async () => {
      const mockBoard = {
        id: 'board1',
        viewConfig: 'invalid json'
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);

      const result = await service.getBoardViewConfig('board1', 'org1');

      expect(result).toBeNull();
    });
  });
});
