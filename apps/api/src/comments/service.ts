import { db } from '../lib/db.js';
import type { CreateCommentRequest, UpdateCommentRequest, GetCommentsQuery } from './validation.js';

const prisma = db;

/**
 * Extract @mentions from comment content
 * Returns array of mentioned usernames (without @)
 */
function extractMentions(content: string): string[] {
  const mentionRegex = /@(\w+)/g;
  const mentions: string[] = [];
  let match;
  
  while ((match = mentionRegex.exec(content)) !== null) {
    mentions.push(match[1]);
  }
  
  return [...new Set(mentions)]; // Remove duplicates
}

/**
 * Verify task exists and user has access to it
 */
async function verifyTaskAccess(taskId: string, orgId: string): Promise<void> {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      list: {
        board: {
          project: {
            orgId
          }
        }
      }
    }
  });

  if (!task) {
    throw new Error('Task not found or access denied');
  }
}

/**
 * Create audit log entry for comment actions
 */
async function createAuditLog(
  action: string,
  entityType: string,
  entityId: string,
  changes: any,
  userId: string,
  orgId: string
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      action,
      entityType,
      entityId,
      changes: JSON.stringify(changes),
      userId,
      orgId
    }
  });
}

/**
 * Create a new comment
 */
export async function createComment(
  data: CreateCommentRequest,
  orgId: string,
  userId: string
) {
  // Verify task access
  await verifyTaskAccess(data.taskId, orgId);

  // Extract mentions from content
  const mentions = extractMentions(data.content);

  // Create the comment
  const comment = await prisma.comment.create({
    data: {
      content: data.content,
      taskId: data.taskId,
      authorId: userId
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      task: {
        select: {
          id: true,
          title: true
        }
      }
    }
  });

  // Create audit log
  await createAuditLog(
    'CREATE',
    'Comment',
    comment.id,
    { content: data.content, taskId: data.taskId, mentions },
    userId,
    orgId
  );

  // TODO: Send notifications for mentions (will be implemented when notification system is added)
  if (mentions.length > 0) {
    console.log(`Mentions detected in comment ${comment.id}:`, mentions);
  }

  return comment;
}

/**
 * Get comments with pagination and filtering
 */
export async function getComments(query: GetCommentsQuery, orgId: string) {
  const { page = 1, limit = 50, taskId } = query;
  const skip = (page - 1) * limit;

  // Build where clause
  const where: any = {};
  
  if (taskId) {
    // Verify task access if filtering by taskId
    await verifyTaskAccess(taskId, orgId);
    where.taskId = taskId;
  } else {
    // If not filtering by specific task, ensure we only get comments from tasks in user's org
    where.task = {
      list: {
        board: {
          project: {
            orgId
          }
        }
      }
    };
  }

  // Get comments with pagination
  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        task: {
          select: {
            id: true,
            title: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      skip,
      take: limit
    }),
    prisma.comment.count({ where })
  ]);

  return {
    comments,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
}

/**
 * Get comment by ID
 */
export async function getComment(commentId: string, orgId: string) {
  const comment = await prisma.comment.findFirst({
    where: {
      id: commentId,
      task: {
        list: {
          board: {
            project: {
              orgId
            }
          }
        }
      }
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      task: {
        select: {
          id: true,
          title: true
        }
      }
    }
  });

  if (!comment) {
    throw new Error('Comment not found');
  }

  return comment;
}

/**
 * Update comment (only by author)
 */
export async function updateComment(
  commentId: string,
  data: UpdateCommentRequest,
  orgId: string,
  userId: string
) {
  // Get existing comment and verify ownership
  const existingComment = await prisma.comment.findFirst({
    where: {
      id: commentId,
      authorId: userId, // Only author can edit
      task: {
        list: {
          board: {
            project: {
              orgId
            }
          }
        }
      }
    }
  });

  if (!existingComment) {
    throw new Error('Comment not found or you do not have permission to edit it');
  }

  // Extract mentions from new content
  const oldMentions = extractMentions(existingComment.content);
  const newMentions = extractMentions(data.content);

  // Update the comment
  const comment = await prisma.comment.update({
    where: { id: commentId },
    data: {
      content: data.content,
      updatedAt: new Date()
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      task: {
        select: {
          id: true,
          title: true
        }
      }
    }
  });

  // Create audit log
  await createAuditLog(
    'UPDATE',
    'Comment',
    comment.id,
    { 
      oldContent: existingComment.content,
      newContent: data.content,
      oldMentions,
      newMentions
    },
    userId,
    orgId
  );

  // TODO: Handle mention notifications for new mentions
  const addedMentions = newMentions.filter(mention => !oldMentions.includes(mention));
  if (addedMentions.length > 0) {
    console.log(`New mentions detected in comment ${comment.id}:`, addedMentions);
  }

  return comment;
}

/**
 * Delete comment (only by author or admin)
 */
export async function deleteComment(commentId: string, orgId: string, userId: string) {
  // Get user role to check if admin
  const user = await prisma.user.findFirst({
    where: { id: userId, orgId }
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Get existing comment and verify ownership or admin access
  const existingComment = await prisma.comment.findFirst({
    where: {
      id: commentId,
      task: {
        list: {
          board: {
            project: {
              orgId
            }
          }
        }
      }
    }
  });

  if (!existingComment) {
    throw new Error('Comment not found');
  }

  // Check if user can delete (author or admin)
  if (existingComment.authorId !== userId && user.role !== 'ADMIN') {
    throw new Error('You do not have permission to delete this comment');
  }

  // Delete the comment
  await prisma.comment.delete({
    where: { id: commentId }
  });

  // Create audit log
  await createAuditLog(
    'DELETE',
    'Comment',
    commentId,
    { 
      content: existingComment.content,
      taskId: existingComment.taskId,
      deletedBy: userId,
      originalAuthor: existingComment.authorId
    },
    userId,
    orgId
  );

  return { success: true, message: 'Comment deleted successfully' };
}

/**
 * Get comments for a specific task
 */
export async function getTaskComments(taskId: string, orgId: string) {
  // Verify task access
  await verifyTaskAccess(taskId, orgId);

  const comments = await prisma.comment.findMany({
    where: { taskId },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    orderBy: {
      createdAt: 'asc' // For task comments, show oldest first
    }
  });

  return comments;
}

export const commentService = {
  createComment,
  getComments,
  getComment,
  updateComment,
  deleteComment,
  getTaskComments
};
