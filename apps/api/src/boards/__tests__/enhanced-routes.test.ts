import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import boardRoutes from '../routes.js';
import type { BoardType } from '@autobotz-pm/types';

// Mock services
vi.mock('../analytics-service.js', () => ({
  BoardAnalyticsService: vi.fn(() => ({
    calculateBoardAnalytics: vi.fn(),
    generateProcessFlowData: vi.fn(),
    generateTimelineData: vi.fn(),
    getBoardViewConfig: vi.fn(),
    updateBoardViewConfig: vi.fn()
  }))
}));

vi.mock('../projects/service.js', () => ({
  ProjectService: vi.fn(() => ({
    getProjects: vi.fn(),
    getBoard: vi.fn(),
    updateBoard: vi.fn(),
    deleteBoard: vi.fn(),
    getLists: vi.fn(),
    createList: vi.fn()
  }))
}));

vi.mock('../auth/middleware.js', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    req.user = { id: 'user1', orgId: 'org1' };
    next();
  },
  requireMember: (req: any, res: any, next: any) => next()
}));

describe('Enhanced Board Routes', () => {
  let app: express.Application;
  let mockAnalyticsService: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/boards', boardRoutes);

    // Get the mocked analytics service instance
    const { BoardAnalyticsService } = require('../analytics-service.js');
    mockAnalyticsService = new BoardAnalyticsService();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /boards/:boardId/analytics', () => {
    it('should return board analytics', async () => {
      const mockAnalytics = {
        cycleTime: { average: 5, median: 4, trend: 'stable' },
        leadTime: { average: 10, median: 8, trend: 'down' },
        throughput: { daily: 2, weekly: 10, monthly: 40, trend: 'up' },
        bottlenecks: [],
        efficiency: { score: 85, suggestions: [] }
      };

      mockAnalyticsService.calculateBoardAnalytics.mockResolvedValue(mockAnalytics);

      const response = await request(app)
        .get('/boards/board1/analytics')
        .expect(200);

      expect(response.body).toEqual(mockAnalytics);
      expect(mockAnalyticsService.calculateBoardAnalytics).toHaveBeenCalledWith('board1', 'org1');
    });

    it('should handle analytics calculation errors', async () => {
      mockAnalyticsService.calculateBoardAnalytics.mockRejectedValue(new Error('Analytics failed'));

      const response = await request(app)
        .get('/boards/board1/analytics')
        .expect(500);

      expect(response.body.error.code).toBe('BOARD_ANALYTICS_FAILED');
    });
  });

  describe('GET /boards/:boardId/process-flow', () => {
    it('should return process flow data', async () => {
      const mockProcessFlow = {
        nodes: [
          {
            id: 'list1',
            listId: 'list1',
            name: 'To Do',
            position: { x: 0, y: 100 },
            type: 'start',
            taskCount: 5
          }
        ],
        edges: [],
        bottlenecks: []
      };

      mockAnalyticsService.generateProcessFlowData.mockResolvedValue(mockProcessFlow);

      const response = await request(app)
        .get('/boards/board1/process-flow')
        .expect(200);

      expect(response.body).toEqual(mockProcessFlow);
      expect(mockAnalyticsService.generateProcessFlowData).toHaveBeenCalledWith('board1', 'org1');
    });
  });

  describe('GET /boards/:boardId/timeline', () => {
    it('should return timeline data', async () => {
      const mockTimeline = [
        {
          id: 'task1',
          title: 'Task 1',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-01-10'),
          duration: 9,
          progress: 50,
          priority: 'HIGH',
          status: 'IN_PROGRESS'
        }
      ];

      mockAnalyticsService.generateTimelineData.mockResolvedValue(mockTimeline);

      const response = await request(app)
        .get('/boards/board1/timeline')
        .expect(200);

      expect(response.body).toEqual(mockTimeline);
      expect(mockAnalyticsService.generateTimelineData).toHaveBeenCalledWith('board1', 'org1');
    });
  });

  describe('GET /boards/:boardId/view-config', () => {
    it('should return view configuration', async () => {
      const mockViewConfig = {
        type: BoardType.PROCESS_FLOW,
        processFlow: {
          nodes: [],
          edges: [],
          bottlenecks: []
        }
      };

      mockAnalyticsService.getBoardViewConfig.mockResolvedValue(mockViewConfig);

      const response = await request(app)
        .get('/boards/board1/view-config')
        .expect(200);

      expect(response.body).toEqual(mockViewConfig);
    });

    it('should return empty object when no config exists', async () => {
      mockAnalyticsService.getBoardViewConfig.mockResolvedValue(null);

      const response = await request(app)
        .get('/boards/board1/view-config')
        .expect(200);

      expect(response.body).toEqual({});
    });
  });

  describe('PUT /boards/:boardId/view-config', () => {
    it('should update view configuration', async () => {
      const viewConfig = {
        type: 'SWIMLANES',
        swimlanes: [
          {
            id: 'swimlane1',
            name: 'Development Team',
            type: 'department',
            color: '#4A90E2'
          }
        ]
      };

      mockAnalyticsService.updateBoardViewConfig.mockResolvedValue(undefined);

      const response = await request(app)
        .put('/boards/board1/view-config')
        .send(viewConfig)
        .expect(200);

      expect(response.body).toEqual({ success: true });
      expect(mockAnalyticsService.updateBoardViewConfig).toHaveBeenCalledWith(
        'board1',
        expect.objectContaining({
          type: BoardType.SWIMLANES,
          swimlanes: expect.arrayContaining([
            expect.objectContaining({
              id: 'swimlane1',
              name: 'Development Team',
              type: 'department'
            })
          ])
        }),
        'org1'
      );
    });

    it('should validate view configuration', async () => {
      const invalidConfig = {
        type: 'INVALID_TYPE',
        swimlanes: []
      };

      const response = await request(app)
        .put('/boards/board1/view-config')
        .send(invalidConfig)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle timeline configuration', async () => {
      const timelineConfig = {
        type: 'TIMELINE',
        timeline: {
          startDate: '2024-01-01T00:00:00Z',
          endDate: '2024-12-31T23:59:59Z',
          viewMode: 'month'
        }
      };

      mockAnalyticsService.updateBoardViewConfig.mockResolvedValue(undefined);

      const response = await request(app)
        .put('/boards/board1/view-config')
        .send(timelineConfig)
        .expect(200);

      expect(response.body).toEqual({ success: true });
      expect(mockAnalyticsService.updateBoardViewConfig).toHaveBeenCalledWith(
        'board1',
        expect.objectContaining({
          type: BoardType.TIMELINE,
          timeline: expect.objectContaining({
            startDate: new Date('2024-01-01T00:00:00Z'),
            endDate: new Date('2024-12-31T23:59:59Z'),
            viewMode: 'month'
          })
        }),
        'org1'
      );
    });

    it('should handle process flow configuration', async () => {
      const processFlowConfig = {
        type: 'PROCESS_FLOW',
        processFlow: {
          nodes: [
            {
              id: 'node1',
              listId: 'list1',
              name: 'Start',
              position: { x: 0, y: 0 },
              type: 'start'
            }
          ],
          edges: [
            {
              id: 'edge1',
              source: 'node1',
              target: 'node2'
            }
          ],
          bottlenecks: ['list2']
        }
      };

      mockAnalyticsService.updateBoardViewConfig.mockResolvedValue(undefined);

      const response = await request(app)
        .put('/boards/board1/view-config')
        .send(processFlowConfig)
        .expect(200);

      expect(response.body).toEqual({ success: true });
    });
  });
});
