import { z } from 'zod';

// Organization validation schemas
export const createOrganizationSchema = z.object({
  name: z.string()
    .min(1, 'Organization name is required')
    .max(100, 'Organization name must be less than 100 characters')
    .trim()
});

export const updateOrganizationSchema = z.object({
  name: z.string()
    .min(1, 'Organization name is required')
    .max(100, 'Organization name must be less than 100 characters')
    .trim()
    .optional()
});

// Member invitation validation schemas
export const inviteMemberSchema = z.object({
  email: z.string()
    .email('Valid email address is required')
    .toLowerCase()
    .trim(),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'])
    .default('MEMBER'),
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .trim()
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'])
});

// Organization settings validation schemas
export const updateOrganizationSettingsSchema = z.object({
  name: z.string()
    .min(1, 'Organization name is required')
    .max(100, 'Organization name must be less than 100 characters')
    .trim()
    .optional(),
  // Add more settings as needed in the future
});

// Query parameter validation
export const getMembersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']).optional()
});

// Type exports
export type CreateOrganizationRequest = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationRequest = z.infer<typeof updateOrganizationSchema>;
export type InviteMemberRequest = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleRequest = z.infer<typeof updateMemberRoleSchema>;
export type UpdateOrganizationSettingsRequest = z.infer<typeof updateOrganizationSettingsSchema>;
export type GetMembersQuery = z.infer<typeof getMembersQuerySchema>;
