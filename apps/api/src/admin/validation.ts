import { z } from 'zod';

/**
 * Validation schemas for API token management
 */

export const createApiTokenSchema = z.object({
  name: z.string().min(1, 'Token name is required').max(100, 'Token name too long'),
  permissions: z.array(z.string()).min(1, 'At least one permission is required'),
  expiresAt: z.string().datetime().optional(),
});

export const updateApiTokenSchema = z.object({
  name: z.string().min(1, 'Token name is required').max(100, 'Token name too long').optional(),
  permissions: z.array(z.string()).min(1, 'At least one permission is required').optional(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export const listApiTokensSchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('10'),
  search: z.string().optional(),
});

export const apiTokenParamsSchema = z.object({
  tokenId: z.string().cuid('Invalid token ID format'),
});

// Available permissions for API tokens
export const API_PERMISSIONS = [
  'read:tasks',
  'write:tasks',
  'read:projects',
  'write:projects',
  'read:organizations',
  'write:organizations',
  'read:comments',
  'write:comments',
  'read:files',
  'write:files',
  'read:reports',
  'admin:tokens',
] as const;

export type ApiPermission = typeof API_PERMISSIONS[number];

export type CreateApiTokenRequest = z.infer<typeof createApiTokenSchema>;
export type UpdateApiTokenRequest = z.infer<typeof updateApiTokenSchema>;
export type ListApiTokensRequest = z.infer<typeof listApiTokensSchema>;
export type ApiTokenParamsRequest = z.infer<typeof apiTokenParamsSchema>;
