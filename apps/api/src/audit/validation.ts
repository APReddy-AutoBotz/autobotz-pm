import { z } from 'zod';

/**
 * Validation schema for audit log query parameters
 */
export const auditLogQuerySchema = z.object({
  // Filtering
  action: z.enum(['CREATE', 'UPDATE', 'DELETE']).optional(),
  entityType: z.enum([
    'Organization',
    'User', 
    'Project',
    'Board',
    'List',
    'Task',
    'Comment',
    'Attachment',
    'CustomField',
    'CustomValue',
    'ApiToken',
    'SavedView'
  ]).optional(),
  entityId: z.string().cuid().optional(),
  userId: z.string().cuid().optional(),
  startDate: z.string().datetime().optional().transform(val => val ? new Date(val) : undefined),
  endDate: z.string().datetime().optional().transform(val => val ? new Date(val) : undefined),
  
  // Pagination
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  
  // Sorting
  sortBy: z.enum(['createdAt', 'action', 'entityType']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

/**
 * Validation schema for entity audit log parameters
 */
export const entityAuditLogSchema = z.object({
  entityType: z.enum([
    'Organization',
    'User',
    'Project', 
    'Board',
    'List',
    'Task',
    'Comment',
    'Attachment',
    'CustomField',
    'CustomValue',
    'ApiToken',
    'SavedView'
  ]),
  entityId: z.string().cuid(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

/**
 * Validation schema for audit stats parameters
 */
export const auditStatsSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30)
});

/**
 * Validation schema for user activity parameters
 */
export const userActivitySchema = z.object({
  userId: z.string().cuid(),
  limit: z.coerce.number().int().min(1).max(50).default(10)
});

/**
 * Validation schema for archive parameters
 */
export const archiveLogsSchema = z.object({
  retentionDays: z.coerce.number().int().min(30).max(2555).default(365) // 30 days to 7 years
});

/**
 * Type exports for TypeScript
 */
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;
export type EntityAuditLogInput = z.infer<typeof entityAuditLogSchema>;
export type AuditStatsInput = z.infer<typeof auditStatsSchema>;
export type UserActivityInput = z.infer<typeof userActivitySchema>;
export type ArchiveLogsInput = z.infer<typeof archiveLogsSchema>;
