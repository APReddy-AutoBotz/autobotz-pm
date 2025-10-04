import { db } from '../lib/db';
import type { 
  CreateProjectRequest, 
  UpdateProjectRequest,
  CreateBoardRequest,
  UpdateBoardRequest,
  CreateListRequest,
  UpdateListRequest,
  ReorderListsRequest,
  GetProjectsQuery,
  GetBoardsQuery,
  GetListsQuery
} from './validation';

const prisma = db;

export class ProjectService {
  /**
   * Create a new project
   */
  async createProject(data: CreateProjectRequest, orgId: string) {
    const project = await prisma.project.create({
      data: {
        name: data.name,
        description: data.description,
        orgId
      }
    });

    return project;
  }

  /**
   * Get projects with pagination and search
   */
  async getProjects(query: GetProjectsQuery, orgId: string) {
    const where = {
      orgId,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' as const } },
          { description: { contains: query.search, mode: 'insensitive' as const } }
        ]
      })
    };

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          _count: {
            select: {
              boards: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: query.offset
      }),
      prisma.project.count({ where })
    ]);

    return {
      projects,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + query.limit < total
      }
    };
  }

  /**
   * Get project by ID with organization scoping
   */
  async getProject(projectId: string, orgId: string) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, orgId },
      include: {
        _count: {
          select: {
            boards: true
          }
        }
      }
    });

    if (!project) {
      throw new Error('Project not found');
    }

    return project;
  }

  /**
   * Update project
   */
  async updateProject(projectId: string, data: UpdateProjectRequest, orgId: string) {
    // Verify project belongs to organization
    const existingProject = await prisma.project.findFirst({
      where: { id: projectId, orgId }
    });

    if (!existingProject) {
      throw new Error('Project not found');
    }

    const project = await prisma.project.update({
      where: { id: projectId },
      data
    });

    return project;
  }

  /**
   * Delete project
   */
  async deleteProject(projectId: string, orgId: string) {
    // Verify project belongs to organization
    const existingProject = await prisma.project.findFirst({
      where: { id: projectId, orgId }
    });

    if (!existingProject) {
      throw new Error('Project not found');
    }

    // Check if project has any boards
    const boardCount = await prisma.board.count({
      where: { projectId }
    });

    if (boardCount > 0) {
      throw new Error('Cannot delete project with existing boards');
    }

    await prisma.project.delete({
      where: { id: projectId }
    });

    return { success: true };
  }

  /**
   * Create a new board in a project
   */
  async createBoard(projectId: string, data: CreateBoardRequest, orgId: string) {
    // Verify project belongs to organization
    const project = await prisma.project.findFirst({
      where: { id: projectId, orgId }
    });

    if (!project) {
      throw new Error('Project not found');
    }

    return await prisma.$transaction(async (tx) => {
      // Create the board
      const board = await tx.board.create({
        data: {
          name: data.name,
          type: data.type,
          projectId
        }
      });

      // Create default lists for the board
      const defaultLists = [
        { name: 'To Do', position: 0 },
        { name: 'In Progress', position: 1 },
        { name: 'Done', position: 2 }
      ];

      await tx.list.createMany({
        data: defaultLists.map(list => ({
          ...list,
          boardId: board.id
        }))
      });

      // Return board with lists
      return await tx.board.findUnique({
        where: { id: board.id },
        include: {
          lists: {
            orderBy: { position: 'asc' }
          }
        }
      });
    });
  }

  /**
   * Get boards for a project
   */
  async getBoards(projectId: string, query: GetBoardsQuery, orgId: string) {
    // Verify project belongs to organization
    const project = await prisma.project.findFirst({
      where: { id: projectId, orgId }
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const where = {
      projectId,
      ...(query.type && { type: query.type })
    };

    const [boards, total] = await Promise.all([
      prisma.board.findMany({
        where,
        include: {
          _count: {
            select: {
              lists: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: query.offset
      }),
      prisma.board.count({ where })
    ]);

    return {
      boards,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + query.limit < total
      }
    };
  }

  /**
   * Get board by ID with organization scoping
   */
  async getBoard(boardId: string, orgId: string) {
    const board = await prisma.board.findFirst({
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

    if (!board) {
      throw new Error('Board not found');
    }

    return board;
  }

  /**
   * Update board
   */
  async updateBoard(boardId: string, data: UpdateBoardRequest, orgId: string) {
    // Verify board belongs to organization
    const existingBoard = await prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!existingBoard) {
      throw new Error('Board not found');
    }

    const board = await prisma.board.update({
      where: { id: boardId },
      data
    });

    return board;
  }

  /**
   * Delete board
   */
  async deleteBoard(boardId: string, orgId: string) {
    // Verify board belongs to organization
    const existingBoard = await prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!existingBoard) {
      throw new Error('Board not found');
    }

    // Check if board has any tasks
    const taskCount = await prisma.task.count({
      where: { 
        list: { boardId }
      }
    });

    if (taskCount > 0) {
      throw new Error('Cannot delete board with existing tasks');
    }

    await prisma.board.delete({
      where: { id: boardId }
    });

    return { success: true };
  }

  /**
   * Create a new list in a board
   */
  async createList(boardId: string, data: CreateListRequest, orgId: string) {
    // Verify board belongs to organization
    const board = await prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    // If position not provided, add to end
    let position = data.position;
    if (position === undefined) {
      const maxPosition = await prisma.list.findFirst({
        where: { boardId },
        orderBy: { position: 'desc' },
        select: { position: true }
      });
      position = (maxPosition?.position ?? -1) + 1;
    }

    const list = await prisma.list.create({
      data: {
        name: data.name,
        position,
        boardId
      }
    });

    return list;
  }

  /**
   * Get lists for a board
   */
  async getLists(boardId: string, query: GetListsQuery, orgId: string) {
    // Verify board belongs to organization
    const board = await prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    const lists = await prisma.list.findMany({
      where: { boardId },
      include: query.includeTaskCount ? {
        _count: {
          select: {
            tasks: true
          }
        }
      } : undefined,
      orderBy: { position: 'asc' }
    });

    return lists;
  }

  /**
   * Update list
   */
  async updateList(listId: string, data: UpdateListRequest, orgId: string) {
    // Verify list belongs to organization
    const existingList = await prisma.list.findFirst({
      where: { 
        id: listId,
        board: { project: { orgId } }
      }
    });

    if (!existingList) {
      throw new Error('List not found');
    }

    const list = await prisma.list.update({
      where: { id: listId },
      data
    });

    return list;
  }

  /**
   * Delete list
   */
  async deleteList(listId: string, orgId: string) {
    // Verify list belongs to organization
    const existingList = await prisma.list.findFirst({
      where: { 
        id: listId,
        board: { project: { orgId } }
      }
    });

    if (!existingList) {
      throw new Error('List not found');
    }

    // Check if list has any tasks
    const taskCount = await prisma.task.count({
      where: { listId }
    });

    if (taskCount > 0) {
      throw new Error('Cannot delete list with existing tasks');
    }

    await prisma.list.delete({
      where: { id: listId }
    });

    return { success: true };
  }

  /**
   * Reorder lists within a board
   */
  async reorderLists(boardId: string, data: ReorderListsRequest, orgId: string) {
    // Verify board belongs to organization
    const board = await prisma.board.findFirst({
      where: { 
        id: boardId,
        project: { orgId }
      }
    });

    if (!board) {
      throw new Error('Board not found');
    }

    // Verify all lists belong to the board
    const listIds = data.lists.map(l => l.id);
    const existingLists = await prisma.list.findMany({
      where: { 
        id: { in: listIds },
        boardId
      }
    });

    if (existingLists.length !== listIds.length) {
      throw new Error('One or more lists not found in this board');
    }

    // Update positions in a transaction
    await prisma.$transaction(
      data.lists.map(list => 
        prisma.list.update({
          where: { id: list.id },
          data: { position: list.position }
        })
      )
    );

    // Return updated lists
    return await prisma.list.findMany({
      where: { boardId },
      orderBy: { position: 'asc' }
    });
  }
}

export const projectService = new ProjectService();
