import { PrismaClient } from '@prisma/client';
import type { TaskFilter, TaskFilterQuery, CreateSavedView, UpdateSavedView } from './validation';

export class FilterService {
  constructor(private prisma: PrismaClient) {}

  async filterTasks(orgId: string, filters: TaskFilterQuery) {
    const {
      assigneeId,
      status,
      priority,
      dueDateFrom,
      dueDateTo,
      projectId,
      boardId,
      listId,
      customFields,
      search,
      hasSubtasks,
      isSubtask,
      page,
      limit,
      sortBy,
      sortOrder,
    } = filters;

    // Build where clause
    const where: any = {
      list: {
        board: {
          project: {
            orgId,
          },
        },
      },
    };

    // Apply filters
    if (assigneeId) {
      where.assigneeId = assigneeId;
    }

    if (status) {
      where.status = status;
    }

    if (priority) {
      where.priority = priority;
    }

    if (dueDateFrom || dueDateTo) {
      where.dueDate = {};
      if (dueDateFrom) {
        where.dueDate.gte = new Date(dueDateFrom);
      }
      if (dueDateTo) {
        where.dueDate.lte = new Date(dueDateTo);
      }
    }

    if (projectId) {
      where.list.board.projectId = projectId;
    }

    if (boardId) {
      where.list.boardId = boardId;
    }

    if (listId) {
      where.listId = listId;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (hasSubtasks !== undefined) {
      if (hasSubtasks) {
        where.subtasks = { some: {} };
      } else {
        where.subtasks = { none: {} };
      }
    }

    if (isSubtask !== undefined) {
      if (isSubtask) {
        where.parentId = { not: null };
      } else {
        where.parentId = null;
      }
    }

    // Handle custom fields filtering
    if (customFields && Object.keys(customFields).length > 0) {
      where.customValues = {
        some: {
          OR: Object.entries(customFields).map(([fieldId, value]) => ({
            fieldId,
            value: { contains: value, mode: 'insensitive' },
          })),
        },
      };
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Build order by clause
    const orderBy: any = {};
    if (sortBy === 'title' || sortBy === 'status' || sortBy === 'priority') {
      orderBy[sortBy] = sortOrder;
    } else if (sortBy === 'dueDate') {
      orderBy.dueDate = sortOrder;
    } else {
      orderBy[sortBy] = sortOrder;
    }

    // Execute query with pagination
    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          list: {
            select: {
              id: true,
              name: true,
              board: {
                select: {
                  id: true,
                  name: true,
                  project: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
          customValues: {
            include: {
              field: {
                select: {
                  id: true,
                  name: true,
                  type: true,
                },
              },
            },
          },
          _count: {
            select: {
              subtasks: true,
              comments: true,
              attachments: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      tasks,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async createSavedView(orgId: string, userId: string, data: CreateSavedView) {
    return this.prisma.savedView.create({
      data: {
        name: data.name,
        description: data.description,
        filters: JSON.stringify(data.filters),
        isShared: data.isShared,
        createdBy: userId,
        orgId,
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async getSavedViews(orgId: string, userId: string, includeShared: boolean = true) {
    const where: any = {
      orgId,
      OR: [
        { createdBy: userId },
      ],
    };

    if (includeShared) {
      where.OR.push({ isShared: true });
    }

    return this.prisma.savedView.findMany({
      where,
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getSavedView(orgId: string, userId: string, viewId: string) {
    const view = await this.prisma.savedView.findFirst({
      where: {
        id: viewId,
        orgId,
        OR: [
          { createdBy: userId },
          { isShared: true },
        ],
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!view) {
      throw new Error('Saved view not found');
    }

    return {
      ...view,
      filters: JSON.parse(view.filters),
    };
  }

  async updateSavedView(orgId: string, userId: string, viewId: string, data: UpdateSavedView) {
    // Check if user owns the view
    const existingView = await this.prisma.savedView.findFirst({
      where: {
        id: viewId,
        orgId,
        createdBy: userId,
      },
    });

    if (!existingView) {
      throw new Error('Saved view not found or access denied');
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.isShared !== undefined) updateData.isShared = data.isShared;
    if (data.filters !== undefined) updateData.filters = JSON.stringify(data.filters);

    return this.prisma.savedView.update({
      where: { id: viewId },
      data: updateData,
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async deleteSavedView(orgId: string, userId: string, viewId: string) {
    // Check if user owns the view
    const existingView = await this.prisma.savedView.findFirst({
      where: {
        id: viewId,
        orgId,
        createdBy: userId,
      },
    });

    if (!existingView) {
      throw new Error('Saved view not found or access denied');
    }

    await this.prisma.savedView.delete({
      where: { id: viewId },
    });
  }

  async applySavedView(orgId: string, userId: string, viewId: string, additionalFilters: Partial<TaskFilterQuery> = {}) {
    const savedView = await this.getSavedView(orgId, userId, viewId);
    const filters = JSON.parse(savedView.filters) as TaskFilter;

    // Merge saved view filters with additional filters
    const mergedFilters: TaskFilterQuery = {
      ...filters,
      ...additionalFilters,
      page: additionalFilters.page || 1,
      limit: additionalFilters.limit || 20,
      sortBy: additionalFilters.sortBy || 'createdAt',
      sortOrder: additionalFilters.sortOrder || 'desc',
    };

    return this.filterTasks(orgId, mergedFilters);
  }
}
