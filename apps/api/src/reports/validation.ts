import { z } from 'zod';

/**
 * Validation schemas for reporting system
 */

export const reportQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('50'),
  sortBy: z.enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'title']).optional().default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']).optional(),
});

export const overdueReportSchema = z.object({
  ...reportQuerySchema.shape,
  daysOverdue: z.string().regex(/^\d+$/).transform(Number).optional().default('0'),
});

export const weeklyReportSchema = z.object({
  ...reportQuerySchema.shape,
  weekOffset: z.string().regex(/^-?\d+$/).transform(Number).optional().default('0'), // 0 = current week, -1 = last week, 1 = next week
});

export const blockedReportSchema = z.object({
  ...reportQuerySchema.shape,
  blockedSince: z.string().datetime().optional(), // Only tasks blocked since this date
});

export const reportCacheSchema = z.object({
  reportType: z.enum(['overdue', 'weekly', 'blocked']),
  orgId: z.string(),
  filters: z.record(z.any()),
  ttl: z.number().optional().default(300), // 5 minutes default TTL
});

// Report filter types
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export type OverdueReportQuery = z.infer<typeof overdueReportSchema>;
export type WeeklyReportQuery = z.infer<typeof weeklyReportSchema>;
export type BlockedReportQuery = z.infer<typeof blockedReportSchema>;
export type ReportCacheKey = z.infer<typeof reportCacheSchema>;
