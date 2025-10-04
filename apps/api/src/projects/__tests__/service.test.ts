import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { ProjectService } from '../service.js';

// Mock Prisma
vi.mock('@autobotz-pm/db');
const mockPrisma = {
  project: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  board: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  list: {
    create: vi.fn(),
    createMany: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  task: {
    count: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mocked(PrismaClient).mockImplementation(() => mockPrisma as any);

describe('ProjectService', () => {
  let service: ProjectService;

  beforeEach(() => {
    service = new ProjectService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('createProject', () => {
    it('should create project successfully', async () => {
      const projectData = { name: 'Test Project', description: 'Test description' };
      const orgId = 'org1';
      const mockProject = { 
        id: 'project1', 
        name: 'Test Project', 
        description: 'Test description',
        orgId,
        createdAt: new Date(), 
        updatedAt: new Date() 
      };

      mockPrisma.project.create.mockResolvedValue(mockProject);

      const result = await service.createProject(projectData, orgId);

      expect(result).toEqual(mockProject);
      expect(mockPrisma.project.create).toHaveBeenCalledWith({
        data: {
          name: 'Test Project',
          description: 'Test description',
          orgId
        }
      });
    });
  });

  describe('getProjects', () => {
    it('should get projects with pagination', async () => {
      const query = { limit: 10, offset: 0 };
      const orgId = 'org1';
      const mockProjects = [
        { id: 'project1', name: 'Project 1', orgId, _count: { boards: 2 } },
        { id: 'project2', name: 'Project 2', orgId, _count: { boards: 1 } }
      ];

      mockPrisma.project.findMany.mockResolvedValue(mockProjects);
      mockPrisma.project.count.mockResolvedValue(2);

      const result = await service.getProjects(query, orgId);

      expect(result.projects).toEqual(mockProjects);
      expect(result.pagination).toEqual({
        total: 2,
        limit: 10,
        offset: 0,
        hasMore: false
      });
    });

    it('should search projects by name and description', async () => {
      const query = { limit: 10, offset: 0, search: 'test' };
      const orgId = 'org1';

      mockPrisma.project.findMany.mockResolvedValue([]);
      mockPrisma.project.count.mockResolvedValue(0);

      await service.getProjects(query, orgId);

      expect(mockPrisma.project.findMany).toHaveBeenCalledWith({
        where: {
          orgId,
          OR: [
            { name: { contains: 'test', mode: 'insensitive' } },
            { description: { contains: 'test', mode: 'insensitive' } }
          ]
        },
        include: {
          _count: {
            select: {
              boards: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        skip: 0
      });
    });
  });

  describe('getProject', () => {
    it('should get project when it exists', async () => {
      const projectId = 'project1';
      const orgId = 'org1';
      const mockProject = { 
        id: 'project1', 
        name: 'Test Project', 
        orgId,
        _count: { boards: 2 }
      };

      mockPrisma.project.findFirst.mockResolvedValue(mockProject);

      const result = await service.getProject(projectId, orgId);

      expect(result).toEqual(mockProject);
      expect(mockPrisma.project.findFirst).toHaveBeenCalledWith({
        where: { id: projectId, orgId },
        include: {
          _count: {
            select: {
              boards: true
            }
          }
        }
      });
    });

    it('should throw error when project not found', async () => {
      const projectId = 'project1';
      const orgId = 'org1';

      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(service.getProject(projectId, orgId))
        .rejects.toThrow('Project not found');
    });
  });

  describe('updateProject', () => {
    it('should update project when it exists', async () => {
      const projectId = 'project1';
      const orgId = 'org1';
      const updateData = { name: 'Updated Project' };
      const mockProject = { id: 'project1', name: 'Updated Project', orgId };

      mockPrisma.project.findFirst.mockResolvedValue({ id: 'project1', orgId });
      mockPrisma.project.update.mockResolvedValue(mockProject);

      const result = await service.updateProject(projectId, updateData, orgId);

      expect(result).toEqual(mockProject);
      expect(mockPrisma.project.update).toHaveBeenCalledWith({
        where: { id: projectId },
        data: updateData
      });
    });

    it('should throw error when project not found', async () => {
      const projectId = 'project1';
      const orgId = 'org1';
      const updateData = { name: 'Updated Project' };

      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(service.updateProject(projectId, updateData, orgId))
        .rejects.toThrow('Project not found');
    });
  });

  describe('deleteProject', () => {
    it('should delete project when no boards exist', async () => {
      const projectId = 'project1';
      const orgId = 'org1';

      mockPrisma.project.findFirst.mockResolvedValue({ id: 'project1', orgId });
      mockPrisma.board.count.mockResolvedValue(0);
      mockPrisma.project.delete.mockResolvedValue({});

      const result = await service.deleteProject(projectId, orgId);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.project.delete).toHaveBeenCalledWith({
        where: { id: projectId }
      });
    });

    it('should throw error when project has boards', async () => {
      const projectId = 'project1';
      const orgId = 'org1';

      mockPrisma.project.findFirst.mockResolvedValue({ id: 'project1', orgId });
      mockPrisma.board.count.mockResolvedValue(2);

      await expect(service.deleteProject(projectId, orgId))
        .rejects.toThrow('Cannot delete project with existing boards');
    });

    it('should throw error when project not found', async () => {
      const projectId = 'project1';
      const orgId = 'org1';

      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(service.deleteProject(projectId, orgId))
        .rejects.toThrow('Project not found');
    });
  });

  describe('createBoard', () => {
    it('should create board with default lists', async () => {
      const projectId = 'project1';
      const orgId = 'org1';
      const boardData = { name: 'Test Board', type: 'KANBAN' as const };
      const mockBoard = { 
        id: 'board1', 
        name: 'Test Board', 
        type: 'KANBAN',
        projectId,
        lists: [
          { id: 'list1', name: 'To Do', position: 0 },
          { id: 'list2', name: 'In Progress', position: 1 },
          { id: 'list3', name: 'Done', position: 2 }
        ]
      };

      mockPrisma.project.findFirst.mockResolvedValue({ id: projectId, orgId });
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          board: {
            create: vi.fn().mockResolvedValue({ id: 'board1', name: 'Test Board', type: 'KANBAN', projectId }),
          },
          list: {
            createMany: vi.fn().mockResolvedValue({}),
          },
          board: {
            findUnique: vi.fn().mockResolvedValue(mockBoard),
          },
        };
        return callback(mockTx);
      });

      const result = await service.createBoard(projectId, boardData, orgId);

      expect(result).toEqual(mockBoard);
      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
    });

    it('should throw error when project not found', async () => {
      const projectId = 'project1';
      const orgId = 'org1';
      const boardData = { name: 'Test Board', type: 'KANBAN' as const };

      mockPrisma.project.findFirst.mockResolvedValue(null);

      await expect(service.createBoard(projectId, boardData, orgId))
        .rejects.toThrow('Project not found');
    });
  });

  describe('getBoard', () => {
    it('should get board with lists', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const mockBoard = {
        id: 'board1',
        name: 'Test Board',
        project: { id: 'project1', orgId },
        lists: [
          { id: 'list1', name: 'To Do', position: 0, _count: { tasks: 2 } }
        ]
      };

      mockPrisma.board.findFirst.mockResolvedValue(mockBoard);

      const result = await service.getBoard(boardId, orgId);

      expect(result).toEqual(mockBoard);
      expect(mockPrisma.board.findFirst).toHaveBeenCalledWith({
        where: { 
          id: boardId,
          project: { orgId }
        },
        include: {
          project: true,
          lists: {
            orderBy: { position: 'asc' },
            include: {
              _count: {
                select: {
                  tasks: true
                }
              }
            }
          }
        }
      });
    });

    it('should throw error when board not found', async () => {
      const boardId = 'board1';
      const orgId = 'org1';

      mockPrisma.board.findFirst.mockResolvedValue(null);

      await expect(service.getBoard(boardId, orgId))
        .rejects.toThrow('Board not found');
    });
  });

  describe('createList', () => {
    it('should create list with specified position', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const listData = { name: 'Test List', position: 1 };
      const mockList = { id: 'list1', name: 'Test List', position: 1, boardId };

      mockPrisma.board.findFirst.mockResolvedValue({ id: boardId, project: { orgId } });
      mockPrisma.list.create.mockResolvedValue(mockList);

      const result = await service.createList(boardId, listData, orgId);

      expect(result).toEqual(mockList);
      expect(mockPrisma.list.create).toHaveBeenCalledWith({
        data: {
          name: 'Test List',
          position: 1,
          boardId
        }
      });
    });

    it('should auto-calculate position when not provided', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const listData = { name: 'Test List' };
      const mockList = { id: 'list1', name: 'Test List', position: 3, boardId };

      mockPrisma.board.findFirst.mockResolvedValue({ id: boardId, project: { orgId } });
      mockPrisma.list.findFirst.mockResolvedValue({ position: 2 }); // Max position is 2
      mockPrisma.list.create.mockResolvedValue(mockList);

      const result = await service.createList(boardId, listData, orgId);

      expect(result).toEqual(mockList);
      expect(mockPrisma.list.create).toHaveBeenCalledWith({
        data: {
          name: 'Test List',
          position: 3, // 2 + 1
          boardId
        }
      });
    });

    it('should throw error when board not found', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const listData = { name: 'Test List' };

      mockPrisma.board.findFirst.mockResolvedValue(null);

      await expect(service.createList(boardId, listData, orgId))
        .rejects.toThrow('Board not found');
    });
  });

  describe('reorderLists', () => {
    it('should reorder lists successfully', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const reorderData = {
        lists: [
          { id: 'list1', position: 1 },
          { id: 'list2', position: 0 }
        ]
      };
      const mockLists = [
        { id: 'list2', position: 0 },
        { id: 'list1', position: 1 }
      ];

      mockPrisma.board.findFirst.mockResolvedValue({ id: boardId, project: { orgId } });
      mockPrisma.list.findMany.mockResolvedValueOnce([
        { id: 'list1' }, { id: 'list2' }
      ]); // For verification
      mockPrisma.$transaction.mockResolvedValue([]);
      mockPrisma.list.findMany.mockResolvedValueOnce(mockLists); // For return

      const result = await service.reorderLists(boardId, reorderData, orgId);

      expect(result).toEqual(mockLists);
      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
    });

    it('should throw error when board not found', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const reorderData = { lists: [{ id: 'list1', position: 0 }] };

      mockPrisma.board.findFirst.mockResolvedValue(null);

      await expect(service.reorderLists(boardId, reorderData, orgId))
        .rejects.toThrow('Board not found');
    });

    it('should throw error when lists not found in board', async () => {
      const boardId = 'board1';
      const orgId = 'org1';
      const reorderData = { lists: [{ id: 'list1', position: 0 }, { id: 'list2', position: 1 }] };

      mockPrisma.board.findFirst.mockResolvedValue({ id: boardId, project: { orgId } });
      mockPrisma.list.findMany.mockResolvedValue([{ id: 'list1' }]); // Only one list found

      await expect(service.reorderLists(boardId, reorderData, orgId))
        .rejects.toThrow('One or more lists not found in this board');
    });
  });
});
